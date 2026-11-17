@echo off
title Smart Classroom - React Frontend (Port 3000)
echo ============================================================
echo   Starting React Vite Frontend on http://localhost:3000
echo ============================================================
echo.

cd /d "%~dp0frontend"
npm run dev -- --port 3000 --host

pause
