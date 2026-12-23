@echo off
title CareConnect AI Unified Server
echo =================================================
echo  Starting CareConnect AI (Unified Frontend + API)
echo =================================================

cd /d "%~dp0"

if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" (
    set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
)

if not exist "frontend\dist\index.html" (
    echo [Frontend] Installing npm dependencies if needed and building frontend\dist...
    cd frontend
    if not exist "node_modules" (
        call npm install
    )
    call npm run build
    cd ..
)

if not exist "backend\.venv\Scripts\python.exe" (
    echo [Backend] Creating Python virtual environment...
    python -m venv backend\.venv
    echo [Backend] Installing backend dependencies...
    backend\.venv\Scripts\pip install -r backend\requirements.txt
)

echo [Backend] Seeding demo database if empty...
backend\.venv\Scripts\python backend\seed.py

echo.
echo Starting unified CareConnect AI server on http://localhost:5000 ...
echo   App UI:     http://localhost:5000
echo   Health API: http://localhost:5000/api/health
echo.
cd /d "%~dp0backend"
.venv\Scripts\python app.py
pause
