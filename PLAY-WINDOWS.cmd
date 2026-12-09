@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js or use the public browser version.
  pause
  exit /b 1
)
start "" powershell.exe -NoProfile -WindowStyle Hidden -Command "for ($i=0; $i -lt 20; $i++) { try { if ((Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8123/ -TimeoutSec 1).StatusCode -eq 200) { Start-Process 'http://127.0.0.1:8123/'; break } } catch {} Start-Sleep -Milliseconds 350 }"
node serve.mjs . 8123
