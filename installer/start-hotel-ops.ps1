$ErrorActionPreference = "Stop"

$appRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$nodePath = Join-Path $appRoot "node.exe"
$url = "http://127.0.0.1:3000"
$userData = Join-Path $env:LOCALAPPDATA "BTD Hotel OS"
$stdoutPath = Join-Path $userData "server.log"
$stderrPath = Join-Path $userData "server-error.log"
$pidPath = Join-Path $userData "server.pid"

New-Item -ItemType Directory -Path $userData -Force | Out-Null

try {
  $health = Invoke-WebRequest -UseBasicParsing -Uri "$url/api/health" -TimeoutSec 2
  if ($health.StatusCode -eq 200) {
    Start-Process $url
    exit 0
  }
} catch [System.Net.WebException] {
}

$server = Start-Process `
  -FilePath $nodePath `
  -ArgumentList "server\start.js" `
  -WorkingDirectory $appRoot `
  -PassThru `
  -WindowStyle Hidden `
  -RedirectStandardOutput $stdoutPath `
  -RedirectStandardError $stderrPath
[System.IO.File]::WriteAllText($pidPath, $server.Id.ToString())

for ($attempt = 0; $attempt -lt 60; $attempt++) {
  if ($server.HasExited) {
    throw "The hotel server stopped during startup. Review $stderrPath."
  }
  try {
    $health = Invoke-WebRequest -UseBasicParsing -Uri "$url/api/health" -TimeoutSec 2
    if ($health.StatusCode -eq 200) {
      Start-Process $url
      exit 0
    }
  } catch [System.Net.WebException] {
  }
  Start-Sleep -Seconds 1
}

throw "The hotel server did not become ready. Review $stderrPath."
