<#
.SYNOPSIS
    NetPulse NOC - One-Click Windows Launcher (CCS 234 Final Project)
.DESCRIPTION
    Starts the Python FastAPI Networking & WebSocket Backend (Port 8000)
    and the Next.js 16 Cyber-NOC Web Dashboard (Port 3000).
#>
param(
    [switch]$CheckOnly
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

Write-Host "=====================================================================" -ForegroundColor Cyan
Write-Host "  NetPulse NOC - Network Monitoring and Performance Analysis System" -ForegroundColor Cyan
Write-Host "  Course: CCS 234 (Communications and Networking - WVSU CICT)" -ForegroundColor DarkCyan
Write-Host "=====================================================================" -ForegroundColor Cyan

if (-not (Test-Path $VenvPython)) {
    Write-Host "[!] Python virtual environment not found at backend\.venv. Creating..." -ForegroundColor Yellow
    python -m venv "$BackendDir\.venv"
    & $VenvPython -m pip install -r "$BackendDir\requirements.txt"
}

if ($CheckOnly) {
    Write-Host "[*] Running NetPulse Backend Self-Check..." -ForegroundColor Green
    & $VenvPython -m pytest "$BackendDir\tests" -q
    exit $LASTEXITCODE
}

Write-Host "[1/2] Starting Python FastAPI Networking Engine on http://localhost:8000 ..." -ForegroundColor Green
Start-Process -FilePath $VenvPython -ArgumentList "-m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload" -WorkingDirectory $BackendDir

Write-Host "[2/2] Starting Next.js 16 Cyber-NOC Web Dashboard on http://localhost:3000 ..." -ForegroundColor Green
Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm run dev" -WorkingDirectory $RootDir

Start-Sleep -Seconds 3
Start-Process "http://localhost:3000"
Write-Host "[OK] NetPulse NOC is live at http://localhost:3000 (API Docs: http://localhost:8000/docs)" -ForegroundColor Cyan

