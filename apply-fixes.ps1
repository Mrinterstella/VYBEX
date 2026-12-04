# VYBEX Phase 0 - applies the fixes, sets safe secrets, resets the DB, runs all checks.
# Run from the project folder (the one that contains package.json):
#   powershell -ExecutionPolicy Bypass -File .\apply-fixes.ps1
$ErrorActionPreference = "Continue"
$root = (Get-Location).Path
if (-not (Test-Path -LiteralPath (Join-Path $root "package.json"))) { Write-Host "Run this inside the vybex project folder (where package.json is)." -ForegroundColor Red; exit 1 }
$zip = Join-Path $root "vybex-fixes.zip"
$folder = Join-Path $root "vybex-fixes"
if (-not (Test-Path -LiteralPath $zip) -and -not (Test-Path -LiteralPath $folder)) { Write-Host "Neither vybex-fixes (folder) nor vybex-fixes.zip is in this folder." -ForegroundColor Red; exit 1 }

$log = Join-Path $root "phase0-log.txt"
Start-Transcript -Path $log -Force | Out-Null
$results = [ordered]@{}

# 1. Backup (code + old database)
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backup = Join-Path (Split-Path $root -Parent) ("vybex-backup-" + $stamp)
New-Item -ItemType Directory -Path $backup -Force | Out-Null
foreach ($item in @("src", "prisma", "next.config.ts")) {
  $p = Join-Path $root $item
  if (Test-Path -LiteralPath $p) { Copy-Item -LiteralPath $p -Destination $backup -Recurse -Force }
}
Write-Host "Backup saved to: $backup"
$results["Backup"] = "PASS"

# 2. Apply fixed files (.NET calls, so [id] and [token] folder names are safe)
try {
  $srcRoot = $null
  $usedZip = $false
  $tmp = Join-Path $root ".fixes-tmp"
  if (Test-Path -LiteralPath $folder) {
    $marker = Get-ChildItem -LiteralPath $folder -Recurse -File -Filter "constants.ts" | Where-Object { $_.FullName -match 'src[\\/]lib[\\/]constants\.ts$' } | Select-Object -First 1
    if ($marker) { $srcRoot = $marker.FullName.Substring(0, $marker.FullName.Length - 'src\lib\constants.ts'.Length).TrimEnd('\', '/') }
  }
  if (-not $srcRoot -and (Test-Path -LiteralPath $zip)) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force }
    [System.IO.Compression.ZipFile]::ExtractToDirectory($zip, $tmp)
    $srcRoot = $tmp
    $usedZip = $true
  }
  if (-not $srcRoot) { throw "Could not find the fixed files (src\lib\constants.ts) in vybex-fixes." }
  Write-Host ("Using fixes from: " + $srcRoot)
  $files = Get-ChildItem -LiteralPath $srcRoot -Recurse -File | Where-Object { $_.Extension -ne ".md" }
  foreach ($f in $files) {
    $rel = $f.FullName.Substring($srcRoot.Length).TrimStart('\', '/')
    $dest = Join-Path $root $rel
    [System.IO.Directory]::CreateDirectory((Split-Path $dest -Parent)) | Out-Null
    [System.IO.File]::Copy($f.FullName, $dest, $true)
    Write-Host ("copied " + $rel)
  }
  if ($usedZip) { Remove-Item -LiteralPath $tmp -Recurse -Force }
  $results["Apply fixed files"] = "PASS (" + $files.Count + " files)"
} catch {
  Write-Host ("Apply failed: " + $_.Exception.Message) -ForegroundColor Red
  $results["Apply fixed files"] = "FAIL"
}

# 3. .env: generate real secrets only where placeholders exist (nothing is printed)
function New-RandomHex([int]$bytes) {
  $b = New-Object byte[] $bytes
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  return (($b | ForEach-Object { $_.ToString("x2") }) -join "")
}
function New-StrongPassword([int]$len) {
  $chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_"
  $b = New-Object byte[] $len
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  return (-join ($b | ForEach-Object { $chars[$_ % $chars.Length] }))
}
$envPath = Join-Path $root ".env"
if (-not (Test-Path -LiteralPath $envPath)) {
  $ex = Join-Path $root ".env.example"
  if (Test-Path -LiteralPath $ex) { Copy-Item -LiteralPath $ex -Destination $envPath } else { New-Item -ItemType File -Path $envPath | Out-Null }
}
$lines = [System.IO.File]::ReadAllLines($envPath)
$out = New-Object System.Collections.Generic.List[string]
foreach ($l in $lines) {
  if ($l -match '^AUTH_SECRET=(.*)$') {
    $v = $Matches[1].Trim('"')
    if ($v -match 'REPLACE' -or $v.Length -lt 32) { $l = 'AUTH_SECRET="' + (New-RandomHex 48) + '"'; Write-Host "AUTH_SECRET: new secret generated" } else { Write-Host "AUTH_SECRET: kept existing" }
  } elseif ($l -match '^SEED_ADMIN_PASSWORD=(.*)$') {
    $v = $Matches[1].Trim('"')
    if ($v -match 'REPLACE|ChangeMe' -or $v.Length -lt 12) { $l = 'SEED_ADMIN_PASSWORD="' + (New-StrongPassword 20) + '"'; Write-Host "SEED_ADMIN_PASSWORD: new password generated (open .env to read it)" } else { Write-Host "SEED_ADMIN_PASSWORD: kept existing" }
  }
  $out.Add($l)
}
[System.IO.File]::WriteAllLines($envPath, $out.ToArray(), (New-Object System.Text.UTF8Encoding($false)))
$results[".env secrets"] = "PASS"

# 4. Remove the old database (it was seeded with the placeholder password)
foreach ($f in @("prisma\dev.db", "prisma\dev.db-journal")) {
  $p = Join-Path $root $f
  if (Test-Path -LiteralPath $p) { Remove-Item -LiteralPath $p -Force; Write-Host ("removed " + $f) }
}

# 5. Commands
function Run-Step([string]$name, [string]$exe, [string[]]$cmdArgs) {
  Write-Host ("`n=== " + $name + " ===") -ForegroundColor Cyan
  & $exe @cmdArgs
  if ($LASTEXITCODE -eq 0) { $script:results[$name] = "PASS" } else { $script:results[$name] = "FAIL (exit " + $LASTEXITCODE + ")" }
}
Run-Step "npm install" "npm" @("install")
Run-Step "prisma generate" "npx" @("prisma", "generate")
Run-Step "prisma migrate deploy" "npx" @("prisma", "migrate", "deploy")
Run-Step "db seed" "npm" @("run", "db:seed")
Run-Step "typecheck" "npm" @("run", "typecheck")
Run-Step "unit tests" "npm" @("test")
Run-Step "production build" "npm" @("run", "build")

Write-Host "`n=========== SUMMARY ===========" -ForegroundColor Yellow
foreach ($k in $results.Keys) { Write-Host ($k.PadRight(26) + $results[$k]) }
Write-Host "`nAdmin login: email and password are in your .env (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD). Change the password after the first login."
Write-Host "Log saved to phase0-log.txt (it does not contain your passwords)."
Stop-Transcript | Out-Null
