@echo off
setlocal
echo ============================================================
echo   KrishiMitra AI - Team AGRONEXUS Setup Script
echo ============================================================

set "PY311="
if exist "%LOCALAPPDATA%\Programs\Python\Python311\python.exe" (
  set "PY311=%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
) else (
  for /f "delims=" %%p in ('where python 2^>nul') do (
    "%%p" --version 2>nul | findstr /C:"3.11" >nul
    if not errorlevel 1 (
      set "PY311=%%p"
      goto :found_py
    )
  )
)

:found_py
if "%PY311%"=="" (
  echo [ERROR] Python 3.11 was not found. Please install Python 3.11 before running setup.
  exit /b 1
)
echo [OK] Using Python 3.11: %PY311%

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Install Node.js 20.9+ and retry.
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm not found.
  exit /b 1
)
echo [OK] Node.js and npm detected.

echo [1/4] Creating Python 3.11 virtual environment in backend\.venv ...
cd /d "%~dp0backend"
if not exist ".venv" (
  "%PY311%" -m venv .venv
  if errorlevel 1 (
    echo [ERROR] Failed to create virtual environment.
    exit /b 1
  )
)

echo [2/4] Installing Python dependencies ...
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt
if errorlevel 1 (
  echo [ERROR] Python dependency installation failed.
  exit /b 1
)

echo [3/4] Validating model files in backend\models\ ...
if not exist "models\leaf_validator.keras" if not exist "models\leaf_validator.h5" (
  echo [ERROR] Missing backend\models\leaf_validator.keras or leaf_validator.h5
  exit /b 1
)
if not exist "models\leaf_validator_config.json" (
  echo [ERROR] Missing backend\models\leaf_validator_config.json
  exit /b 1
)
if not exist "models\crop_disease_model.h5" (
  echo [ERROR] Missing backend\models\crop_disease_model.h5
  exit /b 1
)
if not exist "models\model_config.json" (
  echo [ERROR] Missing backend\models\model_config.json
  exit /b 1
)
python check_model.py
if errorlevel 1 (
  echo [ERROR] Model verification failed.
  exit /b 1
)

echo [4/4] Installing Next.js frontend dependencies ...
cd /d "%~dp0kishanmitra-next"
call npm install
if errorlevel 1 (
  echo [ERROR] Frontend npm install failed.
  exit /b 1
)

if not exist ".env.local" (
  echo NEXT_PUBLIC_MODEL_API_URL=http://127.0.0.1:5000>.env.local
  echo [OK] Created kishanmitra-next\.env.local
)

echo ============================================================
echo   Setup Complete! Run START.bat to launch KrishiMitra AI.
echo ============================================================
pause
