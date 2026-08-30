# Team VitaNova - PowerShell Local Development & Server Runner
# AI-Based Medication Error Detection and Intelligent Safety Monitoring System

Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host "  Team VitaNova - AI Medication Safety & Error Detection System" -ForegroundColor White
Write-Host "  Domain: Healthcare / Medical AI (AIA Project)" -ForegroundColor DarkGray
Write-Host "==============================================================================" -ForegroundColor Cyan
Write-Host ""

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location -Path $ScriptDir

# 1. Verify Python
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Python 3.9+ was not found in PATH." -ForegroundColor Red
    Exit 1
}

# 2. Virtual Environment Setup
$VenvPath = Join-Path $ScriptDir ".venv"
if (-not (Test-Path $VenvPath)) {
    Write-Host "[*] Initializing local virtual environment in .venv..." -ForegroundColor Yellow
    python -m venv .venv
    Write-Host "[OK] Virtual environment created." -ForegroundColor Green
}

# 3. Activate Virtual Environment
$ActivateScript = Join-Path $VenvPath "Scripts\Activate.ps1"
if (Test-Path $ActivateScript) {
    & $ActivateScript
    Write-Host "[OK] Virtual environment activated." -ForegroundColor Green
} else {
    Write-Host "[!] Activation script not found, using global python." -ForegroundColor Yellow
}

# 4. Install Dependencies
Write-Host "[*] Checking and installing Python dependencies..." -ForegroundColor Yellow
python -m pip install --upgrade pip --quiet
pip install -r requirements.txt --quiet
Write-Host "[OK] Dependencies verified." -ForegroundColor Green

# 5. Execute Automated Clinical Verification
Write-Host ""
Write-Host "[*] Executing automated clinical verification suite..." -ForegroundColor Cyan
python data_pipeline_p4/test_scenarios.py
Write-Host ""

# 6. Launch Browser
Write-Host "[*] Launching Clinician Dashboard at http://localhost:8000 ..." -ForegroundColor Cyan
Start-Process "http://localhost:8000"

# 7. Start Uvicorn Server
Write-Host "[*] Starting FastAPI Server on http://127.0.0.1:8000 (Ctrl+C to stop)..." -ForegroundColor Green
Write-Host "[*] OpenAPI Documentation: http://127.0.0.1:8000/docs" -ForegroundColor Cyan
Write-Host ""
python -m uvicorn backend_p3.main:app --host 0.0.0.0 --port 8000 --reload
