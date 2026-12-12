import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "@/components/BrandLogo";
import { SkeletonScreen } from "@/components/motion/Skeleton";
import { FuelChip } from "@/components/ui/FuelTag";
import Colors, { Radius } from "@/constants/colors";
import { deliveryDates } from "@/constants/delivery";
import { TIME_WINDOWS, feeForParish, parishFromAddress } from "@/constants/jamaica";
import { Fonts, litres, money } from "@/constants/type";
import { FuelType, Invoice, Order, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const FUELS: FuelType[] = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"];

const STATUS_TEXT: Record<string, string> = {
  pending: "Waiting for confirmation",
  confirmed: "Confirmed",
  in_transit: "On the way",
  delivered: "Delivered",
};

function fuelName(fuel: FuelType): string {
  return fuel === "Diesel" ? "Diesel (ADO)" : fuel;
}

function shortDay(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function timeText(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function isOverdue(inv: Invoice): boolean {
  if (inv.status === "overdue") return true;
  return inv.status === "unpaid" && !!inv.dueDate && new Date(inv.dueDate).getTime() < Date.now();
}

/** The order the customer most needs to see: moving first, then confirmed, then waiting */
function pickLiveOrder(orders: Order[]): Order | undefined {
  return (
    orders.find((o) => o.status === "in_transit") ??
    orders.find((o) => o.status === "confirmed") ??
    orders.find((o) => o.status === "pending")
  );
}

/** "Mon 14 Dec, morning" or "Arriving about 11:40 AM" */
function whenLine(order: Order): string {
  if (order.status === "in_transit" && order.estimatedDelivery) return `Arriving about ${timeText(order.estimatedDelivery)}`;
  if (!order.requestedDate) return "";
  const hours = order.timeWindow ? `, ${TIME_WINDOWS[order.timeWindow].label.toLowerCase()}` : "";
  return `${shortDay(order.requestedDate)}${hours}`;
}

function Row({
  children,
  onPress,
  first,
  label,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  first?: boolean;
  label?: string;
}) {
  const body = <View style={[styles.row, !first && styles.rowLine]}>{children}</View>;
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => pressed && { backgroundColor: Colors.surface }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {body}
    </Pressable>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { getCustomerOrders, getCustomerInvoices, fuelPrices, isLoading } = useApp();

  if (isLoading) return <SkeletonScreen />;

  const orders = getCustomerOrders(user?.id || "");
  const invoices = getCustomerInvoices(user?.id || "");
  const live = pickLiveOrder(orders);
  const lastDelivered = orders.find((o) => o.status === "delivered");

  const toPay = invoices.filter((i) => i.status === "unpaid" || i.status === "overdue");
  const owed = toPay.reduce((s, i) => s + i.totalAmount, 0);
  const overdueCount = toPay.filter(isOverdue).length;

  const homeParish = parishFromAddress(user?.deliveryLocation?.address || user?.address || "");
  const nextDay = shortDay(deliveryDates(1)[0]);

  return (
    <View style={styles.container}>
      <View style={[styles.bar, { paddingTop: insets.top + 10 }]}>
        <BrandLogo variant="wordmark" width={96} />
        <Text style={styles.barCompany} numberOfLines={1}>
          {user?.company}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Pressable
          onPress={() => router.push("/order/new")}
          style={({ pressed }) => [styles.orderBtn, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
        >
          <Feather name="plus" size={22} color={Colors.onPrimary} />
          <Text style={styles.orderBtnText}>Order fuel</Text>
        </Pressable>
        <Text style={styles.orderNote}>
          Next delivery {nextDay}
          {homeParish ? ` · ${homeParish} JMD ${litres(feeForParish(homeParish))}` : ""}
        </Text>

        {lastDelivered ? (
          <Pressable
            onPress={() => router.push({ pathname: "/order/new", params: { reorder: lastDelivered.id } })}
            style={({ pressed }) => [styles.reorderBtn, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <Feather name="rotate-cw" size={16} color={Colors.primary} />
            <Text style={styles.reorderText}>
              Reorder {litres(lastDelivered.quantity)} L {fuelName(lastDelivered.fuelType)}
            </Text>
          </Pressable>
        ) : null}

        {live ? (
          <>
            <Text style={styles.sectionTitle}>Current order</Text>
            <View style={styles.group}>
              <Row first onPress={() => router.push(`/order/${live.id}`)} label={`Open order ${live.orderNumber}`}>
                <FuelChip fuel={live.fuelType} size={36} />
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle}>
                    {litres(live.quantity)} L {fuelName(live.fuelType)}
                  </Text>
                  <Text style={[styles.rowSub, live.status === "in_transit" && { color: Colors.primary }]}>
                    {STATUS_TEXT[live.status]}
                    {whenLine(live) ? ` · ${whenLine(live)}` : ""}
                  </Text>
                </View>
                <Feather name="chevron-right" size={20} color={Colors.textMuted} />
              </Row>
              {live.driverName ? (
                <Row>
                  <Feather name="truck" size={20} color={Colors.textMuted} style={styles.rowIcon} />
                  <View style={styles.rowBody}>
                    <Text style={styles.rowTitle}>{live.driverName}</Text>
                    <Text style={styles.rowSub}>Driver</Text>
                  </View>
                  {live.driverPhone ? (
                    <Pressable
                      onPress={() => Linking.openURL(`tel:${live.driverPhone!.replace(/[^0-9+]/g, "")}`)}
                      style={({ pressed }) => [styles.callBtn, pressed && { opacity: 0.7 }]}
                      accessibilityRole="button"
                      accessibilityLabel={`Call ${live.driverName}`}
                    >
                      <Feather name="phone" size={16} color={Colors.primary} />
                      <Text style={styles.callText}>Call</Text>
                    </Pressable>
                  ) : null}
                </Row>
              ) : null}
            </View>
          </>
        ) : null}

        <Text style={styles.sectionTitle}>Bills</Text>
        <View style={styles.group}>
          <Row first onPress={() => router.push("/(tabs)/invoices")} label="Open bills">
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>
                {toPay.length === 0 ? "All paid" : `${toPay.length} to pay`}
              </Text>
              {overdueCount > 0 ? (
                <Text style={[styles.rowSub, { color: Colors.error }]}>{overdueCount} overdue</Text>
              ) : null}
            </View>
            {toPay.length > 0 ? <Text style={styles.amount}>JMD {money(owed)}</Text> : null}
            <Feather name="chevron-right" size={20} color={Colors.textMuted} />
          </Row>
        </View>

        <Text style={styles.sectionTitle}>Prices today</Text>
        <View style={styles.group}>
          {FUELS.map((fuel, i) => (
            <Row key={fuel} first={i === 0}>
              <FuelChip fuel={fuel} size={30} />
              <Text style={[styles.rowTitle, styles.rowBody]}>{fuelName(fuel)}</Text>
              {fuelPrices[fuel] > 0 ? (
                <Text style={styles.amount}>{fuelPrices[fuel].toFixed(2)}</Text>
              ) : (
                <Text style={styles.rowSub}>Call for price</Text>
              )}
            </Row>
          ))}
        </View>
        <Text style={styles.footnote}>JMD per litre, before delivery and GCT</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: Colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  barCompany: { flexShrink: 1, fontSize: 15, fontFamily: Fonts.medium, color: Colors.textMuted },
  content: { padding: 16, paddingBottom: 120 },

  orderBtn: {
    height: 56,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  orderBtnText: { fontSize: 18, fontFamily: Fonts.semibold, color: Colors.onPrimary },
  orderNote: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted, textAlign: "center", marginTop: 8 },
  reorderBtn: {
    height: 48,
    marginTop: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  reorderText: { fontSize: 16, fontFamily: Fonts.medium, color: Colors.primary },

  sectionTitle: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.textMuted, marginTop: 28, marginBottom: 8, marginLeft: 4 },
  group: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  rowIcon: { width: 36, textAlign: "center" },
  rowBody: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  rowSub: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted, marginTop: 2 },
  amount: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text, fontVariant: ["tabular-nums"] },
  callBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: Colors.primaryTint,
  },
  callText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.primary },
  footnote: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.textMuted, marginTop: 8, marginLeft: 4 },
});
