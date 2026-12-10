@echo off
setlocal
echo ============================================================
echo   Starting KrishiMitra AI (Team AGRONEXUS)
echo   Where Agriculture Meets Intelligence.
echo ============================================================

netstat -ano | findstr ":5000 " | findstr "LISTENING" >nul
if not errorlevel 1 (
  echo [INFO] Flask backend is already listening on port 5000.
) else (
  echo [1/2] Launching Python Flask MobileNetV2 API on http://127.0.0.1:5000 ...
  start "KrishiMitra Flask API (5000)" cmd /k "cd /d "%~dp0backend" && call .venv\Scripts\activate.bat && python app.py"
)

netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul
if not errorlevel 1 (
  echo [INFO] Frontend is already listening on port 3000.
) else (
  echo [2/2] Launching Next.js Frontend on http://localhost:3000 (LAN-accessible) ...
  start "KrishiMitra Next.js Frontend (3000)" cmd /k "cd /d "%~dp0kishanmitra-next" && npx next dev -H 0.0.0.0 -p 3000"
)

echo.
echo   Frontend URL:       http://localhost:3000
echo   Backend Health URL: http://127.0.0.1:5000/api/health
echo ============================================================
pause
