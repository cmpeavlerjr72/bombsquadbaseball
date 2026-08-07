# start-remote.ps1
# One command to view the Pratt Baseball dev site over the internet.
# Starts the Next.js dev server + a Cloudflare quick tunnel, waits for the
# public URL, prints it, then hands your prompt back (both keep running hidden).
# Stop everything later with:  .\stop-remote.ps1
#
#   Usage:  powershell -ExecutionPolicy Bypass -File .\start-remote.ps1

$ErrorActionPreference = 'Stop'
$web = $PSScriptRoot

# --- log files -------------------------------------------------------------
$logDir = Join-Path $web '.tunnel-logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$devOut = Join-Path $logDir 'dev.out.log'
$devErr = Join-Path $logDir 'dev.err.log'
$cfOut  = Join-Path $logDir 'cf.out.log'
$cfErr  = Join-Path $logDir 'cf.err.log'
Remove-Item $devOut, $devErr, $cfOut, $cfErr -ErrorAction SilentlyContinue

# --- locate npm + cloudflared ---------------------------------------------
$npmCmd = Join-Path (Split-Path (Get-Command node).Source) 'npm.cmd'
$cf = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
if (-not (Test-Path $cf)) {
  $g = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($g) { $cf = $g.Source }
  else { throw 'cloudflared not found. Install it with: winget install Cloudflare.cloudflared' }
}

# --- start Next.js dev server ---------------------------------------------
Write-Host 'Starting Next.js dev server...' -ForegroundColor Cyan
$dev = Start-Process -FilePath $npmCmd -ArgumentList 'run', 'dev' -WorkingDirectory $web `
  -RedirectStandardOutput $devOut -RedirectStandardError $devErr -WindowStyle Hidden -PassThru

$deadline = (Get-Date).AddSeconds(90); $ready = $false
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Milliseconds 700
  if ((Select-String -Path $devOut, $devErr -Pattern 'Ready in|- Local:' -Quiet -ErrorAction SilentlyContinue)) { $ready = $true; break }
}
if ($ready) { Write-Host 'Dev server ready at http://localhost:3000' -ForegroundColor Green }
else { Write-Host 'Dev server not confirmed ready; continuing anyway.' -ForegroundColor Yellow }

# --- start Cloudflare quick tunnel ----------------------------------------
Write-Host 'Starting Cloudflare tunnel...' -ForegroundColor Cyan
$tun = Start-Process -FilePath $cf -ArgumentList 'tunnel', '--url', 'http://localhost:3000' `
  -RedirectStandardOutput $cfOut -RedirectStandardError $cfErr -WindowStyle Hidden -PassThru

$deadline = (Get-Date).AddSeconds(90); $url = $null
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Milliseconds 700
  $m = Select-String -Path $cfErr, $cfOut -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($m) { $url = $m.Matches[0].Value; break }
}

# --- record PIDs so stop-remote.ps1 can clean up --------------------------
"$($dev.Id)`r`n$($tun.Id)" | Set-Content (Join-Path $logDir 'pids.txt')

Write-Host ''
if ($url) {
  Write-Host '=====================================================' -ForegroundColor Green
  Write-Host "  PUBLIC URL:  $url" -ForegroundColor Green
  Write-Host '  Open on any device, anywhere.' -ForegroundColor Green
  Write-Host '=====================================================' -ForegroundColor Green
}
else {
  Write-Host 'Could not read the tunnel URL. Recent cloudflared log:' -ForegroundColor Red
  Get-Content $cfErr, $cfOut -Tail 20 -ErrorAction SilentlyContinue
}
Write-Host ''
Write-Host "Logs: $logDir"                       -ForegroundColor DarkGray
Write-Host 'Stop everything:  .\stop-remote.ps1' -ForegroundColor DarkGray
