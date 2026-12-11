import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OrderPlaced } from "@/components/motion/OrderPlaced";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { RouteMap } from "@/components/route/RouteMap";
import { FuelChip } from "@/components/ui/FuelTag";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { ProgressCells } from "@/components/ui/ProgressCells";
import { TankGauge } from "@/components/ui/TankGauge";
import Colors, { FuelColors, Radius, Shadow } from "@/constants/colors";
import {
  JAMAICA_PARISHES,
  TIME_WINDOWS,
  deliveryPoint,
  durationText,
  feeForParish,
  parishFromAddress,
  requestedWindowText,
  roadEstimate,
} from "@/constants/jamaica";
import { display, Fonts, litres, money } from "@/constants/type";
import { FuelType, TimeWindow, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

import { FUEL_LABELS, MAX_ORDER_LITRES, MIN_ORDER_LITRES, deliveryDates, quantityError, scheduleError, secondaryContactError } from "@/constants/delivery";

const FUELS: { type: FuelType; note: string }[] = [
  { type: "Diesel", note: "Generators, trucks and heavy equipment" },
  { type: "ULSD", note: "Ultra low sulphur diesel engines" },
  { type: "Petrol 87", note: "Most cars and small engines" },
  { type: "Petrol 90", note: "Higher octane, for engines that need it" },
  { type: "Petrol 93", note: "Premium engines requiring 93 octane" },
];
const STEP_NAMES = ["fuel and amount", "where and when", "check and place"];
const STEP_LITRES = 50;
const PRESETS = [100, 200, 300, 400];

type Step = 1 | 2 | 3;

/** The next weekday delivery dates in Jamaica, starting tomorrow. */
function deliveryDays() {
  return deliveryDates().map((iso) => {
    const d = new Date(iso + "T12:00:00Z");
    return { iso, dow: d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "America/Jamaica" }),
      date: String(d.getUTCDate()), full: d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Jamaica" }) };
  });
}

function Radio({ on }: { on: boolean }) {
  return on ? (
    <View style={styles.radioOn}>
      <Feather name="check" size={14} color={Colors.white} />
    </View>
  ) : (
    <View style={styles.radioOff} />
  );
}

