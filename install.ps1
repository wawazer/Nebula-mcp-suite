# Nebula MCP Suite — one-line installer for Windows PowerShell.
# Usage:
#   irm https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.ps1 | iex
# Local:
#   .\install.ps1 [command ...]   (uses the local repo CLI when run from a clone)
$ErrorActionPreference = "Stop"
$Repo = "github:wawazer/Nebula-mcp-suite"

function Fail([string]$Message) {
  Write-Error $Message
  exit 1
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Fail "Node.js 20+ belum terpasang. Install dulu dari https://nodejs.org lalu jalankan ulang."
}
$major = 0
try {
  $major = [int](node -p "process.versions.node.split('.')[0]")
} catch {
  $major = 0
}
if ($major -lt 20) {
  Fail "Node.js 20+ dibutuhkan (terdeteksi: $(node --version))."
}

$CliArgs = @($args)
if ($CliArgs.Count -eq 0) {
  $CliArgs = @("init")
} elseif ($CliArgs[0] -like "-*" -and ($CliArgs[0] -notin @("--version", "-v", "--help", "-h"))) {
  $CliArgs = @("init") + $CliArgs
}

$localCli = $null
if ($MyInvocation.MyCommand.Path) {
  $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
  $candidate = Join-Path $scriptDir "bin/cli.js"
  if (Test-Path $candidate) { $localCli = $candidate }
}

if ($localCli) {
  & node $localCli @CliArgs
} else {
  if (-not (Get-Command npx -ErrorAction SilentlyContinue)) {
    Fail "npx tidak ditemukan. Install npm/Node.js 20+ dulu."
  }
  & npx -y $Repo @CliArgs
}
exit $LASTEXITCODE
