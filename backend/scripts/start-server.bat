@echo off
echo ========================================
echo Starting PHP Backend Server
echo ========================================
echo.
echo Server will start on: http://localhost:8000
echo.
echo Press Ctrl+C to stop the server
echo ========================================
echo.

set "DOC_ROOT=%~dp0..\\public"

cd /d "%~dp0"
php -S 0.0.0.0:8000 -t "%DOC_ROOT%"