export default function NewOrderScreen() {
  const insets = useSafeAreaInsets();
  const { addOrder, fuelPrices, inventory, businessSettings, allOrders } = useApp();
  const { user } = useAuth();
  const { reorder } = useLocalSearchParams<{ reorder?: string }>();

  const source = reorder ? allOrders.find((o) => o.id === reorder && o.customerId === user?.id) : undefined;
  const saved = user?.deliveryLocation?.address ? user.deliveryLocation : undefined;
  const days = useMemo(() => deliveryDays(), []);
  const minLitres = MIN_ORDER_LITRES;

  const startAddress = source?.deliveryAddress ?? saved?.address ?? "";
  const [step, setStep] = useState<Step>(source ? 3 : 1);
  const [fuel, setFuel] = useState<FuelType>(source?.fuelType ?? user?.buyerPreferences?.preferredFuel ?? "Diesel");
  const [qtyText, setQtyText] = useState(
    String(Math.min(MAX_ORDER_LITRES, Math.max(minLitres, Math.round(source?.quantity ?? user?.buyerPreferences?.preferredQuantity ?? 100)))),
  );
  const [qtyFocused, setQtyFocused] = useState(false);
  const [placeMode, setPlaceMode] = useState<"saved" | "other">(
    saved && (!source || source.deliveryAddress === saved.address) ? "saved" : "other",
  );
  const [address, setAddress] = useState(startAddress);
  const [parish, setParish] = useState(source?.parish ?? parishFromAddress(startAddress));
  const [showParishes, setShowParishes] = useState(false);
  const [day, setDay] = useState(days[0].iso);
  const [slot, setSlot] = useState<TimeWindow>("morning");
  const [notes, setNotes] = useState(source?.notes ?? user?.buyerPreferences?.notes ?? "");
  const [secondaryContactPhone, setSecondaryContactPhone] = useState(source?.secondaryContactPhone ?? "");
  const [error, setError] = useState("");
  const [placedId, setPlacedId] = useState<string | null>(null);
  const openPlaced = useCallback(() => {
    if (placedId) router.replace(`/order/${placedId}`);
  }, [placedId]);

  if (!user || user.role !== "customer") return <Redirect href="/login" />;

  const qty = parseInt(qtyText.replace(/[^0-9]/g, ""), 10) || 0;
  const rate = fuelPrices[fuel];
  const deliveryFee = parish ? feeForParish(parish) : 0;
  const subtotal = qty * rate;
  const gctRate = businessSettings.gctPercent / 100;
  const gct = Math.round((subtotal + deliveryFee) * gctRate * 100) / 100;
  const total = subtotal + deliveryFee + gct;
  const stock = inventory.find((item) => item.fuelType === fuel);
  const available = stock ? Math.max(0, stock.stockLitres - stock.reservedLitres) : 0;
  const deliverTo = placeMode === "saved" && saved ? saved.address : address;
  const addressParish = parishFromAddress(deliverTo);
  const parishMismatch = !!parish && !!addressParish && addressParish !== parish;
  const dayInfo = days.find((d) => d.iso === day) ?? days[0];
  const whenText = requestedWindowText(day, slot);
  const tripTo = deliveryPoint({
    deliveryLat: placeMode === "saved" ? saved?.lat : undefined,
    deliveryLng: placeMode === "saved" ? saved?.lng : undefined,
    parish,
  });
  const trip = roadEstimate(tripTo);

  const go = (next: Step) => {
    setError("");
    setShowParishes(false);
    setStep(next);
  };

  const checkStep1 = () => {
    const problem = quantityError(qty);
    if (problem) return problem;
    if (!(rate > 0)) return "A selling price must be configured for this fuel before ordering.";
    if (qty > available) return `Only ${litres(available)} litres of ${fuel} are available right now.`;
    return "";
  };
  const checkStep2 = () => {
    if (!deliverTo.trim()) return "Add the delivery address.";
    if (!parish) return "Choose the parish so we can price the delivery.";
    return scheduleError(day, slot) || secondaryContactError(secondaryContactPhone);
  };

  const next = () => {
    const problem = step === 1 ? checkStep1() : checkStep2();
    if (problem) {
      setError(problem);
      return;
    }
    go(step === 1 ? 2 : 3);
  };

  const pickPlace = (mode: "saved" | "other") => {
    setPlaceMode(mode);
    if (mode === "saved" && saved) {
      setParish(parishFromAddress(saved.address) || parish);
    } else if (mode === "other") {
      setAddress(placeMode === "saved" ? "" : address);
    }
  };

  const placeOrder = () => {
    const problem = checkStep1() || checkStep2();
    if (problem) {
      setError(problem);
      return;
    }
    const result = addOrder({
      customerId: user.id,
      customerName: user.name,
      customerCompany: user.company,
      customerPhone: user.phone,
      secondaryContactPhone: secondaryContactPhone.trim() || undefined,
      fuelType: fuel,
      quantity: qty,
      ratePerLitre: rate,
      deliveryFee,
      totalAmount: subtotal + deliveryFee,
      status: "pending",
      parish,
      deliveryArea: parish,
      deliveryAddress: deliverTo.trim(),
      deliveryLat: placeMode === "saved" ? saved?.lat : undefined,
      deliveryLng: placeMode === "saved" ? saved?.lng : undefined,
      notes: notes.trim() || undefined,
      requestedDate: day,
      timeWindow: slot,
    });
    if (!result.success || !result.orderId) {
      setError(result.error || "The order could not be placed. Try again.");
      return;
    }
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setPlacedId(result.orderId);
  };

  const bottomPad = Platform.OS === "web" ? 20 : Math.max(insets.bottom, 14);

  return (
    <View style={styles.container}>
      <KeyboardAwareScrollViewCompat
        bottomOffset={130}
        contentContainerStyle={[styles.content, { paddingBottom: 170 + bottomPad }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.stepRow}>
          <ProgressCells labels={STEP_NAMES} current={step - 1} compact quiet />
          <Text style={styles.stepText}>
            Step {step} of 3: {STEP_NAMES[step - 1]}
          </Text>
          {step > 1 ? (
            <Pressable onPress={() => go((step - 1) as Step)} hitSlop={12} accessibilityRole="button">
              <Text style={styles.link}>Back</Text>
            </Pressable>
          ) : null}
        </View>

        {step === 1 ? (
          <>
            <Text style={styles.h1}>What fuel do you need?</Text>
            <View style={styles.stack}>
              {FUELS.map((f) => {
                const on = f.type === fuel;
                const c = FuelColors[f.type];
                return (
                  <Pressable
                    key={f.type}
                    onPress={() => setFuel(f.type)}
                    style={[styles.option, on && { ...styles.optionOn, borderColor: c.solid, backgroundColor: c.tint }]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                  >
                    <FuelChip fuel={f.type} size={40} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.optionTitle}>{FUEL_LABELS[f.type]}</Text>
                      <Text style={styles.small}>{f.note}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      {fuelPrices[f.type] > 0 ? (
                        <>
                          <Text style={[display(20), { color: on ? c.solid : Colors.text }]}>{fuelPrices[f.type].toFixed(2)}</Text>
                          <Text style={styles.tiny}>JMD per litre</Text>
                        </>
                      ) : (
                        <Text style={[styles.tiny, { fontFamily: Fonts.semibold, color: c.solid, textAlign: "right" }]}>
                          Not on sale yet{"\n"}call for price
                        </Text>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.sectionHead}>
              <Text style={styles.h2}>How many litres?</Text>
              <Text style={styles.small}>100–400 litres</Text>
            </View>
            <View style={[styles.tankCard, Shadow.card]}>
            <TankGauge
              litres={Math.min(qty, MAX_ORDER_LITRES)}
              capacity={MAX_ORDER_LITRES}
              color={FuelColors[fuel].solid}
              tint={FuelColors[fuel].tint}
              marks={PRESETS}
            />
            <View style={{ flex: 1, minWidth: 0, gap: 12, alignItems: "center" }}>
              <View style={styles.qtyBox}>
                <TextInput
                  value={qtyFocused ? qtyText : litres(qty)}
                  onChangeText={(t) => setQtyText(t.replace(/[^0-9]/g, ""))}
                  onFocus={() => setQtyFocused(true)}
                  onBlur={() => setQtyFocused(false)}
                  keyboardType="number-pad"
                  maxLength={6}
                  selectTextOnFocus
                  style={[display(48), styles.qtyInput, !qtyFocused && styles.qtyHidden]}
                  accessibilityLabel="Litres"
                />
                {qtyFocused ? null : (
                  <View style={[styles.qtyRoll, { pointerEvents: "none" }]}>
                    <RollingNumber
                      value={litres(qty)}
                      textStyle={{ ...display(48), color: FuelColors[fuel].solid }}
                      lineHeight={52}
                    />
                  </View>
                )}
              </View>
              <Text style={[styles.tiny, { marginTop: -8 }]}>litres, tap to type</Text>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => setQtyText(String(Math.max(minLitres, qty - STEP_LITRES)))}
                  disabled={qty <= minLitres}
                  style={[styles.stepBtn, qty <= minLitres && { opacity: 0.35 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`${STEP_LITRES} litres less`}
                >
                  <Feather name="minus" size={22} color={Colors.text} />
                </Pressable>
                <Text style={styles.stepNote}>{STEP_LITRES} L</Text>
                <Pressable
                  onPress={() => setQtyText(String(Math.min(MAX_ORDER_LITRES, qty + STEP_LITRES)))}
                  disabled={qty >= MAX_ORDER_LITRES}
                  style={[styles.stepBtn, qty >= MAX_ORDER_LITRES && { opacity: 0.35 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`${STEP_LITRES} litres more`}
                >
                  <Feather name="plus" size={22} color={Colors.text} />
                </Pressable>
              </View>
              <Text style={[styles.small, { textAlign: "center" }]}>
                {qty >= MAX_ORDER_LITRES ? "A full delivery unit" : `${Math.round((Math.min(qty, MAX_ORDER_LITRES) / MAX_ORDER_LITRES) * 100)}% of one 400 L unit`}
              </Text>
            </View>
            </View>
            <View style={styles.chipRow}>
              {PRESETS.filter((n) => n >= minLitres).map((n) => {
                const on = n === qty;
                return (
                  <Pressable
                    key={n}
                    onPress={() => setQtyText(String(n))}
                    style={[styles.chip, on && styles.chipOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{litres(n)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.small, { marginTop: 12, paddingHorizontal: 4 }]}>
              {available > 0
                ? `${litres(available)} litres of ${fuel === "Diesel" ? "ADO" : fuel} ready at the depot today.`
                : `${fuel === "Diesel" ? "ADO" : fuel} is out of stock at the depot right now.`}
            </Text>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Text style={styles.h1}>Where and when?</Text>
            <Text style={styles.h2}>Deliver to</Text>
            {saved ? (
              <View style={styles.stack}>
                <Pressable
                  onPress={() => pickPlace("saved")}
                  style={[styles.option, placeMode === "saved" && styles.optionOn]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: placeMode === "saved" }}
                >
                  <Radio on={placeMode === "saved"} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.optionTitle}>{saved.label || user.company || "Saved place"}</Text>
                    <Text style={styles.small}>{saved.address}</Text>
                  </View>
                </Pressable>
                <Pressable
                  onPress={() => pickPlace("other")}
                  style={[styles.option, placeMode === "other" && styles.optionOn]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: placeMode === "other" }}
                >
                  <Radio on={placeMode === "other"} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.optionTitle}>{saved ? "Somewhere else" : "Delivery address"}</Text>
                    <Text style={styles.small}>Street, district, landmarks</Text>
                  </View>
                </Pressable>
              </View>
            ) : null}

            {placeMode === "other" ? (
              <TextInput
                style={[styles.input, !saved && { marginTop: 0 }]}
                value={address}
                onChangeText={(t) => {
                  setAddress(t);
                  const found = parishFromAddress(t);
                  if (found && !parish) setParish(found);
                }}
                placeholder="Street, district and a landmark"
                placeholderTextColor={Colors.textMuted}
                accessibilityLabel="Delivery address"
              />
            ) : null}

            <Text style={[styles.label, { marginTop: 16 }]}>Parish</Text>
            <Pressable
              style={styles.select}
              onPress={() => setShowParishes(!showParishes)}
              accessibilityRole="button"
              accessibilityLabel={parish ? `Parish: ${parish}` : "Choose the parish"}
            >
              <Text style={[styles.selectText, !parish && { color: Colors.textMuted }]}>
                {parish || "Choose the parish"}
              </Text>
              <Text style={styles.selectFee}>{parish ? `Delivery JMD ${litres(deliveryFee)}` : ""}</Text>
              <Feather name={showParishes ? "chevron-up" : "chevron-down"} size={20} color={Colors.text} />
            </Pressable>
            {showParishes ? (
              <View style={styles.dropdown}>
                {JAMAICA_PARISHES.map((p) => (
                  <Pressable
                    key={p}
                    style={({ pressed }) => [
                      styles.dropdownItem,
                      p === parish && styles.dropdownItemOn,
                      pressed && { opacity: 0.7 },
                    ]}
                    onPress={() => {
                      setParish(p);
                      setShowParishes(false);
                    }}
                  >
                    <Text style={styles.dropdownText}>{p}</Text>
                    <Text style={styles.small}>JMD {litres(feeForParish(p))}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {parishMismatch ? (
              <Text style={styles.warn}>
                The address mentions {addressParish}, but the parish says {parish}. Check which is right.
              </Text>
            ) : null}

            {parish ? (
              <View style={{ marginTop: 16 }}>
                <RouteMap
                  to={tripTo}
                  toLabel={placeMode === "saved" && saved?.label ? saved.label : parish}
                  caption={`About ${trip.km} km from our Kingston depot, roughly ${durationText(trip.minutes)} on the road. Delivery to ${parish} is JMD ${litres(deliveryFee)}.`}
                />
              </View>
            ) : null}

            <Text style={[styles.h2, { marginTop: 24 }]}>Day (Monday–Friday)</Text>
            <View style={styles.dayRow}>
              {days.map((d) => {
                const on = d.iso === day;
                return (
                  <Pressable
                    key={d.iso}
                    onPress={() => setDay(d.iso)}
                    style={[styles.day, on && styles.chipOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={d.full}
                  >
                    <Text style={[styles.dayDow, on && styles.chipTextOn]}>{d.dow}</Text>
                    <Text style={[styles.dayDate, on && styles.chipTextOn]}>{d.date}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.h2, { marginTop: 24 }]}>Time</Text>
            <View style={styles.timeRow}>
              {(Object.keys(TIME_WINDOWS) as TimeWindow[]).map((w) => {
                const on = w === slot;
                return (
                  <Pressable
                    key={w}
                    onPress={() => setSlot(w)}
                    style={[styles.time, on && styles.chipOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.timeName, on && styles.chipTextOn]}>{TIME_WINDOWS[w].label}</Text>
                    <Text style={[styles.timeHours, on && styles.chipTextOn]}>{TIME_WINDOWS[w].hours}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { marginTop: 24 }]}>Secondary contact phone (optional)</Text>
            <TextInput style={styles.input} value={secondaryContactPhone} onChangeText={setSecondaryContactPhone}
              keyboardType="phone-pad" placeholder="Alternate person to call about delivery"
              placeholderTextColor={Colors.textMuted} accessibilityLabel="Secondary contact phone" />
            <Text style={[styles.label, { marginTop: 24 }]}>Notes for the driver (optional)</Text>
            <TextInput
              style={[styles.input, styles.notes]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Gate code, where the tank is, who to ask for"
              placeholderTextColor={Colors.textMuted}
              multiline
              accessibilityLabel="Notes for the driver"
            />
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Text style={styles.h1}>Check your order</Text>
            <View style={styles.card}>
              <View style={styles.costRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitle}>{fuel}</Text>
                  <Text style={styles.small}>
                    {litres(qty)} litres at {rate.toFixed(2)}
                  </Text>
                </View>
                <Text style={styles.costValue}>{money(subtotal)}</Text>
              </View>
              <View style={styles.costRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitle}>Delivery</Text>
                  <Text style={styles.small}>{parish}</Text>
                </View>
                <Text style={styles.costValue}>{money(deliveryFee)}</Text>
              </View>
              {businessSettings.gctPercent > 0 ? (
                <View style={styles.costRow}>
                  <Text style={[styles.optionTitle, { flex: 1 }]}>GCT {businessSettings.gctPercent}%</Text>
                  <Text style={styles.costValue}>{money(gct)}</Text>
                </View>
              ) : null}
              <View style={styles.hr} />
              <View style={[styles.costRow, { alignItems: "baseline" }]}>
                <Text style={[styles.h2, { flex: 1 }]}>Total</Text>
                <Text style={[display(24), { color: Colors.text }]}>JMD {money(total)}</Text>
              </View>
            </View>

            <View style={[styles.card, { paddingVertical: 4, gap: 0 }]}>
              {[
                ...(secondaryContactPhone.trim() ? [{ icon: "phone" as const, title: "Secondary contact", sub: secondaryContactPhone.trim(), to: 2 as Step }] : []),
                { icon: "droplet" as const, title: `${fuel}, ${litres(qty)} litres`, sub: "", to: 1 as Step },
                {
                  icon: "map-pin" as const,
                  title: deliverTo,
                  sub: addressParish === parish ? "" : parish,
                  to: 2 as Step,
                },
                {
                  icon: "calendar" as const,
                  title: dayInfo.full,
                  sub: TIME_WINDOWS[slot].label + ", " + TIME_WINDOWS[slot].hours,
                  to: 2 as Step,
                },
              ].map((row, i) => (
                <View key={row.icon} style={[styles.reviewRow, i > 0 && styles.reviewRowLine]}>
                  <Feather name={row.icon} size={20} color={Colors.primary} style={{ marginTop: 2 }} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.optionTitle}>{row.title}</Text>
                    {row.sub ? <Text style={styles.small}>{row.sub}</Text> : null}
                  </View>
                  <Pressable
                    onPress={() => go(row.to)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Change ${row.title}`}
                  >
                    <Text style={styles.link}>Change</Text>
                  </Pressable>
                </View>
              ))}
              {notes.trim() ? (
                <View style={[styles.reviewRow, styles.reviewRowLine]}>
                  <Feather name="message-square" size={20} color={Colors.primary} style={{ marginTop: 2 }} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.optionTitle}>Notes for the driver</Text>
                    <Text style={styles.small}>{notes.trim()}</Text>
                  </View>
                </View>
              ) : null}
            </View>

            <Text style={[styles.h2, { marginTop: 8 }]}>How paying works</Text>
            <Text style={[styles.small, { lineHeight: 21, marginTop: 6 }]}>
              We send your invoice once we confirm the order. Pay it by bank transfer, cash or cheque.
            </Text>
          </>
        ) : null}
      </KeyboardAwareScrollViewCompat>

      <View style={[styles.bar, { paddingBottom: bottomPad }]}>
        {error ? (
          <View style={styles.error} accessibilityLiveRegion="polite">
            <Feather name="alert-circle" size={16} color={Colors.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
        {step === 3 ? (
          <PrimaryButton label="Place order" onPress={placeOrder} large />
        ) : (
          <View style={styles.barRow}>
            <View style={{ flex: 1, minWidth: 0 }} accessibilityLiveRegion="polite">
              <Text style={styles.small}>
                {step === 1 ? "Fuel cost" : parish ? `Delivery to ${parish}` : "Delivery"}
              </Text>
              {step === 2 && !parish ? (
                <Text style={[styles.optionTitle, { marginTop: 4 }]}>Pick the parish to see the fee</Text>
              ) : step === 1 ? (
                <View style={styles.costRoll}>
                  <Text style={[display(22), { color: Colors.text }]}>JMD </Text>
                  <RollingNumber
                    value={money(subtotal)}
                    textStyle={{ ...display(22), color: Colors.text }}
                    lineHeight={24}
                  />
                </View>
              ) : (
                <Text style={[display(22), { color: Colors.text, marginTop: 4 }]} numberOfLines={1}>
                  JMD {litres(deliveryFee)}
                </Text>
              )}
              <Text style={[styles.tiny, { marginTop: 4 }]} numberOfLines={1}>
                {step === 1 ? "Delivery and GCT come next" : whenText}
              </Text>
            </View>
            <PrimaryButton
              label={step === 1 ? "Next" : "Review order"}
              onPress={next}
              large
              style={{ paddingHorizontal: 26 }}
            />
          </View>
        )}
      </View>
      {placedId ? <OrderPlaced onDone={openPlaced} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, paddingTop: 12 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4 },
  stepText: { flex: 1, fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted },
  h1: {
    fontSize: 26,
    fontFamily: Fonts.bold,
    color: Colors.text,
    marginTop: 18,
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  h2: { fontSize: 18, fontFamily: Fonts.bold, color: Colors.text, paddingHorizontal: 4, marginBottom: 10 },
  label: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text, paddingHorizontal: 4, marginBottom: 8 },
  small: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted },
  tiny: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.textMuted },
  link: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.primary },
  sectionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 28,
  },
  stack: { gap: 10 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
  },
  optionOn: { borderWidth: 2, padding: 15 },
  optionTitle: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 2 },
  radioOn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOff: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: Colors.control },
  tankCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: 16,
  },
  stepper: { flexDirection: "row", alignItems: "center", gap: 14 },
  stepNote: { fontSize: 13, fontFamily: Fonts.medium, color: Colors.textMuted, minWidth: 34, textAlign: "center" },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyBox: { alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  qtyHidden: { color: "transparent" },
  qtyRoll: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  costRoll: { flexDirection: "row", alignItems: "flex-start", marginTop: 4 },
  qtyInput: {
    color: Colors.text,
    textAlign: "center",
    width: "100%",
    minWidth: 0,
    paddingVertical: 4,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {}),
  },
  chipRow: { flexDirection: "row", gap: 8, marginTop: 18 },
  chip: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  chipText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text },
  chipTextOn: { color: Colors.white },
  input: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: Fonts.regular,
    color: Colors.text,
    marginTop: 10,
  },
  notes: { minHeight: 84, textAlignVertical: "top", marginTop: 0 },
  select: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  selectText: { flex: 1, fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  selectFee: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.primary },
  dropdown: {
    marginTop: 6,
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  dropdownItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  dropdownItemOn: { backgroundColor: Colors.primaryTint },
  dropdownText: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.text },
  warn: { marginTop: 8, fontSize: 14, fontFamily: Fonts.medium, color: Colors.accent, paddingHorizontal: 4 },
  dayRow: { flexDirection: "row", gap: 6 },
  day: {
    flex: 1,
    height: 62,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  dayDow: { fontSize: 13, fontFamily: Fonts.medium, color: Colors.text },
  dayDate: { fontSize: 20, fontFamily: Fonts.bold, color: Colors.text },
  timeRow: { flexDirection: "row", gap: 8 },
  time: {
    flex: 1,
    height: 58,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  timeName: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.text },
  timeHours: { fontSize: 13, fontFamily: Fonts.medium, color: Colors.text },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 18,
    gap: 14,
    marginBottom: 14,
  },
  costRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  costValue: { fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  hr: { height: 1, backgroundColor: Colors.border },
  reviewRow: { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingVertical: 14 },
  reviewRowLine: { borderTopWidth: 1, borderTopColor: Colors.divider },
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 10,
  },
  barRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.errorTint,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { flex: 1, fontSize: 14, fontFamily: Fonts.medium, color: Colors.error },
});
