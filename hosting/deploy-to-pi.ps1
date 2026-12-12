<#
  Puts the Fuel Depot demo on the Raspberry Pi.

  First time (installs the web server and public link on the Pi, then copies the app):
    .\hosting\deploy-to-pi.ps1 -PiHost 192.168.1.50 -PiUser pi -Setup

  After any app change (rebuilds and copies the app):
    .\hosting\deploy-to-pi.ps1 -PiHost 192.168.1.50 -PiUser pi

  Show the current public link:
    .\hosting\deploy-to-pi.ps1 -PiHost 192.168.1.50 -PiUser pi -ShowLink

  The Pi asks for its password over SSH; type it in the terminal when asked.
#>
param(
  [Parameter(Mandatory = $true)][string]$PiHost,
  [string]$PiUser = "pi",
  [switch]$Setup,
  [switch]$SkipBuild,
  [switch]$ShowLink
)

$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$target = "$PiUser@$PiHost"

function Invoke-Checked([string]$what, [scriptblock]$cmd) {
  & $cmd
  if ($LASTEXITCODE -ne 0) { throw "$what failed (exit $LASTEXITCODE)" }
}

if ($ShowLink) {
  Invoke-Checked "Reading the link" { ssh -t $target "bash ~/fuel-depot-hosting/show-link.sh" }
  return
}

Push-Location $root
try {
  if ($Setup) {
    Write-Host "== Copying setup files to the Pi"
    Invoke-Checked "Making the folder" { ssh $target "mkdir -p ~/fuel-depot-hosting" }
    $files = (Get-ChildItem (Join-Path $root "hosting\pi") -File).FullName
    Invoke-Checked "Copying setup files" { scp @files "${target}:fuel-depot-hosting/" }
    Write-Host "== Running setup on the Pi (it may ask for the Pi's password for sudo)"
    Invoke-Checked "Pi setup" { ssh -t $target "bash ~/fuel-depot-hosting/pi-setup.sh" }
  }

  if (-not $SkipBuild) {
    Write-Host "== Building the demo web version"
    Invoke-Checked "Build" { npm run build:demo }
  }
  if (-not (Test-Path (Join-Path $root "dist\index.html"))) { throw "No build in dist. Run without -SkipBuild." }

  Write-Host "== Packing"
  $pack = Join-Path $env:TEMP "fuel-depot-web.tgz"
  if (Test-Path $pack) { Remove-Item $pack -Force }
  Invoke-Checked "Packing" { tar -czf $pack -C (Join-Path $root "dist") . }

  Write-Host "== Copying to the Pi"
  Invoke-Checked "Copying" { scp $pack "${target}:/tmp/fuel-depot-web.tgz" }

  Write-Host "== Swapping in the new version"
  $swap = "set -e; sudo rm -rf /var/www/fuel-depot.new; sudo mkdir -p /var/www/fuel-depot.new; " +
          "sudo tar -xzf /tmp/fuel-depot-web.tgz -C /var/www/fuel-depot.new; " +
          "sudo rm -rf /var/www/fuel-depot.old; " +
          "if [ -d /var/www/fuel-depot ]; then sudo mv /var/www/fuel-depot /var/www/fuel-depot.old; fi; " +
          "sudo mv /var/www/fuel-depot.new /var/www/fuel-depot; rm -f /tmp/fuel-depot-web.tgz; " +
          "echo; echo Home network: http://`$(hostname -I | awk '{print `$1}'):8080; " +
          "echo Public link: `$(bash ~/fuel-depot-hosting/show-link.sh 2>/dev/null || echo 'run with -Setup first')"
  Invoke-Checked "Swap" { ssh -t $target $swap }
  Write-Host "Done. The previous version is kept on the Pi in /var/www/fuel-depot.old"
}
finally {
  Pop-Location
}
