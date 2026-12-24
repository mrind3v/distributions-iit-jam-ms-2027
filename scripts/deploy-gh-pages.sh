#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

echo "==> Validating dataset & KaTeX expressions..."
node scripts/validate-data.mjs

echo "==> Building production bundle..."
./node_modules/.bin/tsc -b && ./node_modules/.bin/vite build

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

cp -R dist/. "$TMP_DIR/"
touch "$TMP_DIR/.nojekyll"

REMOTE_URL="$(git remote get-url origin)"
echo "==> Publishing dist/ to gh-pages on $REMOTE_URL..."

git -C "$TMP_DIR" init -b gh-pages >/dev/null
git -C "$TMP_DIR" add -A
git -C "$TMP_DIR" commit -m "Deploy IIT JAM MS 2027 Trainer ($(date -u +%Y-%m-%dT%H:%M:%SZ))" >/dev/null
git -C "$TMP_DIR" push --force "$REMOTE_URL" gh-pages

echo "==> Published gh-pages successfully!"
