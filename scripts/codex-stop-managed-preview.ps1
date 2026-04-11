Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = (Resolve-Path (Join-Path $scriptDir '..')).Path

$pidFile = Join-Path $repoRoot '.codex-preview.pid'
$stdoutLog = Join-Path $repoRoot '.codex-preview.out.log'
$stderrLog = Join-Path $repoRoot '.codex-preview.err.log'

function Clear-ManagedPreviewFiles {
  foreach ($path in @($pidFile, $stdoutLog, $stderrLog)) {
    if (Test-Path -LiteralPath $path) {
      try {
        Remove-Item -LiteralPath $path -Force -ErrorAction Stop
      } catch {
        Clear-Content -LiteralPath $path -Force -ErrorAction SilentlyContinue
      }
    }
  }
}

function Read-ManagedPreviewPid {
  if (-not (Test-Path -LiteralPath $pidFile)) {
    return $null
  }

  $rawContent = Get-Content -LiteralPath $pidFile -Raw -ErrorAction SilentlyContinue
  if ($null -eq $rawContent) {
    return $null
  }

  $rawValue = $rawContent.Trim()
  if (-not $rawValue) {
    return $null
  }

  $parsedPid = 0
  if (-not [int]::TryParse($rawValue, [ref] $parsedPid)) {
    throw "Managed preview PID file is invalid: $pidFile"
  }

  return $parsedPid
}

$managedPid = Read-ManagedPreviewPid
if ($null -ne $managedPid) {
  $process = Get-Process -Id $managedPid -ErrorAction SilentlyContinue
  if ($process) {
    Stop-Process -Id $managedPid -Force -ErrorAction Stop
    $process.WaitForExit(5000) | Out-Null
  }
}

Clear-ManagedPreviewFiles
Write-Output 'Managed preview stopped.'
