# The Fuel Depot, version 2

The redesigned phone app for The Fuel Depot Ltd, for Android and iPhone. Four roles share one app: customer, operator, admin and driver.

The original version is still in `artifacts/fuel-depot`. The two versions have separate names and settings, so both can sit on the same phone.

Delivery orders now use 100–400 litres, five fuel grades, weekday delivery windows and an optional secondary contact. See [DELIVERY-UPDATES.md](DELIVERY-UPDATES.md) for pricing sources, stock setup, Amber Pay status and regression test commands.

## Install

From the repo root, with pnpm 9 so the install matches the lockfile:

```bash
npx pnpm@9.15.9 install
```

If you move the project to another drive, run the install again. The package links point at the folder where it was first installed.

## Open it on your phone

1. Install **Expo Go** from the Play Store or the App Store.
2. From the repo root, start the app:

   ```bash
   pnpm --filter @workspace/fuel-depot-v2 run phone
   ```

   This goes through a tunnel, so it works even when the phone and computer are on different networks. If both are on the same Wi-Fi, `run dev` is faster.
3. Scan the QR code. On Android, use Expo Go's scanner. On iPhone, use the Camera app.

This app uses Expo SDK 54. If the store's Expo Go is a newer SDK and refuses to open the project, use the installable build below instead.

On the sign-in screen, tap a role to enter:

| Role | Email | Password |
|------|--------|----------|
| Admin | admin@fueldepot.com | admin123 |
| Operator | ops@fueldepot.com | password123 |
| Driver | reid@fueldepot.com | password123 |
| Customer | john@agic.com | password123 |

## Keep it online on a Raspberry Pi

`RASPBERRY-PI.md` at the repo root sets up a Pi that serves this app to Expo Go all day at one fixed `https://` address.

## Build an installable app

Builds run on Expo's cloud service (EAS), so you need a free Expo account. You do not need Android Studio or a Mac.

This folder is not a git repo, so tell EAS where the project starts. In PowerShell:

```powershell
npm install -g eas-cli
eas login
cd E:\Fuel-Depot-main\artifacts\fuel-depot-v2
$env:EAS_NO_VCS = "1"
$env:EAS_PROJECT_ROOT = "E:\Fuel-Depot-main"
eas init          # links this app to your Expo account, once
```

The two `$env:` lines last until you close that PowerShell window. Set them again in a new window. `.easignore` at the repo root keeps secrets, business papers and raw artwork out of the upload.

- **Android test file (APK):** `pnpm --filter @workspace/fuel-depot-v2 run build:apk`. EAS gives a link. Open it on an Android phone to install.
- **Store builds:** `pnpm --filter @workspace/fuel-depot-v2 run build:store`. This makes a Play Store bundle and an iPhone build. Google Play needs the company account; see `The-Fuel-Depot-Google-Play-DUNS-Jamaica.pdf`. The iPhone build needs an Apple Developer account.

`eas.json` pins pnpm 9 so cloud builds install exactly what this machine does.

**App ID:** `app.json` sets `com.thefueldepot.app` for Android and iPhone. Confirm it before the first store upload. The stores do not let you change it afterwards.

## Check before building

```bash
pnpm --filter @workspace/fuel-depot-v2 run typecheck
pnpm --filter @workspace/fuel-depot-v2 run check:native
```

The second command compiles the Android and iPhone bundles without a phone. It writes to `dist-native`, which git ignores.

For a quick look in a browser at phone size, `run web` opens http://localhost:8082. The phone is the real target.

## Admin sales report

The admin Overview has a sales report laid out like the phone's Screen Time page: a Week, Month and Year switch, the average with the change from last period, stacked bars by fuel type with an average line, a legend with values, a table view, three summary tiles and top customers. Tap a bar to see that day or month on its own. The code is in `components/charts/SalesReport.tsx`, and the fuel colours are in `constants/charts.ts`.

So the charts have something to show, `context/demoHistory.ts` adds sample delivered orders from 1 January last year to yesterday (fixed seed 42). Remove it when the app has a real server. Saved orders moved to a new storage key (`orders_v5`), so test phones and browsers start again from the sample data.

## Where the data lives

Orders, invoices and stock are saved on each phone. A customer's order on one phone does not reach the operator's phone yet. A shared server is the next step before real customers use it.

## Design

The app uses The Fuel Depot's logo colours on a light background, so the logo reads and screens hold up in bright sun.

- Colours live in `constants/colors.ts`. Green is for every action. Gold fill means a delivery is moving now and is never used for text.
- Type lives in `constants/type.ts`. Archivo is used throughout, and its wide bold italic is only for big numbers. The font files are in `assets/fonts` under the SIL Open Font License (`Archivo-OFL.txt`).
- The slanted progress cells in `components/ui/ProgressCells.tsx` come from the solar panel in the logo. They are used only for progress.
- Customers order in three steps: fuel and litres, then place, day and time window, then check and place.
- Bottom sheets use `components/KeyboardSafeModal.tsx`, and forms use the keyboard-aware scroll view, so the phone keyboard never covers a field.
- The app icon is the logo's sun over the solar panel, drawn as `assets/images/icon.png` and `adaptive-icon.png`.
