import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardSafeModal } from "@/components/KeyboardSafeModal";
import { PulseDot } from "@/components/motion/LiveMotion";
import { RouteMap } from "@/components/route/RouteMap";
import { DayHeader } from "@/components/ui/DayHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { FuelChip } from "@/components/ui/FuelTag";
import { HoldButton } from "@/components/ui/HoldButton";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TankGauge } from "@/components/ui/TankGauge";
import Colors, { FuelColors, Radius, Shadow } from "@/constants/colors";
import { jamaicaToday } from "@/constants/delivery";
import {
  DEPOT_LOCATION,
  LatLng,
  TIME_WINDOWS,
  deliveryPoint,
  durationText,
  roadEstimate,
} from "@/constants/jamaica";
import { display, Fonts, litres, money } from "@/constants/type";
import { Order, OrderStatus, orderAssignedTo, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const DRV = Colors.driver;

function fuelName(order: Order) {
  return order.fuelType === "Diesel" ? "ADO" : order.fuelType;
}

function openMaps(address: string, lat?: number, lng?: number) {
  const dest = lat != null && lng != null ? `${lat},${lng}` : encodeURIComponent(address);
  const url =
    Platform.OS === "ios" ? `maps://?daddr=${dest}` : `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
  Linking.openURL(url).catch(() =>
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`),
  );
}

function digits(phone?: string) {
  return phone ? phone.replace(/\D/g, "") : "";
}

function callNumber(phone?: string) {
  const d = digits(phone);
  if (!d) {
    Alert.alert("No phone", "This order has no phone number.");
    return;
  }
  Linking.openURL(`tel:${d}`);
}

function whatsapp(phone?: string) {
  const d = digits(phone);
  if (!d) {
    Alert.alert("No phone", "This order has no phone number.");
    return;
  }
  const wa = d.startsWith("1876") ? d : d.startsWith("876") ? `1${d}` : d;
  Linking.openURL(`https://wa.me/${wa}`);
}

