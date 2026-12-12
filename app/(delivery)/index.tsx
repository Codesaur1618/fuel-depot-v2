import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardSafeModal } from "@/components/KeyboardSafeModal";
import { EmptyState } from "@/components/ui/EmptyState";
import { FuelChip } from "@/components/ui/FuelTag";
import { HoldButton } from "@/components/ui/HoldButton";
import { ListRow, Section, Segmented, TopBar, list } from "@/components/ui/List";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import Colors, { Radius } from "@/constants/colors";
import { jamaicaToday } from "@/constants/delivery";
import { deliveryPoint, durationText, roadEstimate } from "@/constants/jamaica";
import { Fonts, litres, money } from "@/constants/type";
import { Order, OrderStatus, orderAssignedTo, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

function fuelName(order: Order) {
  return order.fuelType === "Diesel" ? "Diesel (ADO)" : order.fuelType;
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

/** "10 AM – 1 PM": short enough to share a line */
function windowText(order: Order) {
  if (order.timeWindow === "morning") return "10 AM – 1 PM";
  if (order.timeWindow === "afternoon") return "2 – 5 PM";
  return "Any time";
}

function timeText(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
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

/* ---------- Sheet: start trip and proof of delivery ---------- */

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

  const podNote = [receivedBy.trim() ? `Received by ${receivedBy.trim()}.` : "", note.trim()].filter(Boolean).join(" ");

  return (
    <KeyboardSafeModal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <Text style={styles.sheetTitle}>{isDeliver ? "Record delivery" : "Before you leave"}</Text>
          <Text style={styles.sheetSub}>
            {order.orderNumber} · {order.customerCompany || order.customerName}
          </Text>

          {!isDeliver ? (
            <View style={{ gap: 10 }}>
              <Check
                on={loaded}
                onPress={() => setLoaded(!loaded)}
                label={`Loaded ${litres(order.quantity)} L ${fuelName(order)}`}
              />
              <Check on={called} onPress={() => setCalled(!called)} label="Called the customer (optional)" />
              <PrimaryButton
                label="Start trip"
                large
                disabled={!loaded}
                onPress={() => onConfirm()}
                style={{ marginTop: 8 }}
              />
              {!loaded ? <Text style={styles.hint}>Tick the load check first.</Text> : null}
            </View>
          ) : (
            <>
              <Text style={styles.fieldLabel}>Litres dropped</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.litresInput}
                  value={litresText}
                  onChangeText={(t) => setLitresText(t.replace(/[^0-9.]/g, ""))}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  accessibilityLabel="Litres dropped"
                />
                <Text style={styles.suffix}>L</Text>
              </View>
              <Text style={[styles.hint, styles.left, over && { color: Colors.error }, short && { color: Colors.accent }]}>
                {over
                  ? `More than the ${litres(order.quantity)} L ordered. Check the meter.`
                  : short
                    ? `${litres(order.quantity - dropped)} L short. Add a note.`
                    : `Ordered ${litres(order.quantity)} L`}
              </Text>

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
                placeholder="Tank full, short drop reason, meter reading"
                placeholderTextColor={Colors.textMuted}
                multiline
                accessibilityLabel="Delivery note"
              />
              <View style={{ marginTop: 16, gap: 8 }}>
                <HoldButton
                  label="Hold to confirm delivered"
                  color={Colors.primary}
                  disabled={!validDrop || over}
                  onComplete={() => onConfirm(dropped, podNote || undefined)}
                />
                {!validDrop ? <Text style={styles.hint}>Enter the litres dropped first.</Text> : null}
              </View>
            </>
          )}
          <Pressable style={styles.notNow} onPress={onClose} accessibilityRole="button">
            <Text style={styles.notNowText}>Not now</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </KeyboardSafeModal>
  );
}

/* ---------- The stop the driver is on now ---------- */

function BigButton({
  icon,
  label,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>["name"];
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.bigBtn, pressed && { backgroundColor: Colors.surface }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Feather name={icon} size={22} color={Colors.primary} />
      <Text style={styles.bigBtnText}>{label}</Text>
    </Pressable>
  );
}

function CurrentStop({ order, gctPercent, onAction }: { order: Order; gctPercent: number; onAction: (a: Action) => void }) {
  const moving = order.status === "in_transit";
  const trip = roadEstimate(deliveryPoint(order));
  const withGct = Math.round(order.totalAmount * (1 + gctPercent / 100) * 100) / 100;

  return (
    <>
      <Section title={moving ? "On the road" : `Next stop · ${dayLabel(order.requestedDate)}`}>
        <View style={styles.head}>
          <View style={styles.headTop}>
            <Text style={styles.headName}>{order.customerCompany || order.customerName}</Text>
            <Text style={styles.headNum}>{order.orderNumber}</Text>
          </View>
          <Text style={styles.headAddr}>{order.deliveryAddress}</Text>
          <Text style={[styles.headWhen, moving && { color: Colors.primary }]}>
            {moving && order.estimatedDelivery
              ? `Arriving about ${timeText(order.estimatedDelivery)}`
              : `${windowText(order)} · ${durationText(trip.minutes)} drive`}
          </Text>
        </View>
        <ListRow>
          <FuelChip fuel={order.fuelType} size={36} />
          <View style={list.rowBody}>
            <Text style={list.rowTitle}>
              Drop {litres(order.quantity)} L {fuelName(order)}
            </Text>
            <Text style={list.rowSub}>Bill with GCT JMD {money(withGct)}</Text>
          </View>
        </ListRow>
        {order.notes ? (
          <ListRow>
            <Feather name="info" size={20} color={Colors.accent} style={list.rowIcon} />
            <Text style={[list.rowTitle, list.rowBody]}>{order.notes}</Text>
          </ListRow>
        ) : null}
        {order.secondaryContactPhone ? (
          <ListRow onPress={() => callNumber(order.secondaryContactPhone)} label={`Call other contact ${order.secondaryContactPhone}`}>
            <Feather name="phone-forwarded" size={20} color={Colors.textMuted} style={list.rowIcon} />
            <View style={list.rowBody}>
              <Text style={list.rowTitle}>{order.secondaryContactPhone}</Text>
              <Text style={list.rowSub}>Other contact</Text>
            </View>
            <Feather name="phone" size={18} color={Colors.primary} />
          </ListRow>
        ) : null}
      </Section>

      <View style={styles.bigRow}>
        <BigButton icon="phone" label="Call" onPress={() => callNumber(order.customerPhone)} />
        <BigButton icon="message-circle" label="WhatsApp" onPress={() => whatsapp(order.customerPhone)} />
        <BigButton
          icon="navigation"
          label="Navigate"
          onPress={() => openMaps(order.deliveryAddress, order.deliveryLat, order.deliveryLng)}
        />
      </View>

      <PrimaryButton
        label={moving ? "Arrived: record delivery" : "Start trip"}
        large
        onPress={() => onAction({ type: moving ? "deliver" : "start", order })}
        style={{ marginTop: 12 }}
      />
    </>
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
    (o) =>
      o.status === "delivered" &&
      o.deliveredAt &&
      new Date(o.deliveredAt).toLocaleDateString("en-CA", { timeZone: "America/Jamaica" }) === today,
  ).length;
  const onBoard = run.reduce((s, o) => s + o.quantity, 0);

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
      <TopBar title="Deliveries" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Segmented
          options={[
            { value: "run", label: `Run (${run.length})` },
            { value: "done", label: "Delivered" },
          ]}
          value={tab}
          onChange={setTab}
        />
        <Text style={styles.summary}>
          {run.length} {run.length === 1 ? "stop" : "stops"} · {litres(onBoard)} L to drop · {doneToday} done today
        </Text>

        {tab === "run" ? (
          current ? (
            <>
              <CurrentStop order={current} gctPercent={businessSettings.gctPercent} onAction={setAction} />
              {next.length ? (
                <Section title="Then">
                  {next.map((o, i) => (
                    <ListRow
                      key={o.id}
                      first={i === 0}
                      onPress={() => router.push(`/order/${o.id}`)}
                      label={`Open stop ${o.customerCompany || o.customerName}`}
                    >
                      <Text style={styles.stopNum}>{i + 2}</Text>
                      <View style={list.rowBody}>
                        <Text style={list.rowTitle} numberOfLines={1}>
                          {o.customerCompany || o.customerName}
                        </Text>
                        <Text style={list.rowSub} numberOfLines={1}>
                          {dayLabel(o.requestedDate)} · {windowText(o)}
                        </Text>
                      </View>
                      <Text style={list.amount}>{litres(o.quantity)} L</Text>
                      <Feather name="chevron-right" size={20} color={Colors.textMuted} />
                    </ListRow>
                  ))}
                </Section>
              ) : null}
            </>
          ) : (
            <EmptyState
              icon="truck"
              title="No stops right now"
              subtitle="Orders the office assigns to you show up here."
            />
          )
        ) : done.length ? (
          <Section style={{ marginTop: 16 }}>
            {done.map((o, i) => (
              <ListRow
                key={o.id}
                first={i === 0}
                onPress={() => router.push(`/order/${o.id}`)}
                label={`Open delivery ${o.orderNumber}`}
              >
                <FuelChip fuel={o.fuelType} size={36} />
                <View style={list.rowBody}>
                  <Text style={list.rowTitle} numberOfLines={1}>
                    {o.customerCompany || o.customerName}
                  </Text>
                  <Text style={list.rowSub} numberOfLines={1}>
                    {litres(o.litresDelivered ?? o.quantity)} L dropped{o.podNote ? ` · ${o.podNote}` : ""}
                  </Text>
                </View>
                <Text style={list.rowSub}>
                  {o.deliveredAt
                    ? new Date(o.deliveredAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
                    : ""}
                </Text>
              </ListRow>
            ))}
          </Section>
        ) : (
          <EmptyState icon="check-circle" title="Nothing delivered yet" subtitle="Finished drops show here." />
        )}
      </ScrollView>
      <ActionSheet action={action} onClose={() => setAction(null)} onConfirm={handleConfirm} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 120 },
  summary: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted, marginTop: 10, marginLeft: 4, fontVariant: ["tabular-nums"] },

  head: { padding: 16, gap: 3 },
  headTop: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  headName: { flex: 1, fontSize: 20, fontFamily: Fonts.semibold, color: Colors.text },
  headNum: { fontSize: 14, fontFamily: Fonts.medium, color: Colors.textMuted },
  headAddr: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.textMuted },
  headWhen: { fontSize: 16, fontFamily: Fonts.medium, color: Colors.text, marginTop: 6 },

  bigRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  bigBtn: {
    flex: 1,
    minHeight: 64,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  bigBtnText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text },

  stopNum: { width: 36, textAlign: "center", fontSize: 17, fontFamily: Fonts.semibold, color: Colors.textMuted },

  overlay: { flex: 1, backgroundColor: "rgba(18,18,18,0.45)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: 20,
    paddingBottom: 36,
  },
  sheetTitle: { fontSize: 20, fontFamily: Fonts.semibold, color: Colors.text },
  sheetSub: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 4, marginBottom: 16 },
  check: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  checkOn: { borderColor: Colors.primary, backgroundColor: Colors.primaryTint },
  checkBox: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.control,
    alignItems: "center",
    justifyContent: "center",
  },
  checkBoxOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  checkText: { flex: 1, fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.textMuted, marginBottom: 8 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  litresInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 22,
    fontFamily: Fonts.semibold,
    fontVariant: ["tabular-nums"],
    color: Colors.text,
    paddingVertical: 10,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {}),
  },
  suffix: { fontSize: 18, color: Colors.textMuted, fontFamily: Fonts.semibold },
  textField: {
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
    fontFamily: Fonts.regular,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  noteInput: { minHeight: 72, textAlignVertical: "top" },
  hint: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.textMuted, textAlign: "center" },
  left: { textAlign: "left", marginTop: 6 },
  notNow: { alignItems: "center", justifyContent: "center", minHeight: 52, marginTop: 6 },
  notNowText: { fontSize: 16, color: Colors.text, fontFamily: Fonts.semibold },
});
