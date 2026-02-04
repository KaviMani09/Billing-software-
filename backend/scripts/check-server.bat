@echo off
echo ========================================
echo Checking PHP Backend Server Status
echo ========================================
echo.

echo Checking if port 8000 is in use...
netstat -ano | findstr :8000 >nul
if %errorlevel% == 0 (
    echo [OK] Port 8000 is listening
    netstat -ano | findstr :8000
) else (
    echo [ERROR] Port 8000 is not in use - server is NOT running
    echo.
    echo To start the server, run:
    echo   .\\start-backend.bat   (from this folder)
    echo     or
    echo   npm run server         (from client folder)
    echo.
    pause
    exit /b 1
)

echo.
echo Testing server connection...
powershell -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:8000/login.php' -Method OPTIONS -UseBasicParsing -TimeoutSec 2; Write-Host '[OK] Server is responding! Status:' $r.StatusCode } catch { Write-Host '[ERROR] Server not responding:' $_.Exception.Message }"

echo.
echo ========================================
echo If server is not responding:
echo 1. Make sure you ran: .\\start-backend.bat or npm run server
echo 2. Check that PHP is installed: php --version
echo 3. Verify backend\\public\\config.php exists
echo ========================================
echo.
pause

