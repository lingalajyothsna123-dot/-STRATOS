# Runs all automated tests (backend pytest + frontend vitest).
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location "$root\backend";  & ".\.venv\Scripts\python.exe" -m pytest -v
Set-Location "$root\frontend"; npm test
