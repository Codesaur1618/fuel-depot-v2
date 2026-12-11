import { Feather } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Colors from "@/constants/colors";
import { CHART, FUEL_COLORS, FUEL_ORDER, compact } from "@/constants/charts";
import { display, Fonts, litres as fmtLitres } from "@/constants/type";
import type { FuelType, Order } from "@/context/AppContext";

type Period = "week" | "month" | "year";

type Slot = {
  key: string;
  axisLabel: string;
  full: string;
  start: number;
  end: number;
  future: boolean;
};

type Bucket = Slot & {
  byFuel: Record<FuelType, number>;
  litresByFuel: Record<FuelType, number>;
  litres: number;
  orders: number;
  total: number;
};

type CustomerInfo = { id: string; name: string; company?: string };

const PLOT_H = 180;
const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
];
const LAST: Record<Period, string> = { week: "last week", month: "last month", year: "last year" };
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const zeroFuel = (): Record<FuelType, number> => ({ Diesel: 0, ULSD: 0, "Petrol 87": 0, "Petrol 90": 0, "Petrol 93": 0 });

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function mondayOf(d: Date) {
  const x = startOfDay(d);
  return addDays(x, -((x.getDay() + 6) % 7));
}
const dayShort = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
const dayFull = (d: Date) => `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

/** JMD amount for headlines: full under a million, compact above */
function jmd(n: number) {
  return n >= 1_000_000 ? `JMD ${compact(n)}` : `JMD ${Math.round(n).toLocaleString("en-US")}`;
}

/** Always short, for columns and tiles: "JMD 412K", "JMD 1.25M" */
function jmdShort(n: number) {
  return `JMD ${compact(n)}`;
}

function litresText(n: number) {
  return n >= 100_000 ? `${compact(n)} L` : `${fmtLitres(n)} L`;
}

/** The empty time slots for one period, `offset` periods back from now */
function makeSlots(period: Period, offset: number, now: Date): { slots: Slot[]; title: string } {
  const nowMs = now.getTime();
  if (period === "week") {
    const start = addDays(mondayOf(now), offset * 7);
    const slots = Array.from({ length: 7 }, (_, i) => {
      const s = addDays(start, i);
      return {
        key: s.toISOString(),
        axisLabel: WEEKDAYS[s.getDay()],
        full: dayFull(s),
        start: s.getTime(),
        end: addDays(start, i + 1).getTime(),
        future: s.getTime() > nowMs,
      };
    });
    const title =
      offset === 0 ? "This week" : offset === -1 ? "Last week" : `${dayShort(start)} to ${dayShort(addDays(start, 6))}`;
    return { slots, title };
  }
  if (period === "month") {
    const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const slots = Array.from({ length: days }, (_, i) => {
      const s = new Date(first.getFullYear(), first.getMonth(), i + 1);
      return {
        key: s.toISOString(),
        axisLabel: [1, 8, 15, 22, 29].includes(i + 1) ? String(i + 1) : "",
        full: dayFull(s),
        start: s.getTime(),
        end: addDays(s, 1).getTime(),
        future: s.getTime() > nowMs,
      };
    });
    return { slots, title: `${MONTHS_LONG[first.getMonth()]} ${first.getFullYear()}` };
  }
  const year = now.getFullYear() + offset;
  const slots = Array.from({ length: 12 }, (_, m) => {
    const s = new Date(year, m, 1);
    return {
      key: s.toISOString(),
      axisLabel: MONTHS[m].charAt(0),
      full: `${MONTHS_LONG[m]} ${year}`,
      start: s.getTime(),
      end: new Date(year, m + 1, 1).getTime(),
      future: s.getTime() > nowMs,
    };
  });
  return { slots, title: String(year) };
}

function fillSlots(slots: Slot[], delivered: { t: number; o: Order }[]): Bucket[] {
  const out: Bucket[] = slots.map((s) => ({
    ...s,
    byFuel: zeroFuel(),
    litresByFuel: zeroFuel(),
    litres: 0,
    orders: 0,
    total: 0,
  }));
  if (!out.length) return out;
  const first = out[0].start;
  const last = out[out.length - 1].end;
  for (const { t, o } of delivered) {
    if (t < first || t >= last) continue;
    const b = out.find((x) => t >= x.start && t < x.end);
    if (!b) continue;
    const l = o.litresDelivered ?? o.quantity;
    b.byFuel[o.fuelType] += o.totalAmount;
    b.litresByFuel[o.fuelType] += l;
    b.total += o.totalAmount;
    b.litres += l;
    b.orders += 1;
  }
  return out;
}

/** Round a maximum up to a clean axis value: 1, 2, 2.5 or 5 times a power of ten */
function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return m * p;
}

function pct(now: number, before: number): number | null {
  if (!before) return null;
  return ((now - before) / before) * 100;
}

function Delta({ value, against }: { value: number | null; against: string }) {
  if (value == null || !isFinite(value)) return <Text style={styles.deltaNone}>No sales {against} to compare</Text>;
  if (Math.abs(value) < 0.5) return <Text style={styles.deltaNone}>Same as {against}</Text>;
  const up = value >= 0;
  const color = up ? Colors.primaryDark : Colors.error;
  return (
    <View style={styles.deltaRow}>
      <Feather name={up ? "arrow-up-right" : "arrow-down-right"} size={15} color={color} />
      <Text style={[styles.deltaText, { color }]}>
        {Math.abs(value).toFixed(0)}% {up ? "up" : "down"}
      </Text>
      <Text style={styles.deltaNone}>from {against}</Text>
    </View>
  );
}

function Column({
  bucket,
  scaleMax,
  index,
  animKey,
  dim,
  selected,
  onPress,
}: {
  bucket: Bucket;
  scaleMax: number;
  index: number;
  animKey: string;
  dim: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  const reduce = useReducedMotion();
  const grow = useSharedValue(reduce ? 1 : 0);

  // Bars grow up from the baseline each time the period changes
  useEffect(() => {
    if (reduce) {
      grow.value = 1;
      return;
    }
    grow.value = 0;
    grow.value = withDelay(index * 16, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }));
  }, [animKey, grow, index, reduce]);

  const growStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: grow.value }] }));
  const segments = FUEL_ORDER.map((f) => ({ f, h: (bucket.byFuel[f] / scaleMax) * PLOT_H })).filter((s) => s.h > 0);
  const topDown = [...segments].reverse();
  const parts = FUEL_ORDER.filter((f) => bucket.byFuel[f] > 0)
    .map((f) => `${f} ${jmd(bucket.byFuel[f])}`)
    .join(", ");

  return (
    <Pressable
      style={styles.slot}
      onPress={onPress}
      disabled={bucket.future}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: bucket.future }}
      accessibilityLabel={
        bucket.future
          ? `${bucket.full}: still to come`
          : `${bucket.full}: ${bucket.total ? jmd(bucket.total) : "no sales"}${parts ? `. ${parts}` : ""}`
      }
    >
      <Animated.View style={[styles.stack, { opacity: dim ? 0.35 : 1, transformOrigin: "bottom" }, growStyle]}>
        {topDown.map((s, i) => {
          const isTop = i === 0;
          return (
            <View
              key={s.f}
              style={{
                height: s.h,
                backgroundColor: FUEL_COLORS[s.f],
                borderTopLeftRadius: isTop ? 4 : 0,
                borderTopRightRadius: isTop ? 4 : 0,
                // 2px gap in the card colour between stacked fuels
                borderTopWidth: !isTop && s.h > 4 ? 2 : 0,
                borderTopColor: Colors.card,
              }}
            />
          );
        })}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Admin sales report, laid out like the phone's Screen Time page:
 * a Week / Month / Year switch, the average with a change from last period,
 * a stacked bar per day (or month) by fuel type with an average line,
 * a legend with values, an optional table, three summary tiles and top customers.
 * Tap a bar to see that day on its own.
 */
export function SalesReport({ orders, customers }: { orders: Order[]; customers: CustomerInfo[] }) {
  const [period, setPeriod] = useState<Period>("week");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const delivered = useMemo(
    () =>
      orders
        .filter((o) => o.status === "delivered")
        .map((o) => ({ t: new Date(o.deliveredAt || o.createdAt).getTime(), o })),
    [orders],
  );

  const view = useMemo(() => {
    const now = new Date();
    const { slots, title } = makeSlots(period, offset, now);
    const buckets = fillSlots(slots, delivered);
    const prev = fillSlots(makeSlots(period, offset - 1, now).slots, delivered);

    const elapsed = Math.max(1, buckets.filter((b) => !b.future).length);
    const prevCount = Math.max(1, prev.filter((b) => !b.future).length);
    const sum = (bs: Bucket[], k: "total" | "litres" | "orders") => bs.reduce((s, b) => s + b[k], 0);
    const total = sum(buckets, "total");
    const litres = sum(buckets, "litres");
    const count = sum(buckets, "orders");
    const prevTotal = sum(prev, "total");
    const prevLitres = sum(prev, "litres");
    const prevOrders = sum(prev, "orders");

    const average = total / elapsed;
    const prevAverage = prevTotal / prevCount;
    const peak = Math.max(...buckets.map((b) => b.total), average, 1);
    const scaleMax = niceMax(peak);

    const fuelTotals = FUEL_ORDER.map((f) => ({
      fuel: f,
      sales: buckets.reduce((s, b) => s + b.byFuel[f], 0),
      litres: buckets.reduce((s, b) => s + b.litresByFuel[f], 0),
    }));

    const byCustomer = new Map<string, { sales: number; orders: number; name: string }>();
    for (const { t, o } of delivered) {
      if (t < buckets[0].start || t >= buckets[buckets.length - 1].end) continue;
      const row = byCustomer.get(o.customerId) ?? { sales: 0, orders: 0, name: o.customerCompany || o.customerName };
      row.sales += o.totalAmount;
      row.orders += 1;
      byCustomer.set(o.customerId, row);
    }
    const nameOf = (id: string, fallback: string) => {
      const c = customers.find((x) => x.id === id);
      return c ? c.company || c.name : fallback;
    };
    const topCustomers = [...byCustomer.entries()]
      .map(([id, r]) => ({ id, ...r, name: nameOf(id, r.name) }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5);

    return {
      title,
      buckets,
      total,
      litres,
      count,
      average,
      scaleMax,
      fuelTotals,
      topCustomers,
      averageDelta: pct(average, prevAverage),
      ordersDelta: pct(count / elapsed, prevOrders / prevCount),
      litresDelta: pct(litres / elapsed, prevLitres / prevCount),
      orderValueDelta: count && prevOrders ? pct(total / count, prevTotal / prevOrders) : null,
    };
  }, [customers, delivered, offset, period]);

  const animKey = `${period}:${offset}`;
  const sel = selected != null ? view.buckets[selected] : null;
  const ticks = [0, view.scaleMax / 2, view.scaleMax];
  const avgY = (view.average / view.scaleMax) * PLOT_H;
  const legendRows = sel
    ? FUEL_ORDER.map((f) => ({ fuel: f, sales: sel.byFuel[f], litres: sel.litresByFuel[f] }))
    : view.fuelTotals;
  const maxCustomer = Math.max(1, ...view.topCustomers.map((c) => c.sales));

  const pickPeriod = (p: Period) => {
    setPeriod(p);
    setOffset(0);
    setSelected(null);
  };
  const shift = (by: number) => {
    setOffset((o) => Math.min(0, o + by));
    setSelected(null);
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.card}>
        <View style={styles.segment} accessibilityRole="tablist">
          {PERIODS.map((p) => {
            const on = p.key === period;
            return (
              <Pressable
                key={p.key}
                onPress={() => pickPeriod(p.key)}
                style={[styles.segmentBtn, on && styles.segmentOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{p.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.navRow}>
          <Pressable
            onPress={() => shift(-1)}
            style={styles.navBtn}
            accessibilityRole="button"
            accessibilityLabel="Previous period"
          >
            <Feather name="chevron-left" size={22} color={Colors.text} />
          </Pressable>
          <Text style={styles.navTitle}>{view.title}</Text>
          <Pressable
            onPress={() => shift(1)}
            disabled={offset === 0}
            style={[styles.navBtn, offset === 0 && { opacity: 0.3 }]}
            accessibilityRole="button"
            accessibilityLabel="Next period"
            accessibilityState={{ disabled: offset === 0 }}
          >
            <Feather name="chevron-right" size={22} color={Colors.text} />
          </Pressable>
        </View>

        <View accessibilityLiveRegion="polite">
          <Text style={styles.heroLabel}>
            {sel ? sel.full : period === "year" ? "Monthly average sales" : "Daily average sales"}
          </Text>
          <Text style={[display(34), styles.hero]} numberOfLines={1}>
            {jmd(sel ? sel.total : view.average)}
          </Text>
          {sel ? (
            <Text style={styles.deltaNone}>
              {sel.orders} {sel.orders === 1 ? "delivery" : "deliveries"}, {litresText(sel.litres)}
            </Text>
          ) : (
            <Delta value={view.averageDelta} against={LAST[period]} />
          )}
        </View>

        <View style={styles.chartRow}>
          <View style={{ flex: 1 }}>
            <View style={{ height: PLOT_H }}>
              {ticks.map((t, i) => (
                <View
                  key={t}
                  style={[styles.grid, { bottom: (t / view.scaleMax) * PLOT_H }, i === 0 && styles.baseline]}
                />
              ))}
              {view.average > 0 && !sel ? (
                <View style={[styles.avgLine, { bottom: avgY }]}>
                  {Array.from({ length: 40 }).map((_, i) => (
                    <View key={i} style={styles.avgDash} />
                  ))}
                </View>
              ) : null}
              <View style={styles.columns}>
                {view.buckets.map((b, i) => (
                  <Column
                    key={b.key}
                    bucket={b}
                    index={i}
                    scaleMax={view.scaleMax}
                    animKey={animKey}
                    dim={selected != null && selected !== i}
                    selected={selected === i}
                    onPress={() => setSelected((s) => (s === i ? null : i))}
                  />
                ))}
              </View>
              {view.total === 0 ? (
                <View style={styles.emptyPlot}>
                  <Text style={styles.deltaNone}>No deliveries in this period</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.xLabels}>
              {view.buckets.map((b, i) =>
                b.axisLabel ? (
                  <Text
                    key={b.key}
                    style={[styles.xLabel, { left: `${((i + 0.5) / view.buckets.length) * 100}%` }]}
                    numberOfLines={1}
                  >
                    {b.axisLabel}
                  </Text>
                ) : null,
              )}
            </View>
          </View>
          <View style={styles.yAxis}>
            {ticks.map((t) => {
              const y = (t / view.scaleMax) * PLOT_H;
              const nearAvg = view.average > 0 && !sel && Math.abs(y - avgY) < 14;
              return nearAvg ? null : (
                <Text key={t} style={[styles.yLabel, { bottom: y - 8 }]}>
                  {compact(t)}
                </Text>
              );
            })}
            {view.average > 0 && !sel ? (
              <Text style={[styles.yLabel, styles.avgLabel, { bottom: avgY - 8 }]}>avg</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.legend}>
          {legendRows.map((r) => (
            <View key={r.fuel} style={styles.legendRow}>
              <View style={[styles.swatch, { backgroundColor: FUEL_COLORS[r.fuel] }]} />
              <Text style={styles.legendName}>{r.fuel}</Text>
              <Text style={styles.legendLitres}>{litresText(r.litres)}</Text>
              <Text style={styles.legendValue}>{jmdShort(r.sales)}</Text>
            </View>
          ))}
        </View>

        <Pressable onPress={() => setShowTable((v) => !v)} style={styles.tableToggle} accessibilityRole="button">
          <Feather name={showTable ? "chevron-up" : "list"} size={18} color={Colors.primary} />
          <Text style={styles.link}>{showTable ? "Hide the table" : "Show as a table"}</Text>
        </Pressable>
        {showTable ? (
          <View style={styles.table}>
            <View style={[styles.tableRow, styles.tableHead]}>
              <Text style={[styles.cellWide, styles.headText]}>{period === "year" ? "Month" : "Day"}</Text>
              <Text style={[styles.cell, styles.headText]}>Orders</Text>
              <Text style={[styles.cell, styles.headText]}>Litres</Text>
              <Text style={[styles.cellMoney, styles.headText]}>Sales</Text>
            </View>
            {view.buckets
              .filter((b) => !b.future)
              .map((b) => (
                <View key={b.key} style={styles.tableRow}>
                  <Text style={styles.cellWide}>{b.full}</Text>
                  <Text style={styles.cell}>{b.orders}</Text>
                  <Text style={styles.cell}>{b.litres ? compact(b.litres) : "0"}</Text>
                  <Text style={styles.cellMoney}>{b.total ? compact(b.total) : "0"}</Text>
                </View>
              ))}
          </View>
        ) : null}
      </View>

      <View style={styles.tiles}>
        {[
          { label: "Deliveries", value: String(view.count), delta: view.ordersDelta },
          { label: "Litres", value: litresText(view.litres), delta: view.litresDelta },
          {
            label: "Average order",
            value: view.count ? jmdShort(view.total / view.count) : "None",
            delta: view.orderValueDelta,
          },
        ].map((t) => (
          <View key={t.label} style={styles.tile}>
            <Text style={styles.tileLabel}>{t.label}</Text>
            <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
              {t.value}
            </Text>
            {t.delta != null && isFinite(t.delta) && Math.abs(t.delta) < 0.5 ? (
              <Text style={styles.tileDeltaNone}>No change</Text>
            ) : t.delta == null || !isFinite(t.delta) ? (
              <Text style={styles.tileDeltaNone}>No earlier data</Text>
            ) : (
              <View style={styles.deltaRow}>
                <Feather
                  name={t.delta >= 0 ? "arrow-up-right" : "arrow-down-right"}
                  size={14}
                  color={t.delta >= 0 ? Colors.primaryDark : Colors.error}
                />
                <Text style={[styles.tileDelta, { color: t.delta >= 0 ? Colors.primaryDark : Colors.error }]}>
                  {Math.abs(t.delta).toFixed(0)}%
                </Text>
              </View>
            )}
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Top customers</Text>
        <Text style={styles.cardSub}>{view.title}, by delivered sales</Text>
        {view.topCustomers.length === 0 ? (
          <Text style={[styles.deltaNone, { marginTop: 8 }]}>No deliveries in this period</Text>
        ) : (
          view.topCustomers.map((c) => (
            <View
              key={c.id}
              style={styles.custRow}
              accessible
              accessibilityLabel={`${c.name}: ${jmd(c.sales)}, ${c.orders} deliveries`}
            >
              <View style={styles.custTop}>
                <Text style={styles.custName} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={styles.custValue}>{jmd(c.sales)}</Text>
              </View>
              <View style={styles.custTrack}>
                <View style={[styles.custFill, { width: `${Math.max(2, (c.sales / maxCustomer) * 100)}%` }]} />
              </View>
              <Text style={styles.custSub}>
                {c.orders} {c.orders === 1 ? "delivery" : "deliveries"}
              </Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 14,
  },
  segment: {
    flexDirection: "row",
    gap: 4,
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 4,
  },
  segmentBtn: { flex: 1, height: 40, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  segmentOn: { backgroundColor: Colors.ink },
  segmentText: { fontFamily: Fonts.semibold, fontSize: 15, color: Colors.text },
  segmentTextOn: { color: Colors.white },
  navRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  navBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  navTitle: { fontFamily: Fonts.semibold, fontSize: 16, color: Colors.text },
  heroLabel: { fontFamily: Fonts.medium, fontSize: 14, color: Colors.textMuted },
  hero: { color: Colors.text, marginTop: 4, marginBottom: 6 },
  deltaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  deltaText: { fontFamily: Fonts.semibold, fontSize: 14 },
  deltaNone: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.textMuted },
  chartRow: { flexDirection: "row", gap: 6, marginTop: 4 },
  grid: { position: "absolute", left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: CHART.grid },
  baseline: { height: 1, backgroundColor: CHART.baseline },
  avgLine: { position: "absolute", left: 0, right: 0, height: 2, flexDirection: "row", gap: 4, overflow: "hidden" },
  avgDash: { width: 6, height: 2, borderRadius: 1, backgroundColor: CHART.average },
  columns: { ...StyleSheet.absoluteFillObject, flexDirection: "row", alignItems: "flex-end" },
  slot: { flex: 1, height: PLOT_H, alignItems: "center", justifyContent: "flex-end" },
  stack: { width: "62%", maxWidth: 24, minWidth: 3, justifyContent: "flex-end" },
  emptyPlot: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  xLabels: { height: 18, marginTop: 6 },
  // Each label is centred under its bar and wide enough for "Mon" or "22", so it never clips
  xLabel: {
    position: "absolute",
    width: 40,
    marginLeft: -20,
    textAlign: "center",
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textMuted,
  },
  yAxis: { width: 40, height: PLOT_H },
  yLabel: {
    position: "absolute",
    left: 0,
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  avgLabel: { fontFamily: Fonts.semibold, color: Colors.text },
  legend: { gap: 10, paddingTop: 4 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legendName: { flex: 1, fontFamily: Fonts.medium, fontSize: 15, color: Colors.text },
  legendLitres: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.textMuted, fontVariant: ["tabular-nums"] },
  legendValue: {
    minWidth: 104,
    textAlign: "right",
    fontFamily: Fonts.semibold,
    fontSize: 15,
    color: Colors.text,
    fontVariant: ["tabular-nums"],
  },
  tableToggle: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  link: { fontFamily: Fonts.semibold, fontSize: 15, color: Colors.primary },
  table: { borderTopWidth: 1, borderTopColor: Colors.divider },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  tableHead: { paddingVertical: 6 },
  headText: { fontFamily: Fonts.semibold, color: Colors.textMuted },
  cellWide: { flex: 1.6, fontFamily: Fonts.regular, fontSize: 14, color: Colors.text },
  cell: {
    flex: 1,
    textAlign: "right",
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.text,
    fontVariant: ["tabular-nums"],
  },
  cellMoney: {
    flex: 1.1,
    textAlign: "right",
    fontFamily: Fonts.semibold,
    fontSize: 14,
    color: Colors.text,
    fontVariant: ["tabular-nums"],
  },
  tiles: { flexDirection: "row", gap: 8 },
  tile: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    gap: 4,
  },
  tileLabel: { fontFamily: Fonts.medium, fontSize: 13, color: Colors.textMuted },
  tileValue: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.text },
  tileDelta: { fontFamily: Fonts.semibold, fontSize: 13 },
  tileDeltaNone: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted },
  cardTitle: { fontFamily: Fonts.bold, fontSize: 17, color: Colors.text },
  cardSub: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.textMuted, marginTop: -10 },
  custRow: { gap: 6 },
  custTop: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  custName: { flex: 1, fontFamily: Fonts.semibold, fontSize: 15, color: Colors.text },
  custValue: { fontFamily: Fonts.semibold, fontSize: 15, color: Colors.text, fontVariant: ["tabular-nums"] },
  custTrack: { height: 8, borderRadius: 4, backgroundColor: CHART.track, overflow: "hidden" },
  custFill: { height: 8, borderRadius: 4, backgroundColor: CHART.single },
  custSub: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted },
});
