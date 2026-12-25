#!/bin/bash
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo "Install Node.js 22 from https://nodejs.org, then open this again."; read -r; exit 1; }
[ -d node_modules ] || [ -n "$NODE_PATH" ] || npm install || { read -r; exit 1; }
npm run build || { read -r; exit 1; }
exec node server/server.mjs --open
