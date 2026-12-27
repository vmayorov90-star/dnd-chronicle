@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22+ from nodejs.org & pause & exit /b 1)
start "" /b node server.mjs
timeout /t 2 >nul
start "" http://127.0.0.1:8787/
pause
