import { router } from "expo-router";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Colors, { FuelColors, Radius, Shadow } from "@/constants/colors";
import { TANK_CAPACITY_LITRES } from "@/constants/delivery";
import { Fonts, litres } from "@/constants/type";
import type { InventoryItem } from "@/context/AppContext";

function useFill(level: number) {
  const reduce = useReducedMotion();
  const v = useSharedValue(reduce ? level : 0);
  useEffect(() => {
    v.value = reduce ? level : withTiming(level, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [level, reduce, v]);
  return v;
}

/**
 * One storage tank lying on its side, as they sit at a depot. Solid fill is free to sell,
 * the paler band on top of it is reserved for confirmed orders, and the red tick is the reorder level.
 */
export function DepotTank({ item }: { item: InventoryItem }) {
  const cap = TANK_CAPACITY_LITRES[item.fuelType] ?? 10000;
  const c = FuelColors[item.fuelType];
  const stock = Math.min(cap, Math.max(0, item.stockLitres));
  const reserved = Math.min(stock, Math.max(0, item.reservedLitres));
  const free = stock - reserved;
  const low = item.stockLitres <= item.lowStockThreshold;

  const freeW = useFill(free / cap);
  const resW = useFill(reserved / cap);
  const freeStyle = useAnimatedStyle(() => ({ width: `${freeW.value * 100}%` }));
  const resStyle = useAnimatedStyle(() => ({ width: `${resW.value * 100}%` }));

  return (
    <View
      accessible
      accessibilityLabel={`${item.fuelType} tank: ${litres(stock)} of ${litres(cap)} litres, ${litres(reserved)} reserved${low ? ", below reorder level" : ""}`}
    >
      <View style={styles.hTankRow}>
        <View style={[styles.hCap, { backgroundColor: c.solid }]} />
        <View style={[styles.hTank, { borderColor: low ? Colors.error : c.solid, backgroundColor: c.tint }]}>
          <View style={styles.hFillRow}>
            <Animated.View style={[styles.hFill, { backgroundColor: c.solid }, freeStyle]} />
            <Animated.View style={[styles.hFill, styles.hReserved, { backgroundColor: c.solid }, resStyle]} />
          </View>
          <View style={[styles.lowMark, { left: `${(item.lowStockThreshold / cap) * 100}%` }]} />
          {[0.25, 0.5, 0.75].map((f) => (
            <View key={f} style={[styles.rib, { left: `${f * 100}%` }]} />
          ))}
        </View>
        <View style={[styles.hCap, { backgroundColor: c.solid }]} />
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: c.solid }]} />
          <Text style={styles.legendText}>{litres(free)} free</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: c.solid, opacity: 0.4 }]} />
          <Text style={styles.legendText}>{litres(reserved)} reserved</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: Colors.error, width: 3 }]} />
          <Text style={styles.legendText}>reorder {litres(item.lowStockThreshold)}</Text>
        </View>
      </View>
      <Text style={styles.capText}>
        {Math.round((stock / cap) * 100)}% of a {litres(cap)} L tank
      </Text>
    </View>
  );
}

function MiniTank({ item }: { item: InventoryItem }) {
  const cap = TANK_CAPACITY_LITRES[item.fuelType] ?? 10000;
  const c = FuelColors[item.fuelType];
  const level = Math.min(1, Math.max(0, item.stockLitres / cap));
  const low = item.stockLitres <= item.lowStockThreshold;
  const empty = item.stockLitres <= 0;
  const h = useFill(level);
  const fillStyle = useAnimatedStyle(() => ({ height: `${h.value * 100}%` }));

  return (
    <View style={styles.mini}>
      <View style={[styles.miniCap, { backgroundColor: c.solid }]} />
      <View style={[styles.miniTank, { borderColor: low ? Colors.error : c.solid, backgroundColor: c.tint }]}>
        <Animated.View style={[styles.miniFill, { backgroundColor: c.solid }, fillStyle]} />
        <View style={[styles.miniLow, { bottom: `${(item.lowStockThreshold / cap) * 100}%` }]} />
      </View>
      <Text style={[styles.miniName, { color: c.solid }]}>{c.short}</Text>
      <Text style={[styles.miniPct, low && { color: Colors.error }]}>
        {empty ? "Empty" : `${Math.round(level * 100)}%`}
      </Text>
    </View>
  );
}

/** Every tank in the depot side by side: the stock picture at a glance. Taps through to Stock. */
export function DepotTankRow({ inventory, href }: { inventory: InventoryItem[]; href: string }) {
  const order = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"];
  const items = [...inventory].sort((a, b) => order.indexOf(a.fuelType) - order.indexOf(b.fuelType));
  const low = items.filter((i) => i.stockLitres <= i.lowStockThreshold);
  return (
    <Pressable
      onPress={() => router.push(href as never)}
      style={({ pressed }) => [styles.row, Shadow.card, pressed && { opacity: 0.9 }]}
      accessibilityRole="button"
      accessibilityLabel={`Depot stock. ${low.length ? `${low.length} below reorder level.` : "All above reorder level."} Open stock.`}
    >
      <View style={styles.rowHead}>
        <Text style={styles.rowTitle}>Depot tanks</Text>
        <Text style={[styles.rowNote, low.length > 0 && { color: Colors.error }]}>
          {low.length ? `${low.length} need restocking` : "All above reorder level"}
        </Text>
      </View>
      <View style={styles.tanks}>
        {items.map((i) => (
          <MiniTank key={i.fuelType} item={i} />
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hTankRow: { flexDirection: "row", alignItems: "center" },
  hCap: { width: 6, height: 26, borderRadius: 3 },
  hTank: { flex: 1, height: 46, borderRadius: 23, borderWidth: 3, overflow: "hidden", marginHorizontal: 2 },
  hFillRow: { flexDirection: "row", height: "100%" },
  hFill: { height: "100%" },
  hReserved: { opacity: 0.4 },
  lowMark: { position: "absolute", top: 0, bottom: 0, width: 3, marginLeft: -1.5, backgroundColor: Colors.error },
  rib: { position: "absolute", top: 6, bottom: 6, width: 1, backgroundColor: "rgba(255,255,255,0.35)" },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legendText: { fontSize: 13, fontFamily: Fonts.medium, color: Colors.text },
  capText: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.textMuted, marginTop: 6 },

  row: { backgroundColor: Colors.card, borderRadius: Radius.lg, padding: 16, gap: 14 },
  rowHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 },
  rowTitle: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  rowNote: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.textMuted },
  tanks: { flexDirection: "row", justifyContent: "space-between" },
  mini: { alignItems: "center", width: "19%" },
  miniCap: { width: 16, height: 5, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  miniTank: {
    width: 44,
    height: 78,
    borderRadius: 12,
    borderWidth: 2.5,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  miniFill: { width: "100%" },
  miniLow: { position: "absolute", left: 0, right: 0, height: 2, backgroundColor: Colors.error },
  miniName: { fontSize: 13, fontFamily: Fonts.bold, marginTop: 6 },
  miniPct: { fontSize: 12, fontFamily: Fonts.medium, color: Colors.textMuted },
});
