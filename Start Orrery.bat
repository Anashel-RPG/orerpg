@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22 from https://nodejs.org, then open this again. & pause & exit /b 1)
if not exist node_modules call npm install || (pause & exit /b 1)
call npm run build || (pause & exit /b 1)
node server\server.mjs --open
pause
