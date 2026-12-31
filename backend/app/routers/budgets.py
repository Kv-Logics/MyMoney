from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from app.database import get_collection
from app.auth import get_current_user
from app.models import BudgetCreate
from app.services.budget import save_budget
from app.utils import serialize_doc, serialize_docs, verify_sharing_access

router = APIRouter(prefix="/api/budgets", tags=["Budgets"])

@router.get("")
def get_budgets(owner_email: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    target_email = current_user["email"]
    user_id = current_user["id"]
    
    if owner_email:
        if not verify_sharing_access(owner_email, current_user["email"]):
            raise HTTPException(status_code=403, detail="No viewing permission for this user")
        target_email = owner_email
        users_col = get_collection("users")
        owner_user = users_col.find_one({"email": owner_email})
        if owner_user:
            user_id = str(owner_user["_id"])
            
    budgets_col = get_collection("budgets")
    budgets = list(budgets_col.find({"user_id": user_id}))
    return serialize_docs(budgets)

@router.post("")
def create_or_update_budget(budget: BudgetCreate, current_user: dict = Depends(get_current_user)):
    return serialize_doc(save_budget(current_user["id"], budget))

@router.delete("/{budget_id}")
def delete_budget(budget_id: str, current_user: dict = Depends(get_current_user)):
    from bson import ObjectId
    budgets_col = get_collection("budgets")
    
    try:
        obj_id = ObjectId(budget_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid budget ID format")

    result = budgets_col.delete_one({"_id": obj_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        # Try finding by category if budget_id matches a category string
        result = budgets_col.delete_one({"category": budget_id, "user_id": current_user["id"]})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Budget not found")

    return {"status": "success", "message": "Budget deleted successfully"}

@router.delete("/category/{category}")
def delete_budget_by_category(category: str, current_user: dict = Depends(get_current_user)):
    budgets_col = get_collection("budgets")
    result = budgets_col.delete_one({"category": category, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Budget not found for this category")
    return {"status": "success", "message": f"Budget limit for {category} deleted successfully"}
