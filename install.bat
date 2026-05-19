@echo off
title Redbox Deal Reporter - Setup
echo.
echo  Redbox Deal Reporter - First Time Setup
echo  =========================================
echo.

REM Check that Docker Desktop is installed and running
docker --version >nul 2>&1
if errorlevel 1 (
    echo  ERROR: Docker Desktop is not installed or not running.
    echo.
    echo  Please install Docker Desktop from:
    echo  https://www.docker.com/products/docker-desktop/
    echo.
    echo  After installing, start Docker Desktop and run this script again.
    echo.
    pause
    exit /b 1
)

REM Create .env from template if it doesn't exist yet
if not exist .env (
    echo  Creating configuration file...
    copy .env.template .env >nul
    echo.
    echo  ---------------------------------------------------------------
    echo  IMPORTANT: You must enter your Anthropic API key before the app
    echo  will work. Opening the configuration file in Notepad now.
    echo.
    echo  - Set ANTHROPIC_API_KEY to your key from https://console.anthropic.com/
    echo  - All other settings are optional.
    echo  - Save and close Notepad when done, then press any key here.
    echo  ---------------------------------------------------------------
    echo.
    pause
    notepad .env
    echo.
    echo  Press any key to continue once you have saved your API key...
    pause >nul
)

echo  Building the application...
echo  (This downloads all required software. May take 10-15 minutes on first run.)
echo.
docker compose build
if errorlevel 1 (
    echo.
    echo  ERROR: Build failed. Make sure Docker Desktop is running and try again.
    pause
    exit /b 1
)

echo.
echo  =========================================
echo  Setup complete!
echo  Run start.bat to launch the application.
echo  =========================================
echo.
pause
