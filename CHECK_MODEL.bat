@echo off
setlocal
echo ============================================================
echo   KrishiMitra AI - Model & Backend Verification
echo ============================================================

cd /d "%~dp0backend"
if not exist ".venv\Scripts\python.exe" (
  echo [ERROR] backend\.venv not found. Run SETUP.bat first.
  exit /b 1
)

if "%~1"=="" (
  .venv\Scripts\python.exe check_model.py --image "..\kishanmitra-next\public\leaf.webp" --url http://127.0.0.1:5000
) else (
  .venv\Scripts\python.exe check_model.py --image "%~1" --url http://127.0.0.1:5000
)
if errorlevel 1 (
  echo [WARN] Live server probe skipped or failed if server is not running. Running local model check only...
  .venv\Scripts\python.exe check_model.py --image "..\kishanmitra-next\public\leaf.webp"
)
pause
