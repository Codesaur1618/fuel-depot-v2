import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { OrderStatus } from "@/context/AppContext";

/** Every status differs in lightness as well as hue, and always carries its word */
const STATUS_CONFIG: Record<OrderStatus, { label: string; bg: string; text: string }> = {
  pending: { label: "Pending", bg: "#E6E8E1", text: Colors.ink },
  confirmed: { label: "Confirmed", bg: Colors.primaryTint, text: Colors.primaryDark },
  in_transit: { label: "On the way", bg: Colors.gold, text: Colors.ink },
  delivered: { label: "Delivered", bg: Colors.primary, text: Colors.white },
  cancelled: { label: "Cancelled", bg: Colors.errorTint, text: Colors.error },
};

export function statusLabel(status: OrderStatus): string {
  return STATUS_CONFIG[status].label;
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  const config = STATUS_CONFIG[status];
  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      <Text style={[styles.label, { color: config.text }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, alignSelf: "flex-start" },
  label: { fontSize: 13, fontFamily: Fonts.semibold },
});
