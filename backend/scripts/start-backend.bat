@echo off
echo ========================================
echo Starting PHP Backend Server
echo ========================================
echo.

REM Check if PHP is installed
php --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] PHP is not installed or not in PATH
    echo Please install PHP 8.1+ and add it to your PATH
    pause
    exit /b 1
)

echo [OK] PHP is installed
php --version | findstr "PHP"

echo.
echo Checking if port 8000 is available...
netstat -ano | findstr :8000 >nul
if %errorlevel% == 0 (
    echo [WARNING] Port 8000 is already in use!
    echo.
    echo Do you want to stop the existing process? (Y/N)
    set /p choice=
    if /i "%choice%"=="Y" (
        for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8000 ^| findstr LISTENING') do (
            echo Stopping process %%a...
            taskkill /F /PID %%a >nul 2>&1
        )
        timeout /t 1 /nobreak >nul
    ) else (
        echo Please stop the existing server manually or use a different port.
        pause
        exit /b 1
    )
)

echo.
set "DOC_ROOT=%~dp0..\\public"

echo Starting server on: http://127.0.0.1:8000
echo Server directory: %DOC_ROOT%
echo.
echo IMPORTANT: Keep this window open!
echo Press Ctrl+C to stop the server
echo ========================================
echo.

cd /d "%~dp0"

REM Use 127.0.0.1 instead of localhost for better compatibility
php -S 127.0.0.1:8000 -t "%DOC_ROOT%"

