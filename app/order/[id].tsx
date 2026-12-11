import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import React from "react";
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PulseDot, Shine } from "@/components/motion/LiveMotion";
import { RouteMap } from "@/components/route/RouteMap";
import { FuelChip } from "@/components/ui/FuelTag";
import { ProgressCells } from "@/components/ui/ProgressCells";
import { StatusBadge } from "@/components/ui/StatusBadge";
import Colors from "@/constants/colors";
import { COMPANY_PHONE, deliveryPoint, durationText, requestedWindowText, roadEstimate } from "@/constants/jamaica";
import { display, Fonts, litres, money } from "@/constants/type";
import { OrderStatus, orderAssignedTo, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const STEP_LABELS = ["Placed", "Confirmed", "On the way", "Delivered"];

const STATUS_ORDER: Record<OrderStatus, number> = {
  pending: 0,
  confirmed: 1,
  in_transit: 2,
  delivered: 3,
  cancelled: -1,
};

function timeText(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();
}

function dateTimeText(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}, ${timeText(iso)}`;
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function OrderDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { allOrders, allInvoices, updateOrderStatus } = useApp();
  const { user } = useAuth();

  const order = allOrders.find((o) => o.id === id);
  const invoice = allInvoices.find((i) => i.orderId === id);

  if (!user) return <Redirect href="/login" />;

  if (!order) {
    return (
      <View style={styles.notFound}>
        <Feather name="alert-circle" size={32} color={Colors.textMuted} />
        <Text style={styles.notFoundText}>This order could not be found.</Text>
      </View>
    );
  }

  const staff = user.role === "admin" || user.role === "operator";
  const isOwner = user.role === "customer" && order.customerId === user.id;
  const isDriver = user.role === "delivery" && orderAssignedTo(order, user);
  if (!staff && !isOwner && !isDriver) return <Redirect href="/" />;

  const step = STATUS_ORDER[order.status];
  const moving = order.status === "in_transit";
  const when = requestedWindowText(order.requestedDate, order.timeWindow);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const canCancel = (staff || isOwner) && (order.status === "pending" || order.status === "confirmed");

  let heading = "";
  let big = "";
  let sub = "";
  switch (order.status) {
    case "pending":
      heading = "Waiting for us to confirm";
      sub = "We will confirm the order and assign a driver.";
      break;
    case "confirmed":
      heading = "Confirmed";
      big = when;
      sub = order.driverName ? `Driver: ${order.driverName}` : "A driver will be assigned shortly.";
      break;
    case "in_transit":
      heading = order.estimatedDelivery ? "Arriving about" : when ? "Coming in your window" : "On the way to you";
      big = order.estimatedDelivery ? timeText(order.estimatedDelivery) : when;
      sub = order.estimatedDelivery && when ? `Requested window: ${when}` : "";
      break;
    case "delivered":
      heading = "Delivered";
      big = order.deliveredAt ? dateTimeText(order.deliveredAt) : "";
      sub = order.litresDelivered != null ? `${litres(order.litresDelivered)} litres dropped` : "";
      break;
    case "cancelled":
      heading = "Cancelled";
      sub = "This order was cancelled. Nothing will be delivered or billed.";
      break;
  }

  const call = (phone: string) => Linking.openURL(`tel:${phone.replace(/[^0-9+]/g, "")}`);
  const text = (phone: string) => Linking.openURL(`sms:${phone.replace(/[^0-9+]/g, "")}`);

  const handleCancel = () => {
    const cancel = () => {
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      updateOrderStatus(order.id, "cancelled");
      router.back();
    };
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && !window.confirm("Cancel this order?")) return;
      cancel();
      return;
    }
    Alert.alert("Cancel order", "Are you sure you want to cancel this order?", [
      { text: "Keep order", style: "cancel" },
      { text: "Cancel order", style: "destructive", onPress: cancel },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 40 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.hero, moving ? styles.heroMoving : styles.heroQuiet]}>
        {moving ? <Shine /> : null}
        <View style={styles.heroTop}>
          {moving ? (
            <View style={styles.tag}>
              <PulseDot />
              <Text style={styles.tagText}>On the way</Text>
            </View>
          ) : (
            <StatusBadge status={order.status} />
          )}
          <Text style={styles.orderNum}>{order.orderNumber}</Text>
        </View>
        <View>
          <Text style={styles.heading}>{heading}</Text>
          {big ? <Text style={[display(moving && order.estimatedDelivery ? 52 : 26), styles.big]}>{big}</Text> : null}
          {sub ? <Text style={styles.sub}>{sub}</Text> : null}
        </View>
        {order.status !== "cancelled" ? (
          <ProgressCells
            labels={STEP_LABELS}
            current={step}
            onGold={moving}
            quiet={!moving}
            notes={[
              timeText(order.createdAt),
              undefined,
              undefined,
              order.deliveredAt ? timeText(order.deliveredAt) : undefined,
            ]}
          />
        ) : null}
      </View>

      {order.status !== "cancelled" ? (
        <View style={styles.card}>
          <View style={styles.fuelHead}>
            <FuelChip fuel={order.fuelType} size={44} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.driverName}>
                {litres(order.litresDelivered ?? order.quantity)} litres of {order.fuelType === "Diesel" ? "diesel (ADO)" : order.fuelType}
              </Text>
              <Text style={styles.small} numberOfLines={2}>{order.deliveryAddress}</Text>
            </View>
          </View>
          <RouteMap
            to={deliveryPoint(order)}
            toLabel={order.customerCompany || order.deliveryAddress.split(",")[0]}
            moving={moving}
            caption={
              order.status === "delivered"
                ? `Delivered about ${roadEstimate(deliveryPoint(order)).km} km from the depot`
                : `About ${roadEstimate(deliveryPoint(order)).km} km by road, roughly ${durationText(roadEstimate(deliveryPoint(order)).minutes)} from the depot. Not live GPS.`
            }
          />
        </View>
      ) : null}

      {order.driverName ? (
        <View style={styles.card}>
          <View style={styles.driver}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(order.driverName)}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.driverName}>{order.driverName}</Text>
              <Text style={styles.small}>{order.driverPhone || "Your driver"}</Text>
            </View>
          </View>
          {order.driverPhone && order.status !== "delivered" && order.status !== "cancelled" ? (
            <View style={styles.contactRow}>
              <Pressable
                onPress={() => call(order.driverPhone!)}
                style={({ pressed }) => [styles.contactBtn, styles.contactCall, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel={`Call ${order.driverName}`}
              >
                <Feather name="phone" size={18} color={Colors.white} />
                <Text style={[styles.contactText, { color: Colors.white }]}>Call</Text>
              </Pressable>
              <Pressable
                onPress={() => text(order.driverPhone!)}
                style={({ pressed }) => [styles.contactBtn, styles.contactMsg, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel={`Message ${order.driverName}`}
              >
                <Feather name="message-square" size={18} color={Colors.text} />
                <Text style={styles.contactText}>Message</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={[styles.card, { paddingVertical: 4, gap: 0 }]}>
        {staff || isDriver ? <Row label="Customer" value={order.customerCompany || order.customerName} /> : null}
        {order.secondaryContactPhone ? <Row label="Secondary contact" value={order.secondaryContactPhone} /> : null}
        <Row label="Fuel" value={`${order.fuelType}, ${litres(order.quantity)} litres`} />
        <Row label="Price" value={`JMD ${order.ratePerLitre.toFixed(2)} per litre`} />
        <Row label="Delivery fee" value={`JMD ${money(order.deliveryFee)}`} />
        <Row
          label="Deliver to"
          value={
            order.parish && !order.deliveryAddress.toLowerCase().includes(order.parish.toLowerCase())
              ? `${order.deliveryAddress}, ${order.parish}`
              : order.deliveryAddress
          }
        />
        {when ? <Row label="Requested" value={when} /> : null}
        {order.estimatedDelivery ? <Row label="Expected" value={dateTimeText(order.estimatedDelivery)} /> : null}
        <Row label="Placed" value={dateTimeText(order.createdAt)} />
        {order.notes ? <Row label="Notes" value={order.notes} /> : null}
        {order.podNote ? <Row label="Driver's note" value={order.podNote} /> : null}
        <View style={[styles.row, { borderBottomWidth: 0 }]}>
          <Text style={styles.rowLabel}>Total before GCT</Text>
          <Text style={[styles.rowValue, { fontFamily: Fonts.bold }]}>JMD {money(order.totalAmount)}</Text>
        </View>
      </View>

      {invoice ? (
        <Pressable
          style={({ pressed }) => [styles.invoice, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`/invoice/${invoice.id}`)}
          accessibilityRole="button"
        >
          <Feather name="file-text" size={20} color={Colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.invoiceTitle}>Invoice {invoice.invoiceNumber}</Text>
            <Text
              style={[
                styles.small,
                {
                  color:
                    invoice.status === "paid"
                      ? Colors.primaryDark
                      : invoice.status === "unpaid"
                        ? Colors.accent
                        : Colors.textMuted,
                },
              ]}
            >
              {invoice.status === "paid"
                ? "Paid"
                : invoice.status === "unpaid"
                  ? "To pay"
                  : invoice.status === "draft"
                    ? "Sent once the order is confirmed"
                    : "Voided"}
            </Text>
          </View>
          <Feather name="chevron-right" size={20} color={Colors.text} />
        </Pressable>
      ) : null}

      {canCancel ? (
        <Pressable
          style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.8 }]}
          onPress={handleCancel}
          accessibilityRole="button"
        >
          <Feather name="x-circle" size={18} color={Colors.error} />
          <Text style={styles.cancelText}>Cancel order</Text>
        </Pressable>
      ) : null}

      {isOwner ? (
        <Text style={styles.help}>
          Problem with this order?{" "}
          <Text style={styles.helpLink} onPress={() => call(COMPANY_PHONE)} accessibilityRole="link">
            Call The Fuel Depot
          </Text>
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, paddingTop: 12, gap: 14 },
  notFound: { flex: 1, backgroundColor: Colors.background, alignItems: "center", justifyContent: "center", gap: 12 },
  notFoundText: { color: Colors.textMuted, fontFamily: Fonts.regular, fontSize: 16 },
  small: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted },

  hero: { borderRadius: 24, padding: 20, gap: 18 },
  heroMoving: { backgroundColor: Colors.gold, overflow: "hidden" },
  heroQuiet: { backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  tag: { flexDirection: "row", alignItems: "center", gap: 8 },
  tagText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.ink },
  orderNum: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text },
  heading: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.text },
  big: { color: Colors.ink, marginTop: 6 },
  sub: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.text, marginTop: 8 },

  card: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 14,
  },
  driver: { flexDirection: "row", alignItems: "center", gap: 12 },
  fuelHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.gold },
  driverName: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 2 },
  contactRow: { flexDirection: "row", gap: 8 },
  contactBtn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  contactCall: { backgroundColor: Colors.primary },
  contactMsg: { backgroundColor: Colors.card, borderWidth: 1.5, borderColor: Colors.ink },
  contactText: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  rowLabel: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.textMuted },
  rowValue: { flex: 1, fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text, textAlign: "right" },

  invoice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
  },
  invoiceTitle: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 2 },
  cancelBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.error,
    backgroundColor: Colors.card,
  },
  cancelText: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.error },
  help: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.textMuted, paddingHorizontal: 4 },
  helpLink: { fontFamily: Fonts.semibold, color: Colors.primary },
});
