# Starts the STRATOS backend (port 8000) and frontend (port 5173) in two windows.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not (Test-Path "$root\backend\.venv")) { throw "Run .\setup.ps1 first." }
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"
Start-Sleep -Seconds 6
Start-Process "http://localhost:5173"
Write-Host "STRATOS: http://localhost:5173   API docs: http://localhost:8000/docs" -ForegroundColor Green
