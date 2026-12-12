# Delivery updates – 11 November 2026

Implemented in Fuel Depot v2 (now standalone at `F:\Fuel-Depot-v2`). The original v1 app is unchanged.

- Orders must contain 100–400 litres. Each delivery unit holds 400 litres. Presets are 100, 200, 300 and 400 litres, with 50-litre stepper buttons and manual entry.
- Five grades: Automotive Diesel Oil (ADO), Ultra Low Sulphur Diesel (ULSD), Petrol 87, Petrol 90 and Petrol 93. The original `Diesel` storage key still represents ADO, preserving saved prices, inventory and orders.
- Future delivery days are Monday–Friday. Slots are 10:00 AM–1:00 PM and 2:00 PM–5:00 PM. Dates use the Jamaican calendar. The existing tomorrow-onwards booking policy is retained.
- Optional secondary contact phone: validated, saved with the order, shown on review and order details, and callable by the driver.
- Quantity and schedule rules are enforced again in `addOrder`, including reorders. Older saved minimum settings are overridden to 100 litres. Historical orders remain intact; reorders clamp their initial quantity to the new limits.
- Existing installations merge the new fuel inventory entries and price defaults into saved data without discarding existing stock or prices. ULSD and Petrol 93 start with zero stock; enter actual stock through Inventory.

## Prices

Existing ADO, Petrol 87 and Petrol 90 selling prices are retained. ULSD has a provisional reference default of **JMD 271.10/litre**, reported for Petrojam's 5 November 2026 billing prices by [MyMoneyJA](https://mymoneyja.com/petroleum-prices?date=2026-10-01) and [OurJa](https://www.ourja.info/tools/fuel-prices). This is a dated reference, not a confirmed Fuel Depot selling price; confirm it in Admin → Profile → Fuel prices. Direct access to Petrojam's website returned HTTP 403 during research.

No verified Jamaican Petrol 93 price was found. Its price is unset (zero internally), displayed as “Price pending” in the order selector, and order creation rejects it until an admin enters a positive selling price. No price from another grade or country is substituted.

## Amber Pay

No Amber Pay integration was found in the app or API code. Setup remains pending access and provider integration details.

Draft follow-up for Sean (not sent):

> Hi Sean, has Amber Pay processed the access request you resubmitted? Please forward the account activation link and any merchant onboarding/API documentation when available so we can begin setup.

## Checks

Run the delivery policy regression tests with Node 24 or later:

```sh
node --test tests/*.test.mjs
pnpm run typecheck
pnpm run export:web
pnpm run check:native
```
