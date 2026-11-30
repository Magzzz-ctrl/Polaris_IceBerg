@echo off
title POLARIS - Antarctic Iceberg Navigation & AI Fuel Optimization
echo =========================================================================
echo  POLARIS-AI: Antarctic Iceberg Navigation & Ship Fuel Optimization System
echo =========================================================================
echo.
echo Starting POLARIS Local HTTP Web Server...
start /b powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
timeout /t 2 /nobreak >nul
echo.
echo Opening POLARIS in your default web browser...
start http://localhost:8000
echo.
echo =========================================================================
echo  POLARIS server is active at: http://localhost:8000/
echo  Close this terminal window when you wish to stop the server.
echo =========================================================================
pause
powershell.exe -NoProfile -Command "Get-Process -Name powershell -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'server.ps1' } | Stop-Process -Force -ErrorAction SilentlyContinue"

