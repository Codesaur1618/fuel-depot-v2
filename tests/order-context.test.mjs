import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import * as policy from "../constants/delivery.ts";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const source = readFileSync(new URL("../context/AppContext.tsx", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
} }).outputText;

// Run the real provider with in-memory storage and a minimal React hook host.
async function app(saved = {}) {
  const storage = new Map(Object.entries(saved).map(([key, value]) => [key, JSON.stringify(value)]));
  const states = [];
  const effects = [];
  let cursor = 0;
  let mounted = false;
  const react = {
    createContext: () => ({ Provider: "provider" }),
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
      return [states[index], (value) => { states[index] = typeof value === "function" ? value(states[index]) : value; }];
    },
    useEffect(effect) { if (!mounted) effects.push(effect); },
  };
  const exports = {};
  const dependencies = {
    react,
    "react/jsx-runtime": { jsx: (type, props) => ({ type, props }) },
    "@react-native-async-storage/async-storage": {
      getItem: async (key) => storage.get(key) ?? null,
      setItem: async (key, value) => { storage.set(key, value); },
    },
    "@/constants/delivery": policy,
    "@/constants/jamaica": { COMPANY_LEGAL_NAME: "The Fuel Depot Ltd", DEFAULT_GCT_PERCENT: 15, DEFAULT_MIN_ORDER_LITRES: 100, DEFAULT_TRN: "test" },
    "./demoHistory": { withDemoHistory: (orders) => orders },
  };
  vm.runInNewContext(code, { exports, require: (name) => {
    if (!(name in dependencies)) throw Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  const render = () => { cursor = 0; return exports.AppProvider({ children: null }).props.value; };
  render();
  mounted = true;
  effects.forEach((effect) => effect());
  await new Promise(setImmediate);
  return { render, storage };
}

const validOrder = () => ({ customerId: "test", customerName: "Test", customerCompany: "Test",
  fuelType: "Diesel", quantity: 100, ratePerLitre: 209.19, deliveryFee: 8000,
  totalAmount: 28919, status: "pending", deliveryAddress: "Kingston",
  requestedDate: policy.deliveryDates(1)[0], timeWindow: "morning",
});

test("saved installations retain stock and prices, gain new grades, and enforce the new minimum", async () => {
  const { render } = await app({
    business_settings_v1: { minOrderLitres: 1000, gctPercent: 12 },
    fuel_prices_v1: { Diesel: 222, "Petrol 87": 200, "Petrol 90": 220 },
    inventory_v2: [{ fuelType: "Diesel", stockLitres: 5000, reservedLitres: 50 }],
  });
  const ctx = render();
  assert.equal(ctx.businessSettings.minOrderLitres, 100);
  assert.equal(ctx.businessSettings.gctPercent, 12);
  assert.equal(ctx.fuelPrices.Diesel, 222);
  assert.equal(ctx.fuelPrices.ULSD, 271.1);
  assert.equal(ctx.inventory.length, 5);
  assert.equal(ctx.inventory.find((item) => item.fuelType === "Diesel").stockLitres, 5000);
  assert.equal(ctx.inventory.find((item) => item.fuelType === "ULSD").stockLitres, 0);
  ctx.updateBusinessSettings({ minOrderLitres: 1 });
  assert.equal(render().businessSettings.minOrderLitres, 100);
});

test("invalid orders cannot save or reserve stock by bypassing the form", async () => {
  const { render, storage } = await app();
  for (const patch of [
    { quantity: 99 }, { quantity: 401 }, { quantity: NaN },
    { requestedDate: "2099-01-03" }, // Saturday
    { requestedDate: undefined }, { timeWindow: "evening" },
    { secondaryContactPhone: "bad" }, { fuelType: "Unknown" },
    { fuelType: "Petrol 93" }, { fuelType: "ULSD" }, // Price missing / no stock
  ]) assert.equal(render().addOrder({ ...validOrder(), ...patch }).success, false, JSON.stringify(patch));
  assert.equal(storage.has("orders_v5"), false);
  assert.equal(storage.has("inventory_v2"), false);
});

test("valid order persists the secondary phone, date and slot and reserves its quantity", async () => {
  const { render, storage } = await app();
  const before = render().inventory.find((item) => item.fuelType === "Diesel").reservedLitres;
  const order = { ...validOrder(), secondaryContactPhone: "+1 876 555 0123" };
  assert.equal(render().addOrder(order).success, true);
  await new Promise(setImmediate);
  const saved = JSON.parse(storage.get("orders_v5"))[0];
  assert.equal(saved.secondaryContactPhone, order.secondaryContactPhone);
  assert.equal(saved.requestedDate, order.requestedDate);
  assert.equal(saved.timeWindow, "morning");
  assert.equal(render().inventory.find((item) => item.fuelType === "Diesel").reservedLitres, before + 100);
});

test("saving multiple prices together preserves each change", async () => {
  const { render } = await app();
  const ctx = render();
  ctx.setFuelPrice("ULSD", 280);
  ctx.setFuelPrice("Petrol 93", 260);
  assert.equal(render().fuelPrices.ULSD, 280);
  assert.equal(render().fuelPrices["Petrol 93"], 260);
});

for (const fuelType of policy.FUEL_TYPES) {
  test(`${fuelType} can be ordered at both quantity boundaries after pricing and restocking`, async () => {
    const { render } = await app();
    render().setFuelPrice(fuelType, 250);
    render().adjustInventory(fuelType, 1000, "restock", "Test stock");
    await new Promise(setImmediate);
    for (const quantity of [100, 400]) {
      assert.equal(render().addOrder({ ...validOrder(), fuelType, quantity, ratePerLitre: 250 }).success, true);
      await new Promise(setImmediate);
    }
  });
}
