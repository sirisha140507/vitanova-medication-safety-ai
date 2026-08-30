@echo off
setlocal

title VitaNova - AI Medication Safety Engine
color 0B

echo ==============================================================================
echo   Team VitaNova - AI Medication Safety and Error Detection System
echo   Domain: Healthcare / Medical AI [AIA Project]
echo ==============================================================================
echo.

cd /d "%~dp0"

:: 1. Check Python installation
where python >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Python was not found in PATH. Please install Python 3.9+ and try again.
    echo.
    pause
    exit /b 1
)

:: 2. Check and initialize virtual environment
if not exist ".venv" (
    echo [*] Creating local virtual environment in .venv ...
    python -m venv .venv
    if %ERRORLEVEL% NEQ 0 (
        echo [ERROR] Failed to create virtual environment.
        echo.
        pause
        exit /b 1
    )
    echo [*] Virtual environment created successfully.
)

:: 3. Activate virtual environment
if exist ".venv\Scripts\activate.bat" (
    call .venv\Scripts\activate.bat
) else (
    echo [WARNING] Could not find .venv activate script. Using system Python.
)

:: 4. Install dependencies
echo [*] Checking and installing Python dependencies...
python -m pip install --upgrade pip --quiet
pip install -r requirements.txt --quiet
if %ERRORLEVEL% NEQ 0 (
    echo [WARNING] Dependency install encountered warnings. Continuing...
)

:: 5. Run automated validation test suite
echo.
echo [*] Running automated clinical verification test suite...
python data_pipeline_p4\test_scenarios.py
echo.

:: 6. Launch browser in background
echo [*] Opening Clinician Prescribing Dashboard at http://localhost:8000 ...
start "" "http://localhost:8000"

:: 7. Start FastAPI Backend Server with Uvicorn
echo [*] Starting FastAPI server on http://127.0.0.1:8000 [Press Ctrl+C to stop]...
echo [*] Interactive Swagger API Docs: http://127.0.0.1:8000/docs
echo.
python -m uvicorn backend_p3.main:app --host 0.0.0.0 --port 8000 --reload

echo.
pause
