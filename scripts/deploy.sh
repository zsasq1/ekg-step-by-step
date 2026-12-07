#!/usr/bin/env bash
# Публикация на GitHub Pages: собирает dist/index.html и кладёт его в ветку gh-pages.
# Запуск: npm run deploy
set -euo pipefail
cd "$(dirname "$0")/.."
REMOTE_URL="$(git remote get-url origin)"
npm run build
TMP="$(mktemp -d)"
cp dist/index.html "$TMP/index.html"
cp dist/index.html "$TMP/404.html"
touch "$TMP/.nojekyll"
cd "$TMP"
git init -q -b gh-pages
git add -A
git commit -q -m "Deploy $(date '+%Y-%m-%d %H:%M')"
git push -q -f "$REMOTE_URL" gh-pages
cd - >/dev/null
rm -rf "$TMP"
echo "Опубликовано в ветку gh-pages."
