$ErrorActionPreference = "Stop"

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $projectRoot

if (-not (Test-Path (Join-Path $projectRoot ".env"))) {
  throw "Missing .env. Run .\scripts\setup-windows.ps1 first."
}

if (-not (Test-Path (Join-Path $projectRoot "dist\index.js"))) {
  throw "Production build not found. Run .\scripts\setup-windows.ps1 first."
}

if (-not (Get-Command corepack.cmd -ErrorAction SilentlyContinue)) {
  throw "Corepack is required. Install or enable Corepack, then reopen PowerShell."
}

& corepack.cmd pnpm start
if ($LASTEXITCODE -ne 0) {
  throw "The hotel operations server exited with code $LASTEXITCODE."
}
