@echo off
chcp 65001 >nul
title NikDarman Medical Clinic - Production Server (Port 3006)
cd /d "%~dp0"

echo ========================================================
echo   NikDarman Medical Center - Production Launcher
echo   مرکز فوق تخصصی نیک درمان - سامانه نوبت دهی و مدیریت
echo ========================================================
echo.

if not exist "node_modules" (
    echo [1/3] Installing dependencies...
    call npm.cmd install
)

if not exist ".next\BUILD_ID" (
    echo [2/3] Building Next.js production bundle...
    call npm.cmd run build
)

echo [3/3] Starting NikDarman Medical Server on http://localhost:3006 ...
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3006"
call npm.cmd run start
pause
