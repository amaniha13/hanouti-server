@echo off
echo ========================================
echo   Starting Ngrok for Hanouti License Server
echo ========================================
echo.
echo Starting tunnel on port 3000...
echo.

npx ngrok http 3000 --log=stdout

echo.
echo Tunnel closed.
pause
