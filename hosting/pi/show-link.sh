#!/usr/bin/env bash
# Prints the current public demo link (it changes when the Pi or tunnel restarts).
sudo journalctl -u fuel-depot-tunnel --no-pager | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -1
