@echo off
title Smart Classroom - Django Backend (Port 8000)
echo ============================================================
echo   Starting Django Backend Server on http://localhost:8000
echo ============================================================
echo.

cd /d "%~dp0backend"
call "..\venv\Scripts\activate.bat"

echo [1/2] Checking database migrations...
python manage.py migrate --no-input

echo.
echo [2/2] Starting server...
echo Django API: http://localhost:8000/api/
echo Admin Panel: http://localhost:8000/admin/
echo.
python manage.py runserver 0.0.0.0:8000

pause
