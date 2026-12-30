@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22.18 or newer from https://nodejs.org first. & pause & exit /b 1)
if not exist node_modules call npm install || (pause & exit /b 1)
call npm run build || (pause & exit /b 1)
node server/main.ts
pause
