$env:PATH = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting FastAPI backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process -WorkingDirectory $root -FilePath "python" -ArgumentList "-m uvicorn backend.main:app --host 127.0.0.1 --port 8000"

Write-Host "Starting Vite React frontend on http://localhost:5173 ..." -ForegroundColor Cyan
Start-Process -WorkingDirectory (Join-Path $root "frontend") -FilePath "npm.cmd" -ArgumentList "run dev"
