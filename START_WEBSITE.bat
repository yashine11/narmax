@echo off
title NARMAX - Streaming Website Launcher
echo ========================================================
echo   Starting NARMAX Full-Stack Website (API + Web UI)...
echo ========================================================
echo.
cd /d "%~dp0"
call npm run dev
pause
