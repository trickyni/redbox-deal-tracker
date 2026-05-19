# Redbox Deal Reporter — Installation Guide

## Requirements
- Windows 10 or Windows 11
- Internet connection (for initial setup and for scanning websites)

---

## Step 1 — Install Docker Desktop

Docker Desktop is the only software you need to install. It handles everything else (the database, the server, etc.) automatically.

1. Go to: **https://www.docker.com/products/docker-desktop/**
2. Click **"Download for Windows"**
3. Run the installer with default settings
4. Restart your computer if prompted

After restarting, open Docker Desktop from the Start menu and wait until you see the whale icon in the taskbar system tray (bottom-right corner). The icon should be steady — not animated.

---

## Step 2 — Unzip the App

Unzip the `redbox-deal-reporter.zip` file to a folder of your choice (e.g. `C:\redbox-deal-reporter`).

---

## Step 3 — Run First-Time Setup

Inside the unzipped folder, double-click **`install.bat`**.

- It will ask you to enter your **Anthropic API key** in Notepad.
  - Get your key at: https://console.anthropic.com/
  - Paste the key after `ANTHROPIC_API_KEY=` on that line
  - Save the file (Ctrl+S) and close Notepad
- Then press any key in the setup window to continue
- The setup will download all required software (~800MB). This can take 10–15 minutes depending on your internet speed.
- When it says **"Setup complete!"**, you're ready.

You only need to run `install.bat` once.

---

## Step 4 — Launch the App

Double-click **`start.bat`**. Your browser will open automatically at `http://localhost:3001`.

---

## Stopping the App

Double-click **`stop.bat`** when you're done. Your data is always saved and will be there next time you start.

---

## Daily Use

| Action | What to do |
|--------|-----------|
| Start the app | Double-click `start.bat` |
| Stop the app | Double-click `stop.bat` |
| Open the app (already running) | Go to http://localhost:3001 in your browser |

---

## Troubleshooting

**"Docker is not installed or not running"**
→ Open Docker Desktop from the Start menu and wait for it to fully start (whale icon in system tray), then try again.

**The browser opens but the page is blank or shows an error**
→ Wait 30 seconds and refresh. The app may still be starting up.

**"Build failed" during install**
→ Make sure Docker Desktop is open and running, then run `install.bat` again.

**The app was working but now won't start**
→ Run `stop.bat` first, then run `start.bat` again.
