"""Small in-memory stand-in for MongoDB, so tests never touch the real database."""
import copy
import re

from bson import ObjectId
from pymongo.errors import DuplicateKeyError


def _compare(have, op, want, spec):
    if op == "$regex":
        flags = re.I if "i" in spec.get("$options", "") else 0
        return re.search(want, have or "", flags) is not None
    if op == "$options":
        return True
    if op == "$exists":
        return (have is not None) == want
    if op == "$ne":
        return have != want
    if op == "$in":
        return have in want
    if op == "$nin":
        return have not in want
    if have is None:
        return False
    if op == "$gt":
        return have > want
    if op == "$lt":
        return have < want
    if op == "$gte":
        return have >= want
    if op == "$lte":
        return have <= want
    raise NotImplementedError(op)


def matches(doc, query):
    for key, want in query.items():
        if key == "$or":
            if not any(matches(doc, part) for part in want):
                return False
        elif isinstance(want, dict) and any(k.startswith("$") for k in want):
            if not all(_compare(doc.get(key), op, value, want) for op, value in want.items()):
                return False
        elif doc.get(key) != want:
            return False
    return True


def _value(doc, expr):
    if isinstance(expr, dict) and "$ifNull" in expr:
        return next((v for v in (_value(doc, part) for part in expr["$ifNull"]) if v is not None), None)
    return doc.get(expr[1:]) if isinstance(expr, str) and expr.startswith("$") else expr


def _accumulate(docs, spec):
    op, expr = next(iter(spec.items()))
    values = [v for v in (_value(d, expr) for d in docs) if v is not None]
    if op == "$sum":
        return sum(values)
    if op == "$avg":
        return sum(values) / len(values) if values else None
    if op == "$min":
        return min(values, default=None)
    if op == "$max":
        return max(values, default=None)
    raise NotImplementedError(op)


class Cursor(list):
    def sort(self, key, direction=1):
        for field, order in reversed(key if isinstance(key, list) else [(key, direction)]):
            super().sort(key=lambda d: (d.get(field) is not None, str(d.get(field, ""))), reverse=order < 0)
        return self

    def limit(self, count):
        return Cursor(self[:count])


class Result:
    def __init__(self, inserted_id=None, count=0):
        self.inserted_id = inserted_id
        self.deleted_count = self.matched_count = self.modified_count = count


class MemoryCollection:
    def __init__(self):
        self.docs = []

    def find(self, query=None, projection=None):
        return Cursor(copy.deepcopy([d for d in self.docs if matches(d, query or {})]))

    def find_one(self, query=None, *args, **kwargs):
        return next(iter(self.find(query)), None)

    def count_documents(self, query):
        return len(self.find(query))

    def insert_one(self, doc):
        doc.setdefault("_id", ObjectId())
        if any(d["_id"] == doc["_id"] for d in self.docs if "_id" in d):
            raise DuplicateKeyError("duplicate _id")
        self.docs.append(copy.deepcopy(doc))
        return Result(doc["_id"])

    def update_one(self, query, update, upsert=False):
        doc = next((d for d in self.docs if matches(d, query)), None)
        if doc is None:
            return self.insert_one({**query, **update["$set"]}) if upsert else Result()
        doc.update(copy.deepcopy(update.get("$set", {})))
        for field, by in update.get("$inc", {}).items():
            doc[field] = doc.get(field, 0) + by
        return Result(count=1)

    def update_many(self, query, update):
        found = [d for d in self.docs if matches(d, query)]
        for doc in found:
            doc.update(copy.deepcopy(update["$set"]))
        return Result(count=len(found))

    def _delete(self, found):
        self.docs = [d for d in self.docs if not any(d is f for f in found)]
        return Result(count=len(found))

    def delete_one(self, query):
        return self._delete([d for d in self.docs if matches(d, query)][:1])

    def delete_many(self, query):
        return self._delete([d for d in self.docs if matches(d, query)])

    def aggregate(self, pipeline):
        docs = self.find()
        for stage in pipeline:
            op, spec = next(iter(stage.items()))
            if op == "$match":
                docs = Cursor(d for d in docs if matches(d, spec))
            elif op == "$sort":
                docs = docs.sort(list(spec.items()))
            elif op == "$group":
                groups = {}
                for doc in docs:
                    groups.setdefault(_value(doc, spec["_id"]), []).append(doc)
                docs = Cursor(
                    {"_id": key, **{name: _accumulate(members, acc) for name, acc in spec.items() if name != "_id"}}
                    for key, members in groups.items()
                )
            else:
                raise NotImplementedError(op)
        return docs


class MemoryDB:
    def __init__(self):
        self.collections = {}

    def __call__(self, name):
        return self.collections.setdefault(name, MemoryCollection())
