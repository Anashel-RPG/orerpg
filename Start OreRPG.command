#!/bin/bash
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo "Install Node.js 22 from https://nodejs.org, then open this again."; read -r; exit 1; }
node server/start.mjs --open || read -r