/** "Today", "Tomorrow" or "Fri 11 Dec" for a requested delivery day */
function dayLabel(iso?: string): string {
  if (!iso) return "No day set";
  const today = jamaicaToday();
  if (iso === today) return "Today";
  const t = new Date(`${today}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  if (iso === t.toISOString().slice(0, 10)) return "Tomorrow";
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

function windowText(order: Order) {
  return order.timeWindow ? TIME_WINDOWS[order.timeWindow].hours : "Any time";
}

/** "10 AM – 1 PM": the window short enough for the big type */
function shortWindow(order: Order) {
  if (order.timeWindow === "morning") return "10 – 1";
  if (order.timeWindow === "afternoon") return "2 – 5";
  return "Any time";
}

/** On the road first, then by requested day and window, so the list reads as the run in order */
function runOrder(a: Order, b: Order) {
  const rank: Partial<Record<OrderStatus, number>> = { in_transit: 0, confirmed: 1 };
  const r = (rank[a.status] ?? 2) - (rank[b.status] ?? 2);
  if (r) return r;
  const day = (a.requestedDate ?? "9999").localeCompare(b.requestedDate ?? "9999");
  if (day) return day;
  return (a.timeWindow === "afternoon" ? 1 : 0) - (b.timeWindow === "afternoon" ? 1 : 0);
}

/* ---------- Sheets: start trip and proof of delivery ---------- */

type Action = { type: "start" | "deliver"; order: Order };

function Check({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.check, on && styles.checkOn, pressed && { opacity: 0.85 }]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
    >
      <View style={[styles.checkBox, on && styles.checkBoxOn]}>
        {on ? <Feather name="check" size={18} color={Colors.white} /> : null}
      </View>
      <Text style={styles.checkText}>{label}</Text>
    </Pressable>
  );
}

function ActionSheet({
  action,
  onClose,
  onConfirm,
}: {
  action: Action | null;
  onClose: () => void;
  onConfirm: (litres?: number, note?: string) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [called, setCalled] = useState(false);
  const [litresText, setLitresText] = useState("");
  const [receivedBy, setReceivedBy] = useState("");
  const [note, setNote] = useState("");

  React.useEffect(() => {
    if (!action) return;
    setLoaded(false);
    setCalled(false);
    setLitresText(String(action.order.quantity));
    setReceivedBy("");
    setNote("");
  }, [action?.order?.id, action?.type]);

  if (!action) return null;
  const { order } = action;
  const isDeliver = action.type === "deliver";
  const dropped = parseFloat(litresText);
  const validDrop = Number.isFinite(dropped) && dropped > 0;
  const over = validDrop && dropped > order.quantity;
  const short = validDrop && dropped < order.quantity;
  const c = FuelColors[order.fuelType];

  const podNote = [receivedBy.trim() ? `Received by ${receivedBy.trim()}.` : "", note.trim()].filter(Boolean).join(" ");

  return (
    <KeyboardSafeModal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{isDeliver ? "Proof of delivery" : "Before you leave the depot"}</Text>
          <Text style={styles.sheetSub}>
            {order.orderNumber} · {order.customerCompany || order.customerName}
          </Text>

          {!isDeliver ? (
            <View style={{ gap: 10 }}>
              <Check
                on={loaded}
                onPress={() => setLoaded(!loaded)}
                label={`Loaded ${litres(order.quantity)} L of ${fuelName(order)}`}
              />
              <Check
                on={called}
                onPress={() => setCalled(!called)}
                label="Called the customer to say we are coming (optional)"
              />
              <PrimaryButton
                label="Start trip"
                icon="play"
                color={DRV}
                large
                disabled={!loaded}
                onPress={() => onConfirm()}
                style={{ marginTop: 8 }}
              />
              {!loaded ? <Text style={styles.holdHint}>Tick the load check first.</Text> : null}
            </View>
          ) : (
            <>
              <View style={styles.podRow}>
                <TankGauge
                  litres={validDrop ? Math.min(dropped, order.quantity) : 0}
                  capacity={Math.max(order.quantity, 100)}
                  color={c.solid}
                  tint={c.tint}
                  marks={[order.quantity]}
                  height={120}
                />
                <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                  <Text style={styles.fieldLabel}>Litres dropped</Text>
                  <View style={styles.inputWrap}>
                    <TextInput
                      style={[display(28), styles.input]}
                      value={litresText}
                      onChangeText={(t) => setLitresText(t.replace(/[^0-9.]/g, ""))}
                      keyboardType="decimal-pad"
                      selectTextOnFocus
                      accessibilityLabel="Litres dropped"
                    />
                    <Text style={styles.suffix}>L</Text>
                  </View>
                  <Text style={[styles.small, over && { color: Colors.error }, short && { color: Colors.accent }]}>
                    {over
                      ? `More than the ${litres(order.quantity)} L ordered. Check the meter.`
                      : short
                        ? `${litres(order.quantity - dropped)} L short of the order. Add a note.`
                        : `Ordered ${litres(order.quantity)} L`}
                  </Text>
                </View>
              </View>

              <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Received by</Text>
              <TextInput
                style={styles.textField}
                value={receivedBy}
                onChangeText={setReceivedBy}
                placeholder="Name of the person who signed"
                placeholderTextColor={Colors.textMuted}
                accessibilityLabel="Received by"
              />
              <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Note (optional)</Text>
              <TextInput
                style={[styles.textField, styles.noteInput]}
                value={note}
                onChangeText={setNote}
                placeholder="Tank full, short drop reason, meter reading…"
                placeholderTextColor={Colors.textMuted}
                multiline
                accessibilityLabel="Delivery note"
              />
              <View style={styles.holdWrap}>
                <HoldButton
                  label="Hold to confirm delivered"
                  color={DRV}
                  disabled={!validDrop || over}
                  onComplete={() => onConfirm(dropped, podNote || undefined)}
                />
                {!validDrop ? <Text style={styles.holdHint}>Enter the litres dropped first.</Text> : null}
              </View>
            </>
          )}
          <Pressable style={styles.cancelBtn} onPress={onClose} accessibilityRole="button">
            <Text style={styles.cancelBtnText}>Not now</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </KeyboardSafeModal>
  );
}

/* ---------- The stop the driver is on now ---------- */

function ContactButton({
  icon,
  label,
  color,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>["name"];
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.contactBtn, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Feather name={icon} size={22} color={color} />
      <Text style={[styles.contactText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function CurrentStop({ order, gctPercent, onAction }: { order: Order; gctPercent: number; onAction: (a: Action) => void }) {
  const moving = order.status === "in_transit";
  const point = deliveryPoint(order);
  const trip = roadEstimate(point);
  const eta = order.estimatedDelivery
    ? new Date(order.estimatedDelivery).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase()
    : "";

  return (
    <View style={[styles.current, Shadow.lifted]}>
      <View style={[styles.currentHead, moving ? { backgroundColor: Colors.gold } : { backgroundColor: Colors.ink }]}>
        <View style={styles.currentTop}>
          {moving ? (
            <View style={styles.tag}>
              <PulseDot />
              <Text style={styles.tagText}>On the road</Text>
            </View>
          ) : (
            <Text style={[styles.tagText, { color: Colors.gold }]}>Next stop · {dayLabel(order.requestedDate)}</Text>
          )}
          <Text style={[styles.headNum, !moving && { color: "#C9CEC2" }]}>{order.orderNumber}</Text>
        </View>
        <Text style={[styles.headName, !moving && { color: Colors.white }]} numberOfLines={2}>
          {order.customerCompany || order.customerName}
        </Text>
        <Text style={[styles.headAddr, !moving && { color: "#D9DED3" }]}>{order.deliveryAddress}</Text>
        <View style={styles.headFacts}>
          <View style={styles.fact}>
            <Text style={[styles.factLabel, !moving && { color: "#C9CEC2" }]}>
              {moving && eta ? "Expected" : order.timeWindow === "afternoon" ? "Window, PM" : "Window, AM"}
            </Text>
            <Text style={[display(22), { color: moving ? Colors.ink : Colors.white }]} numberOfLines={1}>
              {moving && eta ? eta : shortWindow(order)}
            </Text>
          </View>
          <View style={styles.fact}>
            <Text style={[styles.factLabel, !moving && { color: "#C9CEC2" }]}>Drive</Text>
            <Text style={[display(22), { color: moving ? Colors.ink : Colors.white }]} numberOfLines={1}>
              {durationText(trip.minutes)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.currentBody}>
        <View style={styles.drop}>
          <FuelChip fuel={order.fuelType} size={48} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.small}>Drop</Text>
            <Text style={[display(24), { color: FuelColors[order.fuelType].solid }]} numberOfLines={1}>
              {litres(order.quantity)} L {fuelName(order)}
            </Text>
            <Text style={styles.small}>
              Bill with GCT <Text style={styles.collect}>JMD {money(Math.round(order.totalAmount * (1 + gctPercent / 100) * 100) / 100)}</Text>
            </Text>
          </View>
        </View>

        {order.notes ? (
          <View style={styles.noteBox}>
            <Feather name="info" size={18} color={Colors.accent} />
            <Text style={styles.noteText}>{order.notes}</Text>
          </View>
        ) : null}

        <RouteMap
          to={point}
          toLabel={order.customerCompany || order.deliveryAddress.split(",")[0]}
          moving={moving}
          caption={`About ${trip.km} km from the depot. Use Navigate for turn-by-turn.`}
        />

        <View style={styles.contactRow}>
          <ContactButton icon="phone" label="Call" color={Colors.text} onPress={() => callNumber(order.customerPhone)} />
          <ContactButton icon="message-circle" label="WhatsApp" color={Colors.primary} onPress={() => whatsapp(order.customerPhone)} />
          <ContactButton
            icon="navigation"
            label="Navigate"
            color={Colors.operator}
            onPress={() => openMaps(order.deliveryAddress, order.deliveryLat, order.deliveryLng)}
          />
        </View>
        {order.secondaryContactPhone ? (
          <Pressable
            style={({ pressed }) => [styles.secondary, pressed && { opacity: 0.85 }]}
            onPress={() => callNumber(order.secondaryContactPhone)}
            accessibilityRole="button"
            accessibilityLabel={`Call second contact ${order.secondaryContactPhone}`}
          >
            <Feather name="phone-forwarded" size={18} color={Colors.text} />
            <Text style={styles.secondaryText}>Second contact {order.secondaryContactPhone}</Text>
          </Pressable>
        ) : null}

        <PrimaryButton
          label={moving ? "Arrived: record delivery" : "Start trip"}
          icon={moving ? "check-circle" : "play"}
          color={moving ? Colors.primary : DRV}
          large
          onPress={() => onAction({ type: moving ? "deliver" : "start", order })}
        />
      </View>
    </View>
  );
}

/* ---------- The rest of the run, as numbered stops ---------- */

function StopRow({ order, n, last }: { order: Order; n: number; last: boolean }) {
  return (
    <Pressable
      onPress={() => router.push(`/order/${order.id}`)}
      style={({ pressed }) => [styles.stop, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
    >
      <View style={styles.rail}>
        <View style={styles.stopNum}>
          <Text style={styles.stopNumText}>{n}</Text>
        </View>
        {!last ? <View style={styles.railLine} /> : null}
      </View>
      <View style={[styles.stopCard, Shadow.card]}>
        <View style={styles.stopTop}>
          <Text style={styles.stopName} numberOfLines={1}>
            {order.customerCompany || order.customerName}
          </Text>
          <Text style={styles.small}>{dayLabel(order.requestedDate)}</Text>
        </View>
        <Text style={styles.small} numberOfLines={1}>
          {order.deliveryAddress}
        </Text>
        <View style={styles.stopMeta}>
          <FuelChip fuel={order.fuelType} size={26} />
          <Text style={styles.stopWhat}>
            {litres(order.quantity)} L · {windowText(order)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function DoneRow({ order }: { order: Order }) {
  const when = order.deliveredAt
    ? new Date(order.deliveredAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
    : "";
  return (
    <Pressable
      onPress={() => router.push(`/order/${order.id}`)}
      style={({ pressed }) => [styles.done, Shadow.card, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
    >
      <FuelChip fuel={order.fuelType} size={34} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.stopName} numberOfLines={1}>
          {order.customerCompany || order.customerName}
        </Text>
        <Text style={styles.small} numberOfLines={1}>
          {litres(order.litresDelivered ?? order.quantity)} L dropped{order.podNote ? ` · ${order.podNote}` : ""}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 4 }}>
        <StatusBadge status={order.status} />
        <Text style={styles.small}>{when}</Text>
      </View>
    </Pressable>
  );
}

/* ---------- Screen ---------- */

export default function DeliveryScreen() {
  const { allOrders, updateOrderStatus, businessSettings } = useApp();
  const { user } = useAuth();
  const [tab, setTab] = useState<"run" | "done">("run");
  const [action, setAction] = useState<Action | null>(null);

  const mine = useMemo(() => allOrders.filter((o) => orderAssignedTo(o, user)), [allOrders, user]);
  const run = useMemo(
    () => mine.filter((o) => o.status === "confirmed" || o.status === "in_transit").sort(runOrder),
    [mine],
  );
  const done = useMemo(
    () =>
      mine
        .filter((o) => o.status === "delivered")
        .sort((a, b) => (b.deliveredAt ?? "").localeCompare(a.deliveredAt ?? ""))
        .slice(0, 40),
    [mine],
  );

  const today = jamaicaToday();
  const doneToday = mine.filter(
    (o) => o.status === "delivered" && o.deliveredAt && new Date(o.deliveredAt).toLocaleDateString("en-CA", { timeZone: "America/Jamaica" }) === today,
  );
  const onBoard = run.reduce((s, o) => s + o.quantity, 0);
  // Depot, then each stop on the first stop's day, in run order: that day's driving, roughly
  const runDay = run[0]?.requestedDate;
  const runKm = run.filter((o) => o.status === "in_transit" || o.requestedDate === runDay).reduce(
    (acc, o) => {
      const p = deliveryPoint(o);
      return { km: acc.km + roadEstimate(p, acc.from).km, from: p };
    },
    { km: 0, from: DEPOT_LOCATION as LatLng },
  ).km;

  const [current, ...next] = run;

  const handleConfirm = (dropped?: number, note?: string) => {
    if (!action) return;
    const nextStatus: OrderStatus = action.type === "start" ? "in_transit" : "delivered";
    const extra =
      action.type === "start"
        ? {
            estimatedDelivery: new Date(Date.now() + roadEstimate(deliveryPoint(action.order)).minutes * 60_000).toISOString(),
          }
        : { litresDelivered: dropped, podNote: note };
    const result = updateOrderStatus(action.order.id, nextStatus, extra);
    if (!result.success) {
      Alert.alert("Could not update", result.error || "Try again");
      return;
    }
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAction(null);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <DayHeader
          name={user?.name?.split(" ")[0]}
          line={run.length ? `${run.length} ${run.length === 1 ? "stop" : "stops"} on your run` : "No stops assigned yet"}
          right={
            <View style={styles.rolePill}>
              <Feather name="truck" size={15} color={DRV} />
              <Text style={styles.roleText}>Driver</Text>
            </View>
          }
        />

        <View style={styles.content}>
          <View style={[styles.strip, Shadow.card]}>
            <View style={styles.stripCell}>
              <Text style={[display(24), { color: Colors.text }]}>{litres(onBoard)}</Text>
              <Text style={styles.small}>litres to drop</Text>
            </View>
            <View style={styles.stripLine} />
            <View style={styles.stripCell}>
              <Text style={[display(24), { color: Colors.text }]}>{runKm}</Text>
              <Text style={styles.small}>km {runDay ? dayLabel(runDay).toLowerCase() : ""}</Text>
            </View>
            <View style={styles.stripLine} />
            <View style={styles.stripCell}>
              <Text style={[display(24), { color: Colors.primary }]}>{doneToday.length}</Text>
              <Text style={styles.small}>done today</Text>
            </View>
          </View>

          <View style={styles.segment} accessibilityRole="tablist">
            {(["run", "done"] as const).map((t) => (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                style={[styles.segBtn, tab === t && styles.segOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === t }}
              >
                <Text style={[styles.segText, tab === t && styles.segTextOn]}>
                  {t === "run" ? `Run (${run.length})` : "Delivered"}
                </Text>
              </Pressable>
            ))}
          </View>

          {tab === "run" ? (
            current ? (
              <>
                <CurrentStop order={current} gctPercent={businessSettings.gctPercent} onAction={setAction} />
                {next.length ? (
                  <View style={{ gap: 0 }}>
                    <Text style={styles.sectionTitle}>Then</Text>
                    {next.map((o, i) => (
                      <StopRow key={o.id} order={o} n={i + 2} last={i === next.length - 1} />
                    ))}
                  </View>
                ) : null}
              </>
            ) : (
              <EmptyState
                truck
                icon="truck"
                title="No stops right now"
                subtitle="When the office confirms an order and assigns it to you, it shows up here."
                accent={DRV}
              />
            )
          ) : done.length ? (
            <View style={{ gap: 10 }}>
              {done.map((o) => (
                <DoneRow key={o.id} order={o} />
              ))}
            </View>
          ) : (
            <EmptyState icon="check-circle" title="Nothing delivered yet" subtitle="Finished drops show here." accent={DRV} />
          )}
        </View>
      </ScrollView>
      <ActionSheet action={action} onClose={() => setAction(null)} onConfirm={handleConfirm} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, gap: 18, marginTop: -6 },
  small: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted },
  sectionTitle: { fontSize: 19, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 10, paddingHorizontal: 4 },

  rolePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  roleText: { fontSize: 14, fontFamily: Fonts.bold, color: DRV },

  strip: { flexDirection: "row", backgroundColor: Colors.card, borderRadius: Radius.lg, paddingVertical: 14 },
  stripCell: { flex: 1, alignItems: "center", gap: 2 },
  stripLine: { width: 1, backgroundColor: Colors.divider },

  segment: { flexDirection: "row", backgroundColor: "#E4E8DD", borderRadius: 14, padding: 4 },
  segBtn: { flex: 1, height: 46, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: Colors.ink },
  segText: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  segTextOn: { color: Colors.white },

  current: { backgroundColor: Colors.card, borderRadius: Radius.xl, overflow: "hidden" },
  currentHead: { padding: 20, gap: 4 },
  currentTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  tag: { flexDirection: "row", alignItems: "center", gap: 8 },
  tagText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.ink },
  headNum: { fontSize: 14, fontFamily: Fonts.medium, color: Colors.ink },
  headName: { fontSize: 24, lineHeight: 30, fontFamily: Fonts.bold, color: Colors.ink },
  headAddr: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.ink },
  headFacts: { flexDirection: "row", gap: 16, marginTop: 14 },
  fact: { flex: 1, minWidth: 0 },
  factLabel: { fontSize: 13, fontFamily: Fonts.medium, color: Colors.ink, marginBottom: 2 },
  currentBody: { padding: 16, gap: 16 },
  drop: { flexDirection: "row", alignItems: "center", gap: 12 },
  collect: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  noteBox: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "#FBEFD0",
    borderRadius: Radius.md,
    padding: 14,
  },
  noteText: { flex: 1, fontSize: 15, lineHeight: 21, fontFamily: Fonts.medium, color: Colors.text },
  contactRow: { flexDirection: "row", gap: 8 },
  contactBtn: {
    flex: 1,
    minHeight: 64,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  contactText: { fontSize: 14, fontFamily: Fonts.semibold },
  secondary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 50,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
  },
  secondaryText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text },

  stop: { flexDirection: "row", gap: 12 },
  rail: { width: 32, alignItems: "center" },
  stopNum: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
  },
  stopNumText: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.gold },
  railLine: { flex: 1, width: 3, backgroundColor: Colors.border, marginVertical: 4 },
  stopCard: { flex: 1, backgroundColor: Colors.card, borderRadius: Radius.lg, padding: 14, gap: 4, marginBottom: 12 },
  stopTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 },
  stopName: { flex: 1, fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  stopMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  stopWhat: { fontSize: 15, fontFamily: Fonts.medium, color: Colors.text },

  done: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: 14,
  },

  overlay: { flex: 1, backgroundColor: "rgba(18,18,18,0.45)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: "center", marginBottom: 16 },
  sheetTitle: { fontSize: 22, fontFamily: Fonts.bold, color: Colors.text },
  sheetSub: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 4, marginBottom: 14 },
  check: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  checkOn: { borderColor: Colors.primary, backgroundColor: Colors.primaryTint },
  checkBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: Colors.control,
    alignItems: "center",
    justifyContent: "center",
  },
  checkBoxOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  checkText: { flex: 1, fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  podRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  fieldLabel: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  input: {
    flex: 1,
    minWidth: 0,
    width: "100%",
    color: Colors.text,
    paddingVertical: 10,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {}),
  },
  suffix: { fontSize: 18, color: Colors.textMuted, fontFamily: Fonts.semibold },
  textField: {
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: Colors.text,
    fontFamily: Fonts.regular,
    fontSize: 16,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginTop: 8,
  },
  noteInput: { minHeight: 72, textAlignVertical: "top" },
  holdWrap: { marginTop: 16, gap: 8 },
  holdHint: { fontFamily: Fonts.medium, fontSize: 14, color: Colors.textMuted, textAlign: "center" },
  cancelBtn: { alignItems: "center", justifyContent: "center", minHeight: 52, marginTop: 6 },
  cancelBtnText: { fontSize: 16, color: Colors.text, fontFamily: Fonts.semibold },
});
