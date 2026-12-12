$ErrorActionPreference = "Stop"

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$installerRoot = Join-Path $projectRoot "installer"
$buildRoot = Join-Path $installerRoot "build"
$appStage = Join-Path $buildRoot "app"
Set-Location $projectRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js 22.12 or newer is required to build the installer."
}
$nodeVersion = (& node -p "process.versions.node").Trim()
if ($LASTEXITCODE -ne 0 -or [version]$nodeVersion -lt [version]"22.12") {
  throw "Node.js 22.12 or newer is required. Detected $nodeVersion."
}

if (-not (Test-Path (Join-Path $installerRoot "package-lock.json"))) {
  throw "The installer runtime lockfile is missing. Run npm install --package-lock-only in the installer folder."
}

function Invoke-CheckedCommand([string]$command, [string[]]$arguments) {
  Write-Host "`n> $command $($arguments -join ' ')"
  & $command @arguments
  if ($LASTEXITCODE -ne 0) {
    throw "Command failed with exit code $LASTEXITCODE`: $command $($arguments -join ' ')"
  }
}

Invoke-CheckedCommand "corepack.cmd" @("pnpm", "install", "--frozen-lockfile")
Invoke-CheckedCommand "corepack.cmd" @("pnpm", "build")

if (Test-Path -LiteralPath $appStage) {
  Remove-Item -LiteralPath $appStage -Recurse -Force
}
New-Item -ItemType Directory -Path $appStage -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $projectRoot "dist") -Destination $appStage -Recurse
Copy-Item -LiteralPath (Join-Path $projectRoot "drizzle") -Destination $appStage -Recurse
New-Item -ItemType Directory -Path (Join-Path $appStage "server") -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $projectRoot "server\start.js") -Destination (Join-Path $appStage "server\start.js") -Force
Copy-Item -LiteralPath (Join-Path $projectRoot "drizzle.config.ts") -Destination $appStage -Force
Copy-Item -LiteralPath (Join-Path $installerRoot "package.json") -Destination $appStage -Force
Copy-Item -LiteralPath (Join-Path $installerRoot "package-lock.json") -Destination $appStage -Force
Copy-Item -LiteralPath (Join-Path $installerRoot "configure.ps1") -Destination $appStage -Force

$appScripts = Join-Path $appStage "scripts"
New-Item -ItemType Directory -Path $appScripts -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $installerRoot "start-hotel-ops.ps1") -Destination $appScripts -Force
Copy-Item -LiteralPath (Join-Path $installerRoot "stop-hotel-ops.ps1") -Destination $appScripts -Force

$nodeCommand = Get-Command node.exe -ErrorAction Stop
Copy-Item -LiteralPath $nodeCommand.Source -Destination (Join-Path $appStage "node.exe") -Force
$nodeLicense = Join-Path $buildRoot "NODE-LICENSE.txt"
Invoke-CheckedCommand "curl.exe" @(
  "--fail",
  "--location",
  "--silent",
  "--show-error",
  "https://raw.githubusercontent.com/nodejs/node/v$nodeVersion/LICENSE",
  "--output",
  $nodeLicense
)
Copy-Item -LiteralPath $nodeLicense -Destination (Join-Path $appStage "NODE-LICENSE.txt") -Force

Invoke-CheckedCommand "npm.cmd" @("ci", "--prefix", $appStage, "--omit=dev", "--no-audit", "--no-fund")

$compilerCommand = Get-Command ISCC.exe -ErrorAction SilentlyContinue
$compilerPath = if ($compilerCommand) { $compilerCommand.Source } else { $null }
if (-not $compilerPath) {
  $compilerPaths = @(
    "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
    "$env:ProgramFiles\Inno Setup 6\ISCC.exe"
  )
  $compilerPath = $compilerPaths | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
  if (-not $compilerPath) {
    throw "Inno Setup 6 is required. Install it, then rerun this script."
  }
}

$outputDir = Join-Path $installerRoot "output"
New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
Push-Location $installerRoot
try {
  Invoke-CheckedCommand $compilerPath @("setup.iss")
} finally {
  Pop-Location
}

$setupFile = Join-Path $outputDir "setup.exe"
if (-not (Test-Path -LiteralPath $setupFile)) {
  throw "Inno Setup completed without producing $setupFile."
}
Write-Host "`nWindows installer created: $setupFile"
