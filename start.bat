@echo off
rem Night Switch: double-click to start the site and the admin panel. Close this window to stop.
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is required: https://nodejs.org & pause & exit /b 1)
node server\server.mjs --open
pause
