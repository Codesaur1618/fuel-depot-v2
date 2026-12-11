import Colors, { FuelColors } from "@/constants/colors";
import type { FuelType } from "@/context/AppContext";

/** Stacking and legend order for fuel types, bottom of the stack first */
export const FUEL_ORDER: FuelType[] = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"];

/** One colour per fuel type: the same grade colours the rest of the app uses (FuelColors) */
export const FUEL_COLORS: Record<FuelType, string> = {
  Diesel: FuelColors.Diesel.solid,
  ULSD: FuelColors.ULSD.solid,
  "Petrol 87": FuelColors["Petrol 87"].solid,
  "Petrol 90": FuelColors["Petrol 90"].solid,
  "Petrol 93": FuelColors["Petrol 93"].solid,
};

/** Chart chrome: hairline grid, baseline, and the single-series bar colour */
export const CHART = {
  grid: Colors.divider,
  baseline: Colors.border,
  track: Colors.neutralTint,
  single: Colors.primary,
  average: Colors.primary,
} as const;

/** 412,300 -> "412K", 1,250,000 -> "1.25M" */
export function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2).replace(/\.?0+$/, "")}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return `${Math.round(n)}`;
}
