import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { FuelColors } from "@/constants/colors";
import { Fonts } from "@/constants/type";
import type { FuelType } from "@/constants/delivery";

/** A small square in the grade's colour with its short name: "ADO", "87", "ULSD" */
export function FuelChip({ fuel, size = 36 }: { fuel: FuelType; size?: number }) {
  const c = FuelColors[fuel];
  const short = c.short;
  return (
    <View
      style={[styles.chip, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: c.solid }]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Text style={[styles.chipText, { fontSize: short.length > 2 ? size * 0.3 : size * 0.38 }]}>{short}</Text>
    </View>
  );
}

/** Inline grade name with a coloured dot, for lists */
export function FuelTag({ fuel }: { fuel: FuelType }) {
  const c = FuelColors[fuel];
  return (
    <View style={[styles.tag, { backgroundColor: c.tint }]}>
      <View style={[styles.dot, { backgroundColor: c.solid }]} />
      <Text style={[styles.tagText, { color: c.solid }]}>{fuel === "Diesel" ? "Diesel (ADO)" : fuel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { alignItems: "center", justifyContent: "center" },
  chipText: { fontFamily: Fonts.bold, color: "#FFFFFF", letterSpacing: 0.2 },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tagText: { fontSize: 13, fontFamily: Fonts.semibold },
});
