# stop-remote.ps1
# Stops the dev server + Cloudflare tunnel started by start-remote.ps1.
#
#   Usage:  powershell -ExecutionPolicy Bypass -File .\stop-remote.ps1

$web = $PSScriptRoot
$pidFile = Join-Path $web '.tunnel-logs\pids.txt'

if (Test-Path $pidFile) {
  Get-Content $pidFile | ForEach-Object {
    $procId = $_.Trim()
    if ($procId) {
      # /T kills the whole process tree (npm -> node, cloudflared, etc.)
      cmd /c "taskkill /PID $procId /T /F" 2>$null | Out-Null
      Write-Host "Stopped PID $procId (and children)."
    }
  }
  Remove-Item $pidFile -ErrorAction SilentlyContinue
}

# Fallback: sweep up any stray cloudflared quick tunnels.
Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" -ErrorAction SilentlyContinue |
  ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force -ErrorAction Stop } catch {} }

Write-Host 'Done — dev server and tunnel stopped.' -ForegroundColor Green
