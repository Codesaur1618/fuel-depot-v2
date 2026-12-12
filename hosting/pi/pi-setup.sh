#!/usr/bin/env bash
# One-time setup on the Raspberry Pi (Raspberry Pi OS / Debian 12).
# Installs Caddy (web server) and cloudflared (public link), and starts both on boot.
# Run from the folder this file is in:  bash pi-setup.sh
set -euo pipefail
cd "$(dirname "$0")"

echo "== Installing Caddy"
sudo apt-get update
sudo apt-get install -y caddy curl

echo "== Installing cloudflared"
if ! command -v cloudflared >/dev/null; then
  arch="$(dpkg --print-architecture)"   # arm64 on a 64-bit Pi, armhf on 32-bit
  curl -fsSL -o /tmp/cloudflared.deb "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${arch}.deb"
  sudo dpkg -i /tmp/cloudflared.deb
  rm /tmp/cloudflared.deb
fi

echo "== Web folder"
sudo mkdir -p /var/www/fuel-depot
if [ ! -f /var/www/fuel-depot/index.html ]; then
  echo "<p>Fuel Depot demo: no build copied yet.</p>" | sudo tee /var/www/fuel-depot/index.html >/dev/null
fi

echo "== Web server on port 8080"
sudo cp Caddyfile /etc/caddy/Caddyfile
sudo systemctl enable caddy
sudo systemctl restart caddy

echo "== Public link"
sudo cp fuel-depot-tunnel.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable fuel-depot-tunnel
sudo systemctl restart fuel-depot-tunnel

echo "== Waiting for the link"
for i in $(seq 1 30); do
  url="$(sudo journalctl -u fuel-depot-tunnel --no-pager | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -1 || true)"
  [ -n "$url" ] && break
  sleep 2
done
echo
echo "On your home network: http://$(hostname -I | awk '{print $1}'):8080"
echo "Public demo link:     ${url:-not ready yet, run: bash show-link.sh}"
