import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { PulseDot } from "@/components/motion/LiveMotion";
import { SkeletonScreen } from "@/components/motion/Skeleton";
import { RouteMap } from "@/components/route/RouteMap";
import { DayHeader } from "@/components/ui/DayHeader";
import { FuelChip } from "@/components/ui/FuelTag";
import { ProgressCells } from "@/components/ui/ProgressCells";
import { StatusBadge } from "@/components/ui/StatusBadge";
import Colors, { FuelColors, Radius, Shadow } from "@/constants/colors";
import { deliveryDates } from "@/constants/delivery";
import {
  PARISH_CENTERS,
  TIME_WINDOWS,
  deliveryPoint,
  durationText,
  feeForParish,
  parishFromAddress,
  requestedWindowText,
  roadEstimate,
} from "@/constants/jamaica";
import { display, Fonts, litres, money } from "@/constants/type";
import { FuelType, Invoice, Order, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const STEP_LABELS = ["Placed", "Confirmed", "On the way", "Delivered"];
const STEP_INDEX: Record<string, number> = { pending: 0, confirmed: 1, in_transit: 2, delivered: 3 };
const FUELS: FuelType[] = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"];

function timeText(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();
}

function dayText(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function initials(name: string): string {
  return name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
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

/** "Ocho Rios" from "Main Street, Ocho Rios, St. Ann" when the parish town is in it, else the first part */
function placeName(order: Order): string {
  const town = order.parish ? PARISH_CENTERS[order.parish as keyof typeof PARISH_CENTERS]?.town : undefined;
  if (town && order.deliveryAddress.includes(town)) return town;
  return order.deliveryAddress.split(",")[0];
}

function LiveOrderCard({ order }: { order: Order }) {
  const moving = order.status === "in_transit";
  const when = requestedWindowText(order.requestedDate, order.timeWindow);
  const point = deliveryPoint(order);
  const trip = roadEstimate(point);
  const open = () => router.push(`/order/${order.id}`);

  let heading = "Waiting for us to confirm";
  let big: string | null = null;
  let note = "We check stock and assign a driver, usually within the hour.";
  if (moving) {
    heading = order.estimatedDelivery ? "Arriving about" : "On the way to you";
    big = order.estimatedDelivery ? timeText(order.estimatedDelivery) : null;
    note = when ? `Your window: ${when}` : "";
  } else if (order.status === "confirmed") {
    heading = "Booked for";
    if (order.requestedDate) {
      big = new Date(`${order.requestedDate}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
      note = order.timeWindow ? `${TIME_WINDOWS[order.timeWindow].label} window, ${TIME_WINDOWS[order.timeWindow].hours}` : "";
    }
    if (!order.driverName) note = [note, "We are assigning a driver."].filter(Boolean).join(". ");
  } else if (when) {
    note = `You asked for ${when}.`;
  }

  return (
    <View style={[styles.live, Shadow.card]}>
      <View style={[styles.liveHead, moving ? styles.liveHeadMoving : styles.liveHeadQuiet]}>
        <View style={styles.liveTop}>
          {moving ? (
            <View style={styles.liveTag}>
              <PulseDot />
              <Text style={styles.liveTagText}>On the way</Text>
            </View>
          ) : (
            <StatusBadge status={order.status} />
          )}
          <Text style={styles.liveNum}>{order.orderNumber}</Text>
        </View>
        <Text style={styles.liveHeading}>{heading}</Text>
        {big ? (
          <Text style={[display(moving ? 48 : 28), styles.liveBig]} numberOfLines={1}>
            {big}
          </Text>
        ) : null}
        {note ? <Text style={styles.liveNote}>{note}</Text> : null}
      </View>

      <View style={styles.liveBody}>
        <RouteMap
          to={point}
          toLabel={placeName(order)}
          moving={moving}
          caption={`About ${trip.km} km by road from the depot, roughly ${durationText(trip.minutes)} for a loaded truck`}
        />

        <View style={styles.what}>
          <FuelChip fuel={order.fuelType} size={40} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.whatTitle}>
              {litres(order.quantity)} litres of {order.fuelType === "Diesel" ? "diesel (ADO)" : order.fuelType}
            </Text>
            <Text style={styles.small} numberOfLines={1}>
              {order.deliveryAddress}
            </Text>
          </View>
        </View>

        <ProgressCells labels={STEP_LABELS} current={STEP_INDEX[order.status] ?? 0} quiet />

        {order.driverName ? (
          <View style={styles.driver}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(order.driverName)}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.driverName}>{order.driverName}</Text>
              <Text style={styles.small}>Your driver</Text>
            </View>
            {order.driverPhone ? (
              <Pressable
                onPress={() => Linking.openURL(`tel:${order.driverPhone!.replace(/[^0-9+]/g, "")}`)}
                style={({ pressed }) => [styles.callBtn, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
                accessibilityLabel={`Call ${order.driverName}`}
              >
                <Feather name="phone" size={18} color={Colors.white} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <Pressable
          onPress={open}
          style={({ pressed }) => [styles.liveBtn, moving ? styles.liveBtnInk : styles.liveBtnOutline, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
        >
          <Text style={[styles.liveBtnText, !moving && { color: Colors.text }]}>
            {moving ? "Track delivery" : "See order"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { user } = useAuth();
  const { getCustomerOrders, getCustomerInvoices, fuelPrices, isLoading } = useApp();

  if (isLoading) return <SkeletonScreen />;

  const orders = getCustomerOrders(user?.id || "");
  const invoices = getCustomerInvoices(user?.id || "");
  const live = pickLiveOrder(orders);
  const lastDelivered = orders.find((o) => o.status === "delivered");

  const toPay = invoices.filter((i) => i.status === "unpaid" || i.status === "overdue");
  const owed = toPay.reduce((s, i) => s + i.totalAmount, 0);
  const overdue = toPay.filter(isOverdue).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const nextDue = toPay.filter((i) => !isOverdue(i)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  const firstName = (user?.name || "").split(" ")[0];
  const homeParish = parishFromAddress(user?.deliveryLocation?.address || user?.address || "");
  const nextDay = new Date(deliveryDates(1)[0] + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 120 }}
      showsVerticalScrollIndicator={false}
    >
      <DayHeader name={firstName} line={user?.company} />

      <View style={styles.content}>
        {live ? <LiveOrderCard order={live} /> : null}

        <View style={styles.orderBlock}>
          <Pressable
            onPress={() => router.push("/order/new")}
            style={({ pressed }) => [styles.orderBtn, Shadow.card, pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }]}
            accessibilityRole="button"
            accessibilityLabel="Order fuel"
          >
            <View style={styles.orderIcon}>
              <Feather name="droplet" size={24} color={Colors.primary} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.orderBtnText}>Order fuel</Text>
              <Text style={styles.orderBtnSub} numberOfLines={2}>
                Next delivery day {nextDay}
                {homeParish ? ` · JMD ${litres(feeForParish(homeParish))} delivery to ${homeParish}` : ""}
              </Text>
            </View>
            <Feather name="arrow-right" size={24} color={Colors.onPrimary} />
          </Pressable>

          {lastDelivered ? (
            <View style={[styles.reorder, Shadow.card]}>
              <FuelChip fuel={lastDelivered.fuelType} size={42} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.small}>Order again</Text>
                <Text style={styles.reorderWhat}>
                  {litres(lastDelivered.quantity)} litres of {lastDelivered.fuelType === "Diesel" ? "ADO" : lastDelivered.fuelType}
                </Text>
                <Text style={styles.small} numberOfLines={1}>
                  Last delivered {dayText(lastDelivered.deliveredAt || lastDelivered.createdAt)}
                </Text>
              </View>
              <Pressable
                onPress={() => router.push({ pathname: "/order/new", params: { reorder: lastDelivered.id } })}
                style={({ pressed }) => [styles.reorderBtn, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
                accessibilityLabel={`Reorder ${lastDelivered.fuelType}, ${litres(lastDelivered.quantity)} litres`}
              >
                <Feather name="rotate-cw" size={16} color={Colors.primary} />
                <Text style={styles.reorderBtnText}>Reorder</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Today's prices</Text>
            <Text style={styles.small}>JMD per litre, before GCT</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.prices}
            style={styles.pricesScroll}
          >
            {FUELS.map((fuel) => {
              const c = FuelColors[fuel];
              const price = fuelPrices[fuel];
              return (
                <View key={fuel} style={[styles.priceTile, { backgroundColor: c.tint }]}>
                  <FuelChip fuel={fuel} size={30} />
                  <Text style={styles.priceName} numberOfLines={1}>
                    {fuel === "Diesel" ? "Diesel (ADO)" : fuel}
                  </Text>
                  {price > 0 ? (
                    <Text style={[display(24), { color: c.solid }]}>{price.toFixed(2)}</Text>
                  ) : (
                    <Text style={[styles.priceCall, { color: c.solid }]}>Call for price</Text>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Bills</Text>
            <Pressable onPress={() => router.push("/(tabs)/invoices")} hitSlop={10} accessibilityRole="link">
              <Text style={styles.link}>See all</Text>
            </Pressable>
          </View>
          <Pressable
            onPress={() => router.push("/(tabs)/invoices")}
            style={({ pressed }) => [styles.billRow, Shadow.card, overdue.length > 0 && styles.billRowAlert, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
          >
            <View style={[styles.billIcon, overdue.length > 0 ? styles.billIconAlert : styles.billIconOk]}>
              <Feather
                name={toPay.length ? (overdue.length ? "alert-triangle" : "file-text") : "check"}
                size={20}
                color={overdue.length > 0 ? Colors.error : Colors.primaryDark}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.billTitle}>
                {toPay.length === 0 ? "All bills paid" : `${toPay.length} ${toPay.length === 1 ? "bill" : "bills"} to pay`}
              </Text>
              {overdue.length > 0 ? (
                <Text style={[styles.small, { color: Colors.error }]}>
                  {overdue.length === 1 ? "One is" : `${overdue.length} are`} overdue since {dayText(overdue[0].dueDate)}
                </Text>
              ) : nextDue ? (
                <Text style={styles.small}>Next one due {dayText(nextDue.dueDate)}</Text>
              ) : (
                <Text style={styles.small}>Nothing owed right now</Text>
              )}
            </View>
            {toPay.length > 0 ? (
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.billAmount}>{money(owed)}</Text>
                <Text style={styles.small}>JMD</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, gap: 26, marginTop: -6 },
  small: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted },
  link: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.primary },

  live: { borderRadius: Radius.xl, backgroundColor: Colors.card, overflow: "hidden" },
  liveHead: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 18, gap: 4 },
  liveHeadMoving: { backgroundColor: Colors.gold },
  liveHeadQuiet: { backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  liveTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  liveTag: { flexDirection: "row", alignItems: "center", gap: 8 },
  liveTagText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.ink },
  liveNum: { fontSize: 14, fontFamily: Fonts.medium, color: Colors.text },
  liveHeading: { fontSize: 15, fontFamily: Fonts.medium, color: Colors.text },
  liveBig: { color: Colors.ink, marginTop: 2 },
  liveNote: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.text, marginTop: 6 },
  liveBody: { padding: 16, gap: 18 },
  what: { flexDirection: "row", alignItems: "center", gap: 12 },
  whatTitle: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 2 },
  driver: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.ink, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.gold },
  driverName: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  callBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  liveBtn: { height: 52, borderRadius: Radius.md, alignItems: "center", justifyContent: "center" },
  liveBtnInk: { backgroundColor: Colors.ink },
  liveBtnOutline: { backgroundColor: Colors.card, borderWidth: 1.5, borderColor: Colors.ink },
  liveBtnText: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.white },

  orderBlock: { gap: 12 },
  orderBtn: {
    minHeight: 84,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  orderIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: Colors.white, alignItems: "center", justifyContent: "center" },
  orderBtnText: { fontSize: 21, fontFamily: Fonts.bold, color: Colors.onPrimary },
  orderBtnSub: { fontSize: 14, fontFamily: Fonts.regular, color: "#E6F0DD", marginTop: 2 },
  reorder: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: 16,
  },
  reorderWhat: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.text, marginVertical: 2 },
  reorderBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  reorderBtnText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.primary },

  section: { gap: 12 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingHorizontal: 4, gap: 8 },
  sectionTitle: { fontSize: 19, fontFamily: Fonts.bold, color: Colors.text },
  pricesScroll: { marginHorizontal: -16 },
  prices: { paddingHorizontal: 16, gap: 10 },
  priceTile: { width: 136, borderRadius: Radius.lg, padding: 14, gap: 8 },
  priceName: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.text },
  priceCall: { fontSize: 15, fontFamily: Fonts.bold, marginTop: 4 },

  billRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: 16,
  },
  billRowAlert: { borderLeftWidth: 4, borderLeftColor: Colors.error },
  billIcon: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  billIconAlert: { backgroundColor: Colors.errorTint },
  billIconOk: { backgroundColor: Colors.primaryTint },
  billTitle: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 3 },
  billAmount: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
});
