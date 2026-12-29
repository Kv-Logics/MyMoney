#!/usr/bin/env bash
# Signs a built APK with the 2026 key. The first key leaked, so it only vouches for the new one:
# phones on Android 9 and later move to the new key, older phones still check the first.
# Usage: scripts/sign_release.sh <built.apk> <signed.apk>
set -euo pipefail
keys="${MYMONEY_KEYS:-$HOME/.mymoney-signing}"
tools="$(ls -d "$HOME"/Android/Sdk/build-tools/* | sort -V | tail -1)"
export JAVA_HOME="${JAVA_HOME:-$HOME/jdk-21}"
props="$(dirname "$0")/../android/keystore.properties"
value() { sed -n "s/^$1=//p" "$props" | tr -d '\r\n'; }

OLD_STORE="$(value storePassword)" OLD_KEY="$(value keyPassword)" "$tools/apksigner" sign \
  --out "$2" --lineage "$keys/release.lineage" --rotation-min-sdk-version 28 \
  --ks "$keys/release.keystore" --ks-key-alias mymoney --ks-pass env:OLD_STORE --key-pass env:OLD_KEY \
  --next-signer --ks "$keys/release-2026.keystore" --ks-key-alias mymoney --ks-pass "file:$keys/release-2026.password" \
  "$1"
"$tools/apksigner" verify --print-certs "$2"
