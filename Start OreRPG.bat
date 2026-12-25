@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22 from https://nodejs.org, then open this again. & pause & exit /b 1)
node server\start.mjs --open
pause
