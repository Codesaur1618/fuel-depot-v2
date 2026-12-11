import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { FuelChip } from "@/components/ui/FuelTag";
import { StatusBadge } from "@/components/ui/StatusBadge";
import Colors, { Radius, Shadow } from "@/constants/colors";
import { TIME_WINDOWS } from "@/constants/jamaica";
import { Fonts, litres, money } from "@/constants/type";
import type { Order } from "@/context/AppContext";

/** "Fri 11 Dec, AM" for an order's requested day and window */
export function slotText(order: Order): string {
  if (!order.requestedDate) return "No day set";
  const day = new Date(`${order.requestedDate}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return order.timeWindow ? `${day}, ${TIME_WINDOWS[order.timeWindow].label.toLowerCase()}` : day;
}

/** How long ago an order came in: "12 min", "3 hr", "2 days" */
export function waitingText(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs} hr`;
  return `${Math.round(hrs / 24)} days`;
}

/** One order in a staff queue: grade, litres, where, when, who; optional action on the right */
export function QueueRow({
  order,
  action,
  onAction,
}: {
  order: Order;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={[styles.card, Shadow.card]}>
      <Pressable
        onPress={() => router.push(`/order/${order.id}`)}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel={`${order.orderNumber}, ${order.customerCompany || order.customerName}`}
      >
        <FuelChip fuel={order.fuelType} size={42} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={styles.top}>
            <Text style={styles.name} numberOfLines={2}>
              {order.customerCompany || order.customerName}
            </Text>
            <StatusBadge status={order.status} />
          </View>
          <Text style={styles.what}>
            {litres(order.quantity)} L · {order.parish || order.deliveryAddress.split(",")[0]} · {slotText(order)}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {order.orderNumber} · JMD {money(order.totalAmount)}
            {order.driverName ? ` · ${order.driverName.split(" ")[0]}` : order.status === "pending" ? ` · waiting ${waitingText(order.createdAt)}` : ""}
          </Text>
        </View>
      </Pressable>
      {action && onAction ? (
        <Pressable
          onPress={onAction}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel={`${action} ${order.orderNumber}`}
        >
          <Text style={styles.actionText}>{action}</Text>
          <Feather name="arrow-right" size={18} color={Colors.white} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.card, borderRadius: Radius.lg, marginBottom: 10, overflow: "hidden" },
  main: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  top: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  name: { flex: 1, fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  what: { fontSize: 14, fontFamily: Fonts.medium, color: Colors.text },
  meta: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.textMuted },
  action: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 48,
    backgroundColor: Colors.operator,
  },
  actionText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.white },
});
