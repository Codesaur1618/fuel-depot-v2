import type { TextStyle } from "react-native";

/**
 * Archivo throughout. Normal width for reading; the wide bold italic
 * echoes the logo and is used only for big numbers (times, litres, money).
 */
export const Fonts = {
  regular: "Archivo_400Regular",
  medium: "Archivo_500Medium",
  semibold: "Archivo_600SemiBold",
  bold: "Archivo_700Bold",
  display: "ArchivoExpanded_800ExtraBoldItalic",
} as const;

/** Font files, loaded once in app/_layout.tsx */
export const FONT_FILES = {
  [Fonts.regular]: require("@/assets/fonts/Archivo_400Regular.ttf"),
  [Fonts.medium]: require("@/assets/fonts/Archivo_500Medium.ttf"),
  [Fonts.semibold]: require("@/assets/fonts/Archivo_600SemiBold.ttf"),
  [Fonts.bold]: require("@/assets/fonts/Archivo_700Bold.ttf"),
  [Fonts.display]: require("@/assets/fonts/ArchivoExpanded_800ExtraBoldItalic.ttf"),
};

/** Big number style: pass a size, e.g. display(52) */
export function display(size: number): TextStyle {
  return {
    fontFamily: Fonts.display,
    fontSize: size,
    lineHeight: Math.round(size * 1.08),
    letterSpacing: -0.02 * size,
  };
}

/** JMD money with two decimals, e.g. money(522975) -> "522,975.00" */
export function money(amount: number): string {
  return amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Whole litres with thousands separators */
export function litres(amount: number): string {
  return Math.round(amount).toLocaleString("en-US");
}
