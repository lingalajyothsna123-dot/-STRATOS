# STRATOS one-time setup for Windows PowerShell.
# If scripts are blocked, first run:  Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "== Checking tools ==" -ForegroundColor Cyan
foreach ($t in @("python", "node", "npm")) {
  if (-not (Get-Command $t -ErrorAction SilentlyContinue)) { throw "$t was not found. Install it first (see README.md, section 'Install the tools')." }
}
python --version; node --version; npm --version

Write-Host "== Backend: virtual environment and packages ==" -ForegroundColor Cyan
Set-Location "$root\backend"
if (-not (Test-Path ".venv")) { python -m venv .venv }
& ".\.venv\Scripts\python.exe" -m pip install --upgrade pip
& ".\.venv\Scripts\python.exe" -m pip install -r requirements.txt

Write-Host "== Frontend: npm packages ==" -ForegroundColor Cyan
Set-Location "$root\frontend"
npm install

Write-Host "Setup finished. Start the app with:  .\start.ps1" -ForegroundColor Green
