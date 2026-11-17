@echo off
title Smart Classroom - Launcher
echo ============================================================
echo         🎓 Smart Classroom - Starting Application
echo ============================================================
echo.

echo [1/3] Launching Django Backend in a new window...
start "Smart Classroom - Backend" cmd /k "%~dp0run_backend.bat"

echo.
echo [2/3] Waiting 3 seconds for backend...
timeout /t 3 /nobreak >nul

echo.
echo [3/3] Launching React Frontend in a new window...
start "Smart Classroom - Frontend" cmd /k "%~dp0run_frontend.bat"

timeout /t 2 /nobreak >nul
echo.
echo Opening browser at http://localhost:3000 ...
start http://localhost:3000

echo.
echo ============================================================
echo   Application is now running!
echo   - Frontend: http://localhost:3000
echo   - Backend:  http://localhost:8000/api/
echo   - Admin:    http://localhost:8000/admin/
echo.
echo   Demo Login:
echo   - Lecturer: lecturer1 / password123
echo   - Student:  student1  / password123
echo ============================================================
echo.
pause
