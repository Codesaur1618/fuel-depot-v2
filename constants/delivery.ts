/** Delivery policy shared by the order form and order creation. */
export const MIN_ORDER_LITRES = 100;
export const MAX_ORDER_LITRES = 400;
export const DELIVERY_UNIT_CAPACITY_LITRES = 400;

/** Size of each storage tank at the depot, for drawing how full it is */
export const TANK_CAPACITY_LITRES: Record<string, number> = {
  Diesel: 15000, ULSD: 10000, "Petrol 87": 10000, "Petrol 90": 10000, "Petrol 93": 10000,
};

export const FUEL_TYPES = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"] as const;
export type FuelType = (typeof FUEL_TYPES)[number];
// Keep the original Diesel storage key so existing orders, stock and prices survive.
export const FUEL_LABELS: Record<FuelType, string> = {
  Diesel: "Automotive Diesel Oil (ADO)",
  ULSD: "Ultra Low Sulphur Diesel (ULSD)",
  "Petrol 87": "Petrol – 87 Octane",
  "Petrol 90": "Petrol – 90 Octane",
  "Petrol 93": "Petrol – 93 Octane",
};

export const TIME_WINDOWS = {
  morning: { label: "Morning", hours: "10:00 AM – 1:00 PM" },
  afternoon: { label: "Afternoon", hours: "2:00 PM – 5:00 PM" },
} as const;

/** Jamaica's calendar day, independent of the customer's device timezone. */
export function jamaicaToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Jamaica", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function isDeliveryDate(date: string, today = jamaicaToday()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === date
    && date > today && d.getUTCDay() >= 1 && d.getUTCDay() <= 5;
}

export function deliveryDates(count = 6, today = jamaicaToday()): string[] {
  const dates: string[] = [];
  const d = new Date(`${today}T12:00:00Z`);
  while (dates.length < count) {
    d.setUTCDate(d.getUTCDate() + 1);
    const iso = d.toISOString().slice(0, 10);
    if (isDeliveryDate(iso, today)) dates.push(iso);
  }
  return dates;
}

export function quantityError(quantity: number): string {
  return !Number.isFinite(quantity) || quantity < MIN_ORDER_LITRES || quantity > MAX_ORDER_LITRES
    ? "Order between 100 and 400 litres. Each delivery unit holds 400 litres." : "";
}

export function scheduleError(date?: string, window?: string): string {
  if (!date || !isDeliveryDate(date)) return "Choose a future delivery day, Monday–Friday.";
  if (!window || !Object.prototype.hasOwnProperty.call(TIME_WINDOWS, window)) return "Choose 10:00 AM – 1:00 PM or 2:00 PM – 5:00 PM.";
  return "";
}

export function secondaryContactError(phone?: string): string {
  if (!phone?.trim()) return "";
  const digits = phone.replace(/\D/g, "");
  return !/^\+?[\d\s().-]+$/.test(phone.trim()) || digits.length < 7 || digits.length > 15
    ? "Enter a valid secondary contact phone number (7–15 digits)." : "";
}
