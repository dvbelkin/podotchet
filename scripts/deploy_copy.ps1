Param(
  [string]$RemoteUser = "tahradm",
  [string]$RemoteHost = "192.168.1.12",
  [string]$RemoteDir = "/home/tahradm/sand"
)

$ErrorActionPreference = "Stop"

function Require-Command($name) {
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    throw "Required command not found: $name"
  }
}

Require-Command ssh
Require-Command scp
Require-Command tar

$timestamp = Get-Date -Format "yyyyMMddHHmmss"
$tmpTar = Join-Path $env:TEMP "sand_deploy_$timestamp.tar.gz"

# Create remote dir first
ssh "$RemoteUser@$RemoteHost" "mkdir -p $RemoteDir"

# Create archive with excludes
$tarArgs = @(
  "-czf", $tmpTar,
  "--exclude", "node_modules",
  "--exclude", "backend/dist",
  "--exclude", "frontend/dist",
  "--exclude", ".git",
  "--exclude", ".env",
  "-C", ".", "."
)
& tar @tarArgs

# Copy archive
scp $tmpTar "${RemoteUser}@${RemoteHost}:$RemoteDir/_deploy.tar.gz"

# Extract on remote and clean
ssh "${RemoteUser}@${RemoteHost}" "cd $RemoteDir && tar -xzf _deploy.tar.gz && rm _deploy.tar.gz"

Remove-Item $tmpTar -Force

Write-Host "Copy complete -> ${RemoteUser}@${RemoteHost}:$RemoteDir"
