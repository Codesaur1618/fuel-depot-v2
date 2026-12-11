# Fuel Depot v2: UI redesign plan

Status: **draft for your approval.** No app code has been changed yet.

## Where things are

| What | Where |
|---|---|
| Standalone v2 (we work here from now on) | `F:\Fuel-Depot-v2` |
| Original project, untouched | `F:\Fuel-Depot-main` |
| Full backup taken before the split | `F:\Fuel-Depot-backups\fuel-depot-main-full-before-v2-split-2026-12-11.zip` |

The standalone copy no longer needs the monorepo. `package.json` has real versions instead of `catalog:`, the unused `@workspace/api-client-react` link is gone, and `tsconfig.json` no longer points at `../../lib`. It installs with pnpm 9.15.9, all 28 tests pass and the type check is clean.

Run it:

```powershell
cd F:\Fuel-Depot-v2
pnpm run web      # browser at phone size, http://localhost:8082
pnpm run phone    # Expo Go on a real phone
```

## What the current UI gets wrong

From walking through it as customer, driver and admin.

**It looks generic.** Every screen is white rounded cards on a pale green ground. It is tidy, but it could be any app. Nothing says fuel, trucks, Jamaica or "your diesel is on the way". The logo shrinks to a small icon once you are signed in.

**The demo data contradicts itself.** That kills realism fastest:
- Orders are 100–400 litres, but the live order is 3,000 L, "Order again" offers 4,500 L, and admin shows 22,500 L for the week.
- The driver's card for an *AGIC Ocho Rios* order says "Kingston · Kingston Commercial Hub".
- Admin shows 896 delivered but 7 deliveries this week, and ULSD has 0 orders.
- Petrol 93 shows the big word "Pending" where a price goes.

**The delivery has no map.** The driver gets Call, WhatsApp, Navigate and a button. The customer gets four grey bars. Neither one can see where the truck is.

## Design direction (needs your OK)

**"Forecourt": an app that feels like the depot.** The brand colours stay: Jamaica green, gold and black.
1. **The truck is the star.** A live route card with a small map, a truck marker, ETA, and the driver's name and plate. Customer and driver share the same card.
2. **Fuel feels physical.** The litres picker becomes a tank gauge that fills as you choose 100–400 L, in the fuel grade's own colour.
3. **The day sets the colour.** A warm morning/afternoon/evening header behind the greeting, with the time of the next delivery window.
4. **Real numbers.** One consistent demo dataset: real parishes, matching addresses, believable volumes and prices, history that adds up.
5. **Less boxiness.** Fewer, larger sections. Lists without card borders. Bolder type for the key number on each screen.

## Work in phases (each one ends with a check-in)

I stop after each phase and show you screenshots before starting the next.

| Phase | Work | Screens |
|---|---|---|
| 0. Foundations | Design tokens (colours per fuel grade, spacing, shadows, radius), one consistent demo dataset, shared header and section components | everything, invisibly |
| 1. Customer | Home with the live truck card, a new 3-step order (grade, tank gauge, window), order tracking, bills | `(tabs)/*`, `order/*`, `invoice/[id]` |
| 2. Driver | Today's run as a route list, big Start trip / Arrived / Delivered controls usable with gloves, proof of delivery | `(delivery)/*` |
| 3. Operator and admin | Dashboard with stock tanks, a sales chart that matches the data, order queue | `(operator)/*`, `(admin)/*` |
| 4. Sign-in and polish | Sign-in, register, splash, empty states, motion, a pass on small Android phones | `login`, `register`, `components/motion` |

## Tools and packages

Already installed and enough for most of it: Reanimated, SVG, Linear Gradient, Blur, Haptics, Expo Image.

To add (all run inside Expo Go on SDK 54, so no custom build is needed):
- `react-native-maps` for the delivery map. On the web preview it shows a placeholder; the real map is on the phone.

For checking my own work: the browser pane at phone size for screenshots, plus `pnpm test`, `pnpm run typecheck` and `pnpm run check:native` after every phase.

## Safety net

- A zip backup of `F:\Fuel-Depot-v2` before each phase, in `F:\Fuel-Depot-backups\`.
- I'll also suggest `git init` in `F:\Fuel-Depot-v2`, so every phase is a commit you can roll back. I won't do that until you agree.
- Business rules (100–400 L, delivery windows, pricing, GCT) are not touched. The 28 tests guard them.

## Decisions I need from you

1. Is the "Forecourt" direction above right, or do you want something different (darker, more premium, more playful)?
2. Can I add a real map (`react-native-maps`)?
3. Can I set up git in `F:\Fuel-Depot-v2`?
4. Which phase first? I'd start with 0 then 1 (customer).
