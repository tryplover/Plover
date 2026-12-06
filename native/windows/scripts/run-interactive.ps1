<#
.SYNOPSIS
  Build and launch plover-windows in the *interactive* desktop session.

.DESCRIPTION
  The shield, buddy pill, tray icon and foreground watcher need a real user
  desktop. A shell reached over SSH / a service / a scheduled task runs in
  Session 0, which has no visible desktop: windows are created but nobody can
  see them and GetForegroundWindow() returns nothing. This script detects that
  case and hands the launch to the logged-in user's session through a one-shot
  scheduled task (/IT = "run only when user is logged on, interactively").

.EXAMPLE
  .\scripts\run-interactive.ps1                       # daemon, default hub
  .\scripts\run-interactive.ps1 -Hub http://100.97.174.73:47821 -FocusAll 25
  .\scripts\run-interactive.ps1 -Elevated -SuspendBlocked   # hosts layer + freeze
  .\scripts\run-interactive.ps1 -Stop                   # stop it and clean up
#>
param(
  [string]$Hub = $env:PLOVER_SYNC_HUB,
  [int]$FocusAll = 0,
  [string]$Task = "",
  [switch]$SuspendBlocked,
  [switch]$NoHosts,
  [switch]$Elevated,
  [switch]$Debug,
  [switch]$Stop
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$profileDir = if ($Debug) { "debug" } else { "release" }
$exe = Join-Path $root "target\$profileDir\plover-windows.exe"
$taskName = "PloverWindowsInteractive"

if ($Stop) {
  Get-Process plover-windows -ErrorAction SilentlyContinue | Stop-Process -Force
  & $exe --unblock   # hosts block removed, suspended apps resumed
  schtasks /Delete /TN $taskName /F 2>$null | Out-Null
  return
}

if (-not (Test-Path $exe)) {
  Push-Location $root
  if ($Debug) { cargo build } else { cargo build --release }
  Pop-Location
}

$argList = @()
if ($Hub) { $argList += @("--hub", $Hub) }
if ($FocusAll -gt 0) { $argList += @("--focus-all", "$FocusAll") }
if ($Task) { $argList += @("--task", "`"$Task`"") }
if ($SuspendBlocked) { $argList += "--suspend-blocked" }
if ($NoHosts) { $argList += "--no-hosts" }
$argList += @("--status-file", "`"$env:LOCALAPPDATA\Plover\status.json`"")
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\Plover" | Out-Null

$session = (Get-Process -Id $PID).SessionId
if ($session -ne 0) {
  Write-Host "Interactive session $session - launching directly."
  $p = @{ FilePath = $exe; ArgumentList = $argList; WindowStyle = "Minimized" }
  if ($Elevated) { $p.Verb = "RunAs" }
  Start-Process @p
  return
}

Write-Host "This shell is Session 0 (no desktop). Handing off to the logged-in user's session..."
$user = (Get-CimInstance Win32_ComputerSystem).UserName
if (-not $user) { throw "Nobody is logged on interactively; log in on the Dell first." }
$cmd = "`"$exe`" " + ($argList -join " ")
$rl = if ($Elevated) { "HIGHEST" } else { "LIMITED" }
schtasks /Create /TN $taskName /TR $cmd /SC ONCE /ST 00:00 /RU $user /IT /RL $rl /F | Out-Null
schtasks /Run /TN $taskName | Out-Null
Start-Sleep -Seconds 2
Write-Host "Started for $user. Status: $env:LOCALAPPDATA\Plover\status.json"
Write-Host "Stop with: .\scripts\run-interactive.ps1 -Stop"
