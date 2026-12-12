/**
 * The Fuel Depot palette.
 * Taken from the logo, which uses Jamaica's black, green and gold, on a light ground
 * so the black "FUEL" wordmark reads and screens hold up in bright sun.
 *
 * Rules: green = every action. Gold FILL = a delivery that is moving now (never gold text).
 * `accent` is the readable amber for attention text and icons on white.
 */
const INK = "#121212";
const GREEN = "#3F7A24";
const GREEN_DARK = "#2E5C19";
const GREEN_TINT = "#E3EED8";
const GOLD = "#FDB913";
const AMBER = "#8F5E00";
const GROUND = "#F1F3EC";
const CARD = "#FFFFFF";
const LINE = "#CDD3C4";
const MUTED = "#4D5447";
const ALERT = "#A8281E";
const ALERT_TINT = "#F8E1DE";

const Colors = {
  primary: GREEN,
  primaryDark: GREEN_DARK,
  primaryTint: GREEN_TINT,
  /** Text and icons on a green fill */
  onPrimary: "#FFFFFF",
  /** Readable amber for attention text and icons */
  accent: AMBER,
  /** Gold fill: only for a delivery that is moving */
  gold: GOLD,
  ink: INK,
  background: GROUND,
  /** Raised panels inside cards, sheets */
  surface: "#F7F8F4",
  card: CARD,
  border: LINE,
  divider: "#E2E6DB",
  /** Pale grey behind settled items (paid bills) */
  neutralTint: "#EEF0EA",
  /** Ring of an unselected radio */
  control: "#9AA192",
  text: INK,
  textSecondary: MUTED,
  textMuted: MUTED,
  success: GREEN,
  warning: AMBER,
  error: ALERT,
  errorTint: ALERT_TINT,
  info: "#1F5FA6",
  white: "#FFFFFF",
  black: "#000000",
  tabIconDefault: MUTED,
  tabIconSelected: GREEN,
  tint: GREEN,
  /** Role accents, all readable as text on white */
  operator: "#1F5FA6",
  driver: "#A64B00",
  admin: AMBER,
  customer: GREEN,
  /** Kept for older call sites; the light ground no longer needs a band behind the logo */
  logoBand: CARD,
};

export default Colors;

/**
 * One colour per fuel grade, used for the grade's dot, tank fill and price tile.
 * Each one reads as text on white. Diesel grades are dark; petrol runs green, gold, then plum.
 * 93 is plum, not red, so it never looks like an error or a low-stock warning (both use `error`).
 */
export const FuelColors = {
  Diesel: { solid: "#2F3A2A", tint: "#E4E8E0", short: "ADO" },
  ULSD: { solid: "#1F5FA6", tint: "#DFE9F5", short: "ULSD" },
  "Petrol 87": { solid: "#3F7A24", tint: "#E3EED8", short: "87" },
  "Petrol 90": { solid: "#9A6A00", tint: "#FBEFD0", short: "90" },
  "Petrol 93": { solid: "#7A2E6E", tint: "#F3E3EF", short: "93" },
} as const;

/** Spacing, corner and shadow scale, so screens line up with each other */
export const Space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const Radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;
export const Shadow = {
  card: {
    shadowColor: "#1B2A12",
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  lifted: {
    shadowColor: "#1B2A12",
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const;

export type DayPart = "morning" | "afternoon" | "evening";

/**
 * Header washes by time of day: morning sun, afternoon green, evening dusk.
 * All stay light so the black wordmark and ink text read in every one.
 */
export const DayWash: Record<DayPart, readonly [string, string]> = {
  morning: ["#FFE39A", GROUND],
  afternoon: ["#CDE3B8", GROUND],
  evening: ["#F3CFAE", GROUND],
};

/** Morning until noon, afternoon until 5 pm, then evening, in Jamaica time */
export function dayPart(now = new Date()): DayPart {
  const h = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Jamaica", hour: "numeric", hour12: false }).format(now),
  ) % 24;
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}
