# Showing the app to the client from the Raspberry Pi

This puts the **web version** of Fuel Depot on the Pi, with a public link the
client can open on any phone. It's for demos before the Play Store release.

The demo build shows **Customer / Driver / Admin** buttons on the sign-in page.
Each phone keeps its own demo data: place an order as Customer, then switch to
Admin or Driver on the same phone to work it.

## What runs on the Pi

- **Caddy** serves the app on port 8080 and starts when the Pi boots.
- **cloudflared** makes a free public `https://….trycloudflare.com` link, with
  no domain and no router changes. The link **changes when the Pi or tunnel
  restarts**, so check it before sending it to the client.

## Before you start

1. The Pi runs Raspberry Pi OS (Debian 12), is on the network, and has SSH on
   (`sudo raspi-config` → Interface Options → SSH).
2. From this PC, `ssh pi@<pi address>` works. Use your Pi's user name and address.
3. Node is installed on this PC (it is).

## First time

Run from `F:\Fuel-Depot-v2` in PowerShell:

```powershell
.\hosting\deploy-to-pi.ps1 -PiHost 192.168.1.50 -PiUser pi -Setup
```

It installs Caddy and cloudflared on the Pi, builds the demo, copies it over,
and prints the home-network address and the public link.

## After changing the app

```powershell
.\hosting\deploy-to-pi.ps1 -PiHost 192.168.1.50 -PiUser pi
```

## Get the current public link

```powershell
.\hosting\deploy-to-pi.ps1 -PiHost 192.168.1.50 -PiUser pi -ShowLink
```

## Try the build on this PC first

```powershell
npm run build:demo
npm run serve:web
```

Then open http://localhost:8090.

## Undo a bad update

The previous version stays on the Pi in `/var/www/fuel-depot.old`:

```bash
sudo rm -rf /var/www/fuel-depot && sudo mv /var/www/fuel-depot.old /var/www/fuel-depot
```

## Later

- A fixed address (for example `demo.yourdomain.com`) needs a domain and a named
  Cloudflare tunnel instead of the quick one.
- Real use with shared orders across phones needs a server and database; the
  demo keeps data on each phone.
- The old `server/serve.js` and `scripts/build.js` were for Expo Go and are not
  used here.
