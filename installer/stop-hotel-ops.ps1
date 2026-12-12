$ErrorActionPreference = "Stop"

$appRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$userData = Join-Path $env:LOCALAPPDATA "BTD Hotel OS"
$pidPath = Join-Path $userData "server.pid"
if (-not (Test-Path -LiteralPath $pidPath)) {
  Write-Host "The hotel server is not running under this Windows account."
  exit 0
}

$processId = [int][System.IO.File]::ReadAllText($pidPath).Trim()
$processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $processId"
if (-not $processInfo -or
    $processInfo.ExecutablePath -ne (Join-Path $appRoot "node.exe") -or
    $processInfo.CommandLine -notlike "*server\start.js*") {
  Remove-Item -LiteralPath $pidPath -Force
  throw "The saved process ID does not match this hotel server."
}

Stop-Process -Id $processId
Remove-Item -LiteralPath $pidPath -Force
Write-Host "The hotel server has stopped."
