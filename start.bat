@echo off
title Redbox Deal Reporter
echo.
echo  Starting Redbox Deal Reporter...
echo.

docker compose up -d
if errorlevel 1 (
    echo.
    echo  ERROR: Could not start the application.
    echo  Make sure Docker Desktop is running, then try again.
    echo.
    pause
    exit /b 1
)

echo.
echo  Waiting for the app to be ready...
timeout /t 8 /nobreak >nul

echo  Opening browser...
start http://localhost:3001

echo.
echo  App is running at http://localhost:3001
echo  Run stop.bat when you are done.
echo.
