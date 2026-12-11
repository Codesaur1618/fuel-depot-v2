import { Feather } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { requestedWindowText } from "@/constants/jamaica";
import { Fonts, litres, money } from "@/constants/type";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Order } from "@/context/AppContext";

type Props = {
  order: Order;
  onPress?: () => void;
  /** Icon colour for the fuel line (role accent) */
  accent?: string;
  children?: React.ReactNode;
};

/** One order in a staff or driver list */
export function OrderCard({ order, onPress, accent = Colors.primary, children }: Props) {
  const when = requestedWindowText(order.requestedDate, order.timeWindow);
  const where = order.parish ? order.parish + ": " + order.deliveryAddress : order.deliveryAddress;
  const content = (
    <>
      <View style={styles.top}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.orderNum}>{order.orderNumber}</Text>
          <Text style={styles.customer} numberOfLines={1}>
            {order.customerCompany || order.customerName}
          </Text>
        </View>
        <StatusBadge status={order.status} />
      </View>
      <View style={styles.meta}>
        <Feather name="droplet" size={15} color={accent} />
        <Text style={styles.metaStrong}>
          {order.fuelType}, {litres(order.quantity)} L
        </Text>
      </View>
      <View style={styles.meta}>
        <Feather name="map-pin" size={15} color={Colors.textMuted} />
        <Text style={styles.metaText} numberOfLines={2}>
          {where}
        </Text>
      </View>
      {when ? (
        <View style={styles.meta}>
          <Feather name="calendar" size={15} color={Colors.textMuted} />
          <Text style={styles.metaText}>{when}</Text>
        </View>
      ) : null}
      <Text style={styles.amount}>JMD {money(order.totalAmount)}</Text>
      {children}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
        onPress={onPress}
        accessibilityRole="button"
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.card}>{content}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
    gap: 8,
  },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
  orderNum: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  customer: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.textMuted, marginTop: 2 },
  meta: { flexDirection: "row", alignItems: "center", gap: 8 },
  metaStrong: { flex: 1, fontSize: 15, color: Colors.text, fontFamily: Fonts.semibold },
  metaText: { flex: 1, fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  amount: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text, marginTop: 2 },
});
