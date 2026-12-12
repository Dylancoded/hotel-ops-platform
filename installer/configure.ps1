param(
  [Parameter(Mandatory = $true)]
  [string]$DatabaseUrlFile,
  [Parameter(Mandatory = $true)]
  [string]$EnvironmentFile
)

$ErrorActionPreference = "Stop"

try {
  $databaseUrl = [System.IO.File]::ReadAllText($DatabaseUrlFile).Trim()
  $parsedUrl = $null
  if (-not [System.Uri]::TryCreate($databaseUrl, [System.UriKind]::Absolute, [ref]$parsedUrl) -or
      $parsedUrl.Scheme -ne "mysql" -or
      [string]::IsNullOrWhiteSpace($parsedUrl.UserInfo) -or
      [string]::IsNullOrWhiteSpace($parsedUrl.AbsolutePath.Trim("/"))) {
    throw "The MySQL connection details could not be validated."
  }

  $randomBytes = New-Object byte[] 48
  $randomGenerator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    $randomGenerator.GetBytes($randomBytes)
  } finally {
    $randomGenerator.Dispose()
  }
  $jwtSecret = [System.BitConverter]::ToString($randomBytes).Replace("-", "").ToLowerInvariant()

  $contents = "NODE_ENV=production`r`nPORT=3000`r`nDATABASE_URL=$databaseUrl`r`nJWT_SECRET=$jwtSecret`r`n"
  [System.IO.File]::WriteAllText(
    $EnvironmentFile,
    $contents,
    [System.Text.UTF8Encoding]::new($false)
  )

  $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
  & icacls.exe $EnvironmentFile /inheritance:r /grant:r "$($identity):(R)" "*S-1-5-18:(F)" "*S-1-5-32-544:(F)" | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw "Could not restrict access to the application configuration."
  }
} finally {
  if (Test-Path -LiteralPath $DatabaseUrlFile) {
    Remove-Item -LiteralPath $DatabaseUrlFile -Force
  }
}
