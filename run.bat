@echo off
title UNDERPANTS - The Daily Cryptogram Gazette
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
    echo Error: npm was not found on your PATH. Please install Node.js first.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo Failed to install dependencies.
        pause
        exit /b 1
    )
)

echo Starting UNDERPANTS Cryptogram Gazette...
call npm run dev -- --open
if errorlevel 1 pause
