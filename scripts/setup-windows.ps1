$ErrorActionPreference = "Stop"

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $projectRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js 22.12 or newer is required. Install the current Node.js LTS release, then reopen PowerShell."
}

$nodeVersion = (& node -p "process.versions.node").Trim()
if ($LASTEXITCODE -ne 0 -or [version]$nodeVersion -lt [version]"22.12") {
  throw "Node.js 22.12 or newer is required. Detected $nodeVersion."
}

if (-not (Get-Command corepack.cmd -ErrorAction SilentlyContinue)) {
  throw "Corepack is required to use the project's pinned pnpm version. Install or enable Corepack, then reopen PowerShell."
}

$envPath = Join-Path $projectRoot ".env"
if (-not (Test-Path $envPath)) {
  $templatePath = Join-Path $projectRoot ".env.windows.example"
  Copy-Item $templatePath $envPath

  $secret = (& node -e 'process.stdout.write(require("node:crypto").randomBytes(48).toString("hex"))')
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($secret)) {
    throw "Could not generate JWT_SECRET using Node.js."
  }

  $contents = [System.IO.File]::ReadAllText($envPath)
  $contents = $contents.Replace("JWT_SECRET=GENERATE_DURING_SETUP", "JWT_SECRET=$($secret.Trim())")
  [System.IO.File]::WriteAllText($envPath, $contents, [System.Text.UTF8Encoding]::new($false))

  Write-Host "Created .env and generated a unique JWT_SECRET."
  Write-Host "Configure DATABASE_URL in .env, then run this script again."
  exit 1
}

function Get-DotEnvValue([string]$name) {
  $pattern = "^\s*$([regex]::Escape($name))\s*="
  $line = Get-Content $envPath | Where-Object { $_ -match $pattern } | Select-Object -Last 1
  if (-not $line) {
    return ""
  }

  $value = ($line -split "=", 2)[1].Trim()
  if ($value.Length -ge 2 -and
      (($value.StartsWith('"') -and $value.EndsWith('"')) -or
       ($value.StartsWith("'") -and $value.EndsWith("'")))) {
    $value = $value.Substring(1, $value.Length - 2)
  }
  return $value
}

$databaseUrl = Get-DotEnvValue "DATABASE_URL"
$parsedDatabaseUrl = $null
if (-not [System.Uri]::TryCreate($databaseUrl, [System.UriKind]::Absolute, [ref]$parsedDatabaseUrl) -or
    $parsedDatabaseUrl.Scheme -ne "mysql" -or
    [string]::IsNullOrWhiteSpace($parsedDatabaseUrl.UserInfo) -or
    [string]::IsNullOrWhiteSpace($parsedDatabaseUrl.AbsolutePath.Trim("/")) -or
    $databaseUrl.Contains("CHANGE_ME")) {
  throw "Set DATABASE_URL in .env to a mysql://USER:URL_ENCODED_PASSWORD@HOST:3306/DATABASE URL."
}

$jwtSecret = Get-DotEnvValue "JWT_SECRET"
if ($jwtSecret.Length -lt 64 -or $jwtSecret -eq "GENERATE_DURING_SETUP") {
  throw "JWT_SECRET in .env must contain at least 64 characters. The setup script generates a 96-character secret on first run."
}

function Invoke-CheckedCommand([string]$command, [string[]]$arguments) {
  Write-Host "`n> $command $($arguments -join ' ')"
  & $command @arguments
  if ($LASTEXITCODE -ne 0) {
    throw "Command failed with exit code $LASTEXITCODE`: $command $($arguments -join ' ')"
  }
}

Invoke-CheckedCommand "corepack.cmd" @("pnpm", "install", "--frozen-lockfile")
Invoke-CheckedCommand "corepack.cmd" @("pnpm", "exec", "drizzle-kit", "migrate")
Invoke-CheckedCommand "corepack.cmd" @("pnpm", "build")

Write-Host "`nSetup complete. Start the server with .\scripts\start-windows.ps1"
Write-Host "Then open http://localhost:$(Get-DotEnvValue 'PORT')/api/health and confirm the database is connected."
