@echo off
echo ========================================
echo   Starting Serveo Tunnel for Hanouti
echo   (Alternative to localtunnel)
echo ========================================
echo.
echo Starting tunnel on port 3000...
echo.
echo Press Ctrl+C to stop the tunnel
echo.

ssh -R 80:localhost:3000 serveo.net
