import { feeForParish } from "@/constants/jamaica";
import type { FuelType, Order } from "./AppContext";

/**
 * Demo sales history: delivered orders from 1 January last year to yesterday for the two sample customers,
 * so the admin sales charts have something real-looking to show.
 * Deterministic (SEED 42) and relative to the day the app first loads.
 * Remove this when the app has a real server and real orders.
 */
const SEED = 42;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CUSTOMERS = [
  {
    id: "cust-001",
    name: "John Smith",
    company: "AGIC Ocho Rios",
    parish: "St. Ann",
    address: "Main Street, Ocho Rios, St. Ann",
    lat: 18.4074,
    lng: -77.1031,
    share: 0.55,
  },
  {
    id: "cust-002",
    name: "Maria Brown",
    company: "Kingston Transport Co.",
    parish: "Kingston",
    address: "Spanish Town Road, Kingston 11",
    lat: 17.9852,
    lng: -76.8183,
    share: 0.45,
  },
];

const DRIVERS = [
  { id: "driver-001", name: "Reid Thompson", phone: "+1 876 555 0199" },
  { id: "driver-002", name: "Marcus Brown", phone: "+1 876 555 0211" },
];

/** Busier towards the end of the week, quiet on Saturday, closed on Sunday (index = getDay()) */
const WEEKDAY_FACTOR = [0, 1.0, 1.1, 1.0, 1.2, 1.3, 0.6];

export function makeDemoHistory(now: Date, prices: Record<FuelType, number>): Order[] {
  const rng = mulberry32(SEED);
  const out: Omit<Order, "orderNumber" | "id">[] = [];
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  // Start on 1 January last year, so this year can be compared with a full last year
  const firstDay = new Date(today.getFullYear() - 1, 0, 1);
  const daysBack = Math.round((today.getTime() - firstDay.getTime()) / 86_400_000);

  for (let back = daysBack; back >= 1; back--) {
    const day = new Date(today);
    day.setDate(day.getDate() - back);
    const weekday = WEEKDAY_FACTOR[day.getDay()];
    if (!weekday) continue;
    // Gentle growth over the year: about 0.8x a year ago up to 1.2x now
    const growth = 0.8 + (0.4 * (daysBack - back)) / daysBack;
    let expected = 1.4 * weekday * growth;
    let count = 0;
    while (expected > 0) {
      if (rng() < Math.min(1, expected)) count++;
      expected -= 1;
    }
    for (let k = 0; k < count; k++) {
      const customer = rng() < CUSTOMERS[0].share ? CUSTOMERS[0] : CUSTOMERS[1];
      const r = rng();
      const fuelType: FuelType = r < 0.55 ? "Diesel" : r < 0.85 ? "Petrol 87" : "Petrol 90";
      // 100–400 litres in steps of 50: one delivery unit, as the order form allows
      const quantity = 100 + 50 * Math.floor(rng() * 7);
      const ratePerLitre = Math.round(prices[fuelType] * (0.94 + rng() * 0.08) * 100) / 100;
      const deliveryFee = feeForParish(customer.parish);
      const driver = DRIVERS[rng() < 0.5 ? 0 : 1];
      const placed = new Date(day);
      placed.setDate(placed.getDate() - 1);
      placed.setHours(14, Math.floor(rng() * 60));
      const delivered = new Date(day);
      delivered.setHours(9 + Math.floor(rng() * 6), Math.floor(rng() * 60));
      out.push({
        customerId: customer.id,
        customerName: customer.name,
        customerCompany: customer.company,
        fuelType,
        quantity,
        ratePerLitre,
        deliveryFee,
        totalAmount: Math.round((quantity * ratePerLitre + deliveryFee) * 100) / 100,
        status: "delivered",
        parish: customer.parish,
        deliveryArea: customer.parish,
        deliveryAddress: customer.address,
        deliveryLat: customer.lat,
        deliveryLng: customer.lng,
        driverId: driver.id,
        driverName: driver.name,
        driverPhone: driver.phone,
        createdAt: placed.toISOString(),
        deliveredAt: delivered.toISOString(),
        litresDelivered: quantity,
      });
    }
  }

  return out.map((o, i) => ({ ...o, id: `demo-${i + 1}`, orderNumber: `ORD-${1001 + i}` }));
}

/** Sample orders plus the demo history, newest first */
export function withDemoHistory(sample: Order[], prices: Record<FuelType, number>): Order[] {
  return [...sample, ...makeDemoHistory(new Date(), prices)].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
