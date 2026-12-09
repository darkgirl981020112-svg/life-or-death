@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or later before starting the multiplayer server.
  pause
  exit /b 1
)
echo Keep this window open. Friends on the same network use the LAN address printed below.
node serve.mjs . 8123 --lan
pause
