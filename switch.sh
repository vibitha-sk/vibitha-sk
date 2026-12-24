#!/bin/sh
set -e
[ -f "versions/$1.md" ] || { echo "Use: sh switch.sh old OR sh switch.sh new"; exit 1; }
git pull --rebase
cp "versions/$1.md" README.md
git add README.md
git diff --cached --quiet || git commit -m "Switch to $1 readme"
git push
