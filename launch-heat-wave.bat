@echo off
setlocal

cd /d "%~dp0"

echo [Heat Wave] Building game bundle...
call npm run build
if errorlevel 1 (
    echo [Heat Wave] Build failed!
    pause
    exit /b 1
)

echo [Heat Wave] Starting local web server...
echo [Heat Wave] Opening browser at http://localhost:8080
echo [Heat Wave] Press Ctrl+C to stop the server when done playing
echo.

start "" "http://localhost:8080"
call npx http-server -p 8080
