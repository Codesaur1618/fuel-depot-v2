/** Jamaica parish list + default delivery fees (JMD) for The Fuel Depot Ltd */

export const JAMAICA_PARISHES = [
  "Kingston",
  "St. Andrew",
  "St. Catherine",
  "Clarendon",
  "Manchester",
  "St. Elizabeth",
  "Westmoreland",
  "Hanover",
  "St. James",
  "Trelawny",
  "St. Ann",
  "St. Mary",
  "Portland",
  "St. Thomas",
] as const;

export type JamaicaParish = (typeof JAMAICA_PARISHES)[number];

/** Delivery fee by parish — fee is a consequence of parish, not a separate picker */
export const PARISH_DELIVERY_FEES: Record<string, number> = {
  Kingston: 8000,
  "St. Andrew": 8000,
  "St. Catherine": 12000,
  Clarendon: 15000,
  Manchester: 15000,
  "St. Elizabeth": 20000,
  Westmoreland: 22000,
  Hanover: 22000,
  "St. James": 20000,
  Trelawny: 18000,
  "St. Ann": 15000,
  "St. Mary": 18000,
  Portland: 25000,
  "St. Thomas": 15000,
};

export const DEFAULT_DELIVERY_FEE = 30000;

export function feeForParish(parish: string): number {
  return PARISH_DELIVERY_FEES[parish] ?? DEFAULT_DELIVERY_FEE;
}

export const COMPANY_LEGAL_NAME = "The Fuel Depot Ltd";
export const COMPANY_TAGLINE = "Better Power, Better Performance";
export const COMPANY_ADDRESS = "10 Argyle Road, Kingston, Jamaica";
export const COMPANY_PHONE = "+1 876 555 0000";
export const DEFAULT_TRN = "001-234-567";
export const DEFAULT_GCT_PERCENT = 15;
export { MIN_ORDER_LITRES as DEFAULT_MIN_ORDER_LITRES, TIME_WINDOWS } from "./delivery";
import { TIME_WINDOWS } from "./delivery";

export type LatLng = { lat: number; lng: number };

/** The depot at 10 Argyle Road, Kingston: where every truck starts */
export const DEPOT_LOCATION: LatLng = { lat: 17.9905, lng: -76.7865 };

/** Main town of each parish, used to place a delivery on the map when the order has no GPS pin */
export const PARISH_CENTERS: Record<JamaicaParish, LatLng & { town: string }> = {
  Kingston: { town: "Kingston", lat: 17.9714, lng: -76.7931 },
  "St. Andrew": { town: "Half Way Tree", lat: 18.0126, lng: -76.7967 },
  "St. Catherine": { town: "Spanish Town", lat: 17.9911, lng: -76.9574 },
  Clarendon: { town: "May Pen", lat: 17.9645, lng: -77.2434 },
  Manchester: { town: "Mandeville", lat: 18.041, lng: -77.507 },
  "St. Elizabeth": { town: "Black River", lat: 18.0261, lng: -77.8487 },
  Westmoreland: { town: "Savanna-la-Mar", lat: 18.2188, lng: -78.1336 },
  Hanover: { town: "Lucea", lat: 18.451, lng: -78.1736 },
  "St. James": { town: "Montego Bay", lat: 18.4762, lng: -77.8939 },
  Trelawny: { town: "Falmouth", lat: 18.4936, lng: -77.6559 },
  "St. Ann": { town: "Ocho Rios", lat: 18.4074, lng: -77.1031 },
  "St. Mary": { town: "Port Maria", lat: 18.3703, lng: -76.8903 },
  Portland: { town: "Port Antonio", lat: 18.1765, lng: -76.4504 },
  "St. Thomas": { town: "Morant Bay", lat: 17.8815, lng: -76.4093 },
};

/**
 * Jamaica's coastline, simplified to about 30 points (longitude, latitude), clockwise from Negril.
 * Good enough to place a pin in the right parish; not for navigation.
 */
export const JAMAICA_COAST: readonly (readonly [number, number])[] = [
  [-78.37, 18.33], [-78.33, 18.4], [-78.2, 18.45], [-78.05, 18.46], [-77.92, 18.5],
  [-77.75, 18.51], [-77.6, 18.49], [-77.46, 18.47], [-77.33, 18.46], [-77.2, 18.44],
  [-77.07, 18.41], [-76.95, 18.4], [-76.86, 18.36], [-76.77, 18.28], [-76.66, 18.24],
  [-76.53, 18.2], [-76.42, 18.17], [-76.3, 18.06], [-76.22, 17.98], [-76.18, 17.92],
  [-76.33, 17.87], [-76.5, 17.87], [-76.65, 17.92], [-76.76, 17.94], [-76.87, 17.93],
  [-76.96, 17.85], [-77.08, 17.88], [-77.16, 17.79], [-77.2, 17.72], [-77.35, 17.8],
  [-77.5, 17.85], [-77.68, 17.87], [-77.8, 17.92], [-77.88, 18.02], [-78.02, 18.11],
  [-78.13, 18.19], [-78.25, 18.22], [-78.36, 18.26],
];

/** The parish named last in an address ("Kingston 19, St. Andrew" gives St. Andrew), or "" */
export function parishFromAddress(address: string): JamaicaParish | "" {
  const lower = address.toLowerCase().replace(/\./g, "");
  let best: JamaicaParish | "" = "";
  let bestAt = -1;
  for (const p of JAMAICA_PARISHES) {
    const at = lower.lastIndexOf(p.toLowerCase().replace(/\./g, ""));
    if (at > bestAt) {
      best = p;
      bestAt = at;
    }
  }
  return best;
}

/** Where an order goes on the map: its GPS pin, else its parish's main town, else Kingston */
export function deliveryPoint(order: { deliveryLat?: number; deliveryLng?: number; parish?: string }): LatLng {
  if (Number.isFinite(order.deliveryLat) && Number.isFinite(order.deliveryLng)) {
    return { lat: order.deliveryLat!, lng: order.deliveryLng! };
  }
  const center = PARISH_CENTERS[order.parish as JamaicaParish];
  return center ? { lat: center.lat, lng: center.lng } : PARISH_CENTERS.Kingston;
}

/** Straight-line distance in km between two points */
export function distanceKm(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/**
 * Rough road distance and drive time from the depot. Jamaican roads wind, so the road is about
 * 1.35x the straight line, at about 45 km/h for a loaded fuel truck. An estimate, shown as one.
 */
export function roadEstimate(to: LatLng, from: LatLng = DEPOT_LOCATION): { km: number; minutes: number } {
  const km = Math.max(3, Math.round(distanceKm(from, to) * 1.35));
  return { km, minutes: Math.max(10, Math.round((km / 45) * 60 / 5) * 5) };
}

/** "1 hr 25 min" or "40 min" */
export function durationText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}


/** "Tue 20 Oct, 10:00 AM – 1:00 PM" from a requested day and window; empty when neither is set */
export function requestedWindowText(date?: string, window?: keyof typeof TIME_WINDOWS): string {
  const parts: string[] = [];
  if (date) {
    const d = new Date(`${date}T12:00:00`);
    parts.push(d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }));
  }
  if (window) parts.push(TIME_WINDOWS[window].hours);
  return parts.join(", ");
}
