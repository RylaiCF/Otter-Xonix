Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = (Resolve-Path (Join-Path $scriptDir '..')).Path

$pidFile = Join-Path $repoRoot '.codex-preview.pid'
$stdoutLog = Join-Path $repoRoot '.codex-preview.out.log'
$stderrLog = Join-Path $repoRoot '.codex-preview.err.log'
$previewHost = '127.0.0.1'
$previewPort = 4173
$previewUrl = "http://${previewHost}:$previewPort/"
$readinessAttempts = 30
$readinessDelayMs = 500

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

function Stop-ManagedPreviewProcess([int]$ManagedPid) {
  $process = Get-Process -Id $ManagedPid -ErrorAction SilentlyContinue
  if (-not $process) {
    return
  }

  Stop-Process -Id $ManagedPid -Force -ErrorAction Stop
  $process.WaitForExit(5000) | Out-Null
}

function Get-PortOwners([int]$Port) {
  $matches = @(netstat -ano -p TCP | Select-String ":$Port\s+.*LISTENING")
  if (-not $matches) {
    return @()
  }

  $owners = @()
  foreach ($match in $matches) {
    $columns = @(($match.Line -split '\s+') | Where-Object { $_ })
    if ($columns.Count -lt 5) {
      continue
    }

    if ($columns[1] -notmatch ":$Port$") {
      continue
    }

    if ($columns[3] -ne 'LISTENING') {
      continue
    }

    $ownerPid = 0
    if ([int]::TryParse($columns[4], [ref] $ownerPid)) {
      $owners += $ownerPid
    }
  }

  return @($owners | Sort-Object -Unique)
}

function Wait-ForPortToClear([int]$Port, [int]$Attempts, [int]$DelayMs) {
  for ($attempt = 0; $attempt -lt $Attempts; $attempt += 1) {
    if (@(Get-PortOwners -Port $Port).Count -eq 0) {
      return $true
    }

    Start-Sleep -Milliseconds $DelayMs
  }

  return $false
}

Push-Location $repoRoot

try {
  $existingPid = Read-ManagedPreviewPid
  if ($null -ne $existingPid) {
    Stop-ManagedPreviewProcess -ManagedPid $existingPid
    Clear-ManagedPreviewFiles

    if (-not (Wait-ForPortToClear -Port $previewPort -Attempts 20 -DelayMs 250)) {
      throw "Managed preview stopped, but port $previewPort did not become free in time."
    }
  } else {
    foreach ($path in @($stdoutLog, $stderrLog)) {
      if (Test-Path -LiteralPath $path) {
        Remove-Item -LiteralPath $path -Force -ErrorAction SilentlyContinue
      }
    }
  }

  $portOwners = @(Get-PortOwners -Port $previewPort)
  if ($portOwners.Count -gt 0) {
    $ownerList = ($portOwners -join ', ')
    throw "Managed preview could not start because port $previewPort is already in use by another process (PID: $ownerList)."
  }

  $previewProcess = Start-Process `
    -FilePath 'node' `
    -ArgumentList @(
      'node_modules/vite/bin/vite.js',
      'preview',
      '--configLoader',
      'native',
      '--host',
      $previewHost,
      '--port',
      "$previewPort",
      '--strictPort'
    ) `
    -WorkingDirectory $repoRoot `
    -RedirectStandardOutput $stdoutLog `
    -RedirectStandardError $stderrLog `
    -PassThru

  Set-Content -LiteralPath $pidFile -Value $previewProcess.Id -NoNewline

  $isReady = $false

  for ($attempt = 0; $attempt -lt $readinessAttempts; $attempt += 1) {
    if ($previewProcess.HasExited) {
      break
    }

    $portOwners = @(Get-PortOwners -Port $previewPort)
    if ($portOwners.Count -gt 0 -and -not ($portOwners -contains $previewProcess.Id)) {
      Start-Sleep -Milliseconds $readinessDelayMs
      continue
    }

    try {
      Invoke-WebRequest -UseBasicParsing $previewUrl | Out-Null
      $isReady = $true
      break
    } catch {
      Start-Sleep -Milliseconds $readinessDelayMs
    }
  }

  if (-not $isReady) {
    $stderrTail = ''
    if (Test-Path -LiteralPath $stderrLog) {
      $stderrTail = (Get-Content -LiteralPath $stderrLog -Tail 20 | Out-String).Trim()
    }

    if (-not $previewProcess.HasExited) {
      Stop-ManagedPreviewProcess -ManagedPid $previewProcess.Id
    }

    Clear-ManagedPreviewFiles

    if ($stderrTail) {
      throw "Managed preview failed readiness checks. Last stderr output:`n$stderrTail"
    }

    throw "Managed preview failed readiness checks before $previewUrl became available."
  }

  Write-Output "Managed preview running at $previewUrl (PID $($previewProcess.Id))."
} catch {
  if (Test-Path -LiteralPath $pidFile) {
    $failedPid = Read-ManagedPreviewPid
    if ($null -ne $failedPid) {
      Stop-ManagedPreviewProcess -ManagedPid $failedPid
    }
  }

  Clear-ManagedPreviewFiles
  throw
} finally {
  Pop-Location
}
