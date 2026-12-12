import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import React from "react";
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FuelChip } from "@/components/ui/FuelTag";
import { InfoRow, ListRow, Section, list } from "@/components/ui/List";
import Colors from "@/constants/colors";
import { COMPANY_PHONE, requestedWindowText } from "@/constants/jamaica";
import { Fonts, litres, money } from "@/constants/type";
import { OrderStatus, orderAssignedTo, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const STATUS_TEXT: Record<OrderStatus, string> = {
  pending: "Waiting for confirmation",
  confirmed: "Confirmed",
  in_transit: "On the way",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const STATUS_COLOR: Record<OrderStatus, string> = {
  pending: Colors.text,
  confirmed: Colors.primary,
  in_transit: Colors.primary,
  delivered: Colors.primaryDark,
  cancelled: Colors.error,
};

function timeText(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function dateTimeText(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}, ${timeText(iso)}`;
}

function fuelName(fuel: string): string {
  return fuel === "Diesel" ? "Diesel (ADO)" : fuel;
}

const dial = (phone: string) => phone.replace(/[^0-9+]/g, "");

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

  const staff = user.role === "admin";
  const isOwner = user.role === "customer" && order.customerId === user.id;
  const isDriver = user.role === "delivery" && orderAssignedTo(order, user);
  if (!staff && !isOwner && !isDriver) return <Redirect href="/" />;

  const when = requestedWindowText(order.requestedDate, order.timeWindow);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const canCancel = (staff || isOwner) && (order.status === "pending" || order.status === "confirmed");
  const driverReachable = !!order.driverPhone && order.status !== "delivered" && order.status !== "cancelled";

  // One plain line under the status word
  let detail = "";
  switch (order.status) {
    case "pending":
      detail = when ? `Asked for ${when}` : "We will confirm and assign a driver.";
      break;
    case "confirmed":
      detail = when;
      break;
    case "in_transit":
      detail = order.estimatedDelivery ? `Arriving about ${timeText(order.estimatedDelivery)}` : when;
      break;
    case "delivered":
      detail = order.deliveredAt ? dateTimeText(order.deliveredAt) : "";
      break;
    case "cancelled":
      detail = "Nothing will be delivered or billed.";
      break;
  }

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

  const address =
    order.parish && !order.deliveryAddress.toLowerCase().includes(order.parish.toLowerCase())
      ? `${order.deliveryAddress}, ${order.parish}`
      : order.deliveryAddress;
  const dropped = order.litresDelivered ?? order.quantity;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 40 }]}
      showsVerticalScrollIndicator={false}
    >
      <Section style={{ marginTop: 4 }}>
        <View style={styles.status}>
          <View style={styles.statusTop}>
            <Text style={[styles.statusWord, { color: STATUS_COLOR[order.status] }]}>{STATUS_TEXT[order.status]}</Text>
            <Text style={styles.orderNum}>{order.orderNumber}</Text>
          </View>
          {detail ? <Text style={styles.statusDetail}>{detail}</Text> : null}
        </View>
      </Section>

      <Section title="Delivery">
        <ListRow first>
          <FuelChip fuel={order.fuelType} size={36} />
          <View style={list.rowBody}>
            <Text style={list.rowTitle}>
              {litres(dropped)} L {fuelName(order.fuelType)}
            </Text>
            <Text style={list.rowSub}>{address}</Text>
          </View>
        </ListRow>
        {order.driverName ? (
          <ListRow>
            <Feather name="truck" size={20} color={Colors.textMuted} style={list.rowIcon} />
            <View style={list.rowBody}>
              <Text style={list.rowTitle}>{order.driverName}</Text>
              <Text style={list.rowSub}>{order.driverPhone || "Driver"}</Text>
            </View>
            {driverReachable ? (
              <>
                <Pressable
                  onPress={() => Linking.openURL(`sms:${dial(order.driverPhone!)}`)}
                  style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Text ${order.driverName}`}
                >
                  <Feather name="message-square" size={18} color={Colors.primary} />
                </Pressable>
                <Pressable
                  onPress={() => Linking.openURL(`tel:${dial(order.driverPhone!)}`)}
                  style={({ pressed }) => [list.pillBtn, pressed && { opacity: 0.7 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Call ${order.driverName}`}
                >
                  <Feather name="phone" size={16} color={Colors.primary} />
                  <Text style={list.pillText}>Call</Text>
                </Pressable>
              </>
            ) : null}
          </ListRow>
        ) : null}
      </Section>

      <Section title="Details">
        {staff || isDriver ? <InfoRow first label="Customer" value={order.customerCompany || order.customerName} /> : null}
        <InfoRow first={!(staff || isDriver)} label="Price" value={`JMD ${order.ratePerLitre.toFixed(2)} / L`} />
        <InfoRow label="Delivery fee" value={`JMD ${money(order.deliveryFee)}`} />
        {when && detail !== when ? <InfoRow label="Requested" value={when} /> : null}
        {order.estimatedDelivery && order.status !== "delivered" ? (
          <InfoRow label="Expected" value={dateTimeText(order.estimatedDelivery)} />
        ) : null}
        <InfoRow label="Placed" value={dateTimeText(order.createdAt)} />
        {order.secondaryContactPhone ? <InfoRow label="Other contact" value={order.secondaryContactPhone} /> : null}
        {order.notes ? <InfoRow label="Note" value={order.notes} /> : null}
        {order.podNote ? <InfoRow label="Driver's note" value={order.podNote} /> : null}
        <InfoRow label="Total before GCT" value={`JMD ${money(order.totalAmount)}`} bold />
      </Section>

      {invoice ? (
        <Section title="Bill">
          <ListRow first onPress={() => router.push(`/invoice/${invoice.id}`)} label={`Open bill ${invoice.invoiceNumber}`}>
            <View style={list.rowBody}>
              <Text style={list.rowTitle}>{invoice.invoiceNumber}</Text>
              <Text
                style={[
                  list.rowSub,
                  invoice.status === "paid" && { color: Colors.primaryDark },
                  invoice.status === "unpaid" && { color: Colors.text },
                  invoice.status === "overdue" && { color: Colors.error },
                ]}
              >
                {invoice.status === "paid"
                  ? "Paid"
                  : invoice.status === "overdue"
                    ? "Overdue"
                    : invoice.status === "unpaid"
                      ? "To pay"
                    : invoice.status === "draft"
                      ? "Sent once we confirm"
                      : "Voided"}
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color={Colors.textMuted} />
          </ListRow>
        </Section>
      ) : null}

      {canCancel ? (
        <Pressable
          style={({ pressed }) => [list.wideBtn, styles.cancelBtn, pressed && { opacity: 0.7 }]}
          onPress={handleCancel}
          accessibilityRole="button"
        >
          <Text style={[list.wideBtnText, { color: Colors.error }]}>Cancel order</Text>
        </Pressable>
      ) : null}

      {isOwner ? (
        <Text style={styles.help}>
          Problem with this order?{" "}
          <Text style={styles.helpLink} onPress={() => Linking.openURL(`tel:${dial(COMPANY_PHONE)}`)} accessibilityRole="link">
            Call us
          </Text>
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, paddingTop: 12 },
  notFound: { flex: 1, backgroundColor: Colors.background, alignItems: "center", justifyContent: "center", gap: 12 },
  notFoundText: { color: Colors.textMuted, fontFamily: Fonts.regular, fontSize: 16 },

  status: { paddingHorizontal: 16, paddingVertical: 16, gap: 4 },
  statusTop: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  statusWord: { flexShrink: 1, fontSize: 22, fontFamily: Fonts.semibold },
  orderNum: { fontSize: 15, fontFamily: Fonts.medium, color: Colors.textMuted },
  statusDetail: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.text, fontVariant: ["tabular-nums"] },

  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtn: { marginTop: 28, borderWidth: 1, borderColor: Colors.error, backgroundColor: Colors.card },
  help: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.textMuted, marginTop: 20, textAlign: "center" },
  helpLink: { fontFamily: Fonts.semibold, color: Colors.primary },
});
