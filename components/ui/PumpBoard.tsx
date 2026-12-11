import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Colors, { FuelColors, Radius } from "@/constants/colors";
import { display, Fonts, money } from "@/constants/type";
import type { FuelType } from "@/context/AppContext";

const ORDER: FuelType[] = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"];

/**
 * Today's prices, set out like the price sign at a service station forecourt:
 * a dark board, one row per grade with its colour block, price per litre on the right.
 */
export function PumpBoard({ prices, compact }: { prices: Record<FuelType, number>; compact?: boolean }) {
  return (
    <View style={styles.board} accessible accessibilityLabel={`Today's prices. ${ORDER.map((f) => `${f}: ${prices[f] > 0 ? `${money(prices[f])} dollars a litre` : "call for price"}`).join(". ")}`}>
      <View style={styles.head}>
        <Text style={styles.headText}>TODAY AT THE DEPOT</Text>
        <Text style={styles.headText}>JMD / LITRE</Text>
      </View>
      {ORDER.map((f) => {
        const c = FuelColors[f];
        const p = prices[f];
        return (
          <View key={f} style={[styles.row, compact && { paddingVertical: 6 }]}>
            <View style={[styles.block, { backgroundColor: c.solid }]}>
              <Text style={styles.blockText}>{c.short}</Text>
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {f === "Diesel" ? "Diesel (ADO)" : f}
            </Text>
            {p > 0 ? (
              <Text style={[display(compact ? 20 : 22), styles.price]}>{p.toFixed(2)}</Text>
            ) : (
              <Text style={styles.call}>Call</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  board: { backgroundColor: Colors.ink, borderRadius: Radius.lg, paddingHorizontal: 14, paddingVertical: 12 },
  head: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 8,
    marginBottom: 2,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.14)",
  },
  headText: { fontSize: 11, fontFamily: Fonts.bold, letterSpacing: 1, color: "rgba(255,255,255,0.6)" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
  block: { width: 38, height: 26, borderRadius: 6, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" },
  blockText: { fontSize: 12, fontFamily: Fonts.bold, color: Colors.white },
  name: { flex: 1, fontSize: 15, fontFamily: Fonts.medium, color: "rgba(255,255,255,0.88)" },
  price: { color: "#FFD54A", fontVariant: ["tabular-nums"] },
  call: { fontSize: 14, fontFamily: Fonts.semibold, color: "rgba(255,255,255,0.6)" },
});
