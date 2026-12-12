import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { FuelChip } from "@/components/ui/FuelTag";
import { InfoRow, ListRow, Section, Segmented, TopBar, list } from "@/components/ui/List";
import { slotText, waitingText } from "@/components/ui/QueueRow";
import Colors from "@/constants/colors";
import { jamaicaToday, TANK_CAPACITY_LITRES } from "@/constants/delivery";
import { Fonts, litres, money } from "@/constants/type";
import { FuelType, Invoice, Order, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const FUELS: FuelType[] = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"];
const fuelName = (f: FuelType) => (f === "Diesel" ? "Diesel (ADO)" : f);

type Period = "week" | "month" | "year";
const PERIODS: { value: Period; label: string }[] = [
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "year", label: "This year" },
];
const PREV_LABEL: Record<Period, string> = { week: "Last week", month: "Last month", year: "Last year" };

function jamaicaDay(iso?: string) {
  return iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Jamaica" }) : "";
}

function isOverdue(inv: Invoice) {
  return inv.status === "overdue" || (inv.status === "unpaid" && new Date(inv.dueDate).getTime() < Date.now());
}

/** Start of this period (back = 0) or of an earlier one (back = 1, 2...) */
function periodStart(p: Period, back: number): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (p === "week") {
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * back);
  } else if (p === "month") {
    d.setDate(1);
    d.setMonth(d.getMonth() - back);
  } else {
    d.setMonth(0, 1);
    d.setFullYear(d.getFullYear() - back);
  }
  return d.getTime();
}

function totals(orders: Order[]) {
  return {
    sales: orders.reduce((s, o) => s + o.totalAmount, 0),
    litres: orders.reduce((s, o) => s + (o.litresDelivered ?? o.quantity), 0),
    count: orders.length,
  };
}

function Chevron() {
  return <Feather name="chevron-right" size={18} color={Colors.textMuted} />;
}

export default function AdminOverview() {
  const { allOrders, allInvoices, inventory } = useApp();
  const { allCustomers } = useAuth();
  const [period, setPeriod] = useState<Period>("week");

  const today = jamaicaToday();
  const pending = allOrders.filter((o) => o.status === "pending").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const onRoad = allOrders.filter((o) => o.status === "in_transit");
  const booked = allOrders.filter((o) => o.status === "confirmed");
  const deliveredToday = allOrders.filter((o) => o.status === "delivered" && jamaicaDay(o.deliveredAt) === today);
  const litresToday = deliveredToday.reduce((s, o) => s + (o.litresDelivered ?? o.quantity), 0);

  const open = allInvoices.filter((i) => i.status === "unpaid" || i.status === "overdue");
  const owed = open.reduce((s, i) => s + i.totalAmount, 0);
  const overdue = open.filter(isOverdue);
  const overdueAmount = overdue.reduce((s, i) => s + i.totalAmount, 0);
  const low = inventory.filter((i) => i.stockLitres <= i.lowStockThreshold);

  const sales = useMemo(() => {
    const delivered = allOrders.filter((o) => o.status === "delivered");
    const at = (o: Order) => new Date(o.deliveredAt || o.createdAt).getTime();
    const start = periodStart(period, 0);
    const prevStart = periodStart(period, 1);
    const now = delivered.filter((o) => at(o) >= start);
    const before = delivered.filter((o) => at(o) >= prevStart && at(o) < start);

    const byFuel = FUELS.map((f) => ({ fuel: f, ...totals(now.filter((o) => o.fuelType === f)) })).filter((r) => r.count);

    const byClient = new Map<string, Order[]>();
    const byParish = new Map<string, Order[]>();
    for (const o of now) {
      byClient.set(o.customerId, [...(byClient.get(o.customerId) ?? []), o]);
      const parish = o.parish || o.deliveryAddress.split(",").pop()?.trim() || "Other";
      byParish.set(parish, [...(byParish.get(parish) ?? []), o]);
    }
    const nameOf = (id: string, o: Order) => {
      const c = allCustomers.find((x) => x.id === id);
      return c ? c.company || c.name : o.customerCompany || o.customerName;
    };
    const clients = [...byClient.entries()]
      .map(([id, os]) => ({ id, name: nameOf(id, os[0]), ...totals(os) }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5);
    const parishes = [...byParish.entries()]
      .map(([name, os]) => ({ name, ...totals(os) }))
      .sort((a, b) => b.litres - a.litres);

    return { now: totals(now), before: totals(before), byFuel, clients, parishes };
  }, [allOrders, allCustomers, period]);

  const nothingWaiting = !pending.length && !overdue.length && !low.length;

  return (
    <View style={styles.container}>
      <TopBar title="Overview" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Section title="Needs attention" style={{ marginTop: -12 }}>
          {nothingWaiting ? (
            <ListRow first>
              <Feather name="check-circle" size={20} color={Colors.primary} style={list.rowIcon} />
              <Text style={[list.rowTitle, { flex: 1 }]}>Nothing waiting</Text>
            </ListRow>
          ) : null}
          {pending.length ? (
            <ListRow first onPress={() => router.push("/(admin)/orders")} label="Open orders to confirm">
              <Feather name="inbox" size={20} color={Colors.accent} style={list.rowIcon} />
              <View style={list.rowBody}>
                <Text style={list.rowTitle}>
                  {pending.length} {pending.length === 1 ? "order" : "orders"} to confirm
                </Text>
                <Text style={list.rowSub}>Oldest waiting {waitingText(pending[0].createdAt)}</Text>
              </View>
              <Chevron />
            </ListRow>
          ) : null}
          {overdue.length ? (
            <ListRow first={!pending.length} onPress={() => router.push("/(admin)/bills")} label="Open overdue bills">
              <Feather name="alert-circle" size={20} color={Colors.error} style={list.rowIcon} />
              <View style={list.rowBody}>
                <Text style={list.rowTitle}>
                  {overdue.length} {overdue.length === 1 ? "bill" : "bills"} overdue
                </Text>
                <Text style={list.rowSub} numberOfLines={1}>
                  {overdue.length === 1 ? overdue[0].billTo : "Call to collect"}
                </Text>
              </View>
              <Text style={[list.amount, { color: Colors.error }]}>{money(overdueAmount)}</Text>
              <Chevron />
            </ListRow>
          ) : null}
          {low.length ? (
            <ListRow first={!pending.length && !overdue.length} onPress={() => router.push("/(admin)/inventory")} label="Open stock">
              <Feather name="droplet" size={20} color={Colors.error} style={list.rowIcon} />
              <View style={list.rowBody}>
                <Text style={list.rowTitle}>
                  {low.length} {low.length === 1 ? "fuel" : "fuels"} low on stock
                </Text>
                <Text style={list.rowSub} numberOfLines={1}>
                  {low.map((i) => i.fuelType).join(", ")}
                </Text>
              </View>
              <Chevron />
            </ListRow>
          ) : null}
        </Section>

        {pending.length ? (
          <Section title="To confirm">
            {pending.slice(0, 3).map((o, i) => (
              <ListRow key={o.id} first={i === 0} onPress={() => router.push(`/order/${o.id}`)} label={`Open order ${o.orderNumber}`}>
                <FuelChip fuel={o.fuelType} size={36} />
                <View style={list.rowBody}>
                  <Text style={list.rowTitle} numberOfLines={1}>
                    {o.customerCompany || o.customerName}
                  </Text>
                  <Text style={list.rowSub} numberOfLines={1}>
                    {litres(o.quantity)} L · {slotText(o)}
                  </Text>
                </View>
                <Text style={list.amount}>{money(o.totalAmount)}</Text>
              </ListRow>
            ))}
          </Section>
        ) : null}

        <Section title="Today">
          <InfoRow first label="On the road" value={`${onRoad.length} · ${booked.length} booked ahead`} />
          <InfoRow label="Delivered today" value={`${deliveredToday.length} · ${litres(litresToday)} L`} />
          <InfoRow label={`Owed to us (${open.length} bills)`} value={`JMD ${money(owed)}`} />
        </Section>

        <Section title="Stock">
          {FUELS.map((f, i) => {
            const item = inventory.find((x) => x.fuelType === f);
            const stock = item?.stockLitres ?? 0;
            const cap = TANK_CAPACITY_LITRES[f] ?? 10000;
            const isLow = !item || stock <= item.lowStockThreshold;
            return (
              <ListRow key={f} first={i === 0} dense onPress={() => router.push("/(admin)/inventory")} label={`${f} stock`}>
                <FuelChip fuel={f} size={30} />
                <Text style={[list.rowTitle, { flex: 1 }]}>{fuelName(f)}</Text>
                <Text style={[list.amount, isLow && { color: Colors.error }]}>{stock > 0 ? `${litres(stock)} L` : "Empty"}</Text>
                <Text style={styles.pct}>{Math.round((Math.min(stock, cap) / cap) * 100)}%</Text>
              </ListRow>
            );
          })}
        </Section>

        <View style={{ marginTop: 28 }}>
          <Segmented options={PERIODS} value={period} onChange={setPeriod} />
        </View>
        <Section
          title="Sales"
          footnote={`${PREV_LABEL[period]}: JMD ${money(sales.before.sales)} from ${sales.before.count} deliveries. Counts delivered orders only.`}
          style={{ marginTop: -14 }}
        >
          <InfoRow first label="Sales" value={`JMD ${money(sales.now.sales)}`} bold />
          <InfoRow label="Deliveries" value={String(sales.now.count)} />
          <InfoRow label="Litres" value={`${litres(sales.now.litres)} L`} />
        </Section>

        {sales.byFuel.length ? (
          <Section title="By fuel">
            {sales.byFuel.map((r, i) => (
              <ListRow key={r.fuel} first={i === 0} dense>
                <FuelChip fuel={r.fuel} size={30} />
                <View style={list.rowBody}>
                  <Text style={list.rowTitle}>{fuelName(r.fuel)}</Text>
                  <Text style={list.rowSub}>
                    {r.count} {r.count === 1 ? "drop" : "drops"} · {litres(r.litres)} L
                  </Text>
                </View>
                <Text style={list.amount}>{money(r.sales)}</Text>
              </ListRow>
            ))}
          </Section>
        ) : null}

        {sales.clients.length ? (
          <Section title="Top clients">
            {sales.clients.map((c, i) => (
              <ListRow key={c.id} first={i === 0} dense>
                <View style={list.rowBody}>
                  <Text style={list.rowTitle} numberOfLines={1}>
                    {c.name}
                  </Text>
                  <Text style={list.rowSub}>
                    {c.count} {c.count === 1 ? "delivery" : "deliveries"}
                  </Text>
                </View>
                <Text style={list.amount}>{money(c.sales)}</Text>
              </ListRow>
            ))}
          </Section>
        ) : null}

        {sales.parishes.length ? (
          <Section title="By parish">
            {sales.parishes.map((p, i) => (
              <ListRow key={p.name} first={i === 0} dense>
                <View style={list.rowBody}>
                  <Text style={list.rowTitle}>{p.name}</Text>
                  <Text style={list.rowSub}>
                    {p.count} {p.count === 1 ? "drop" : "drops"} · {litres(p.litres)} L
                  </Text>
                </View>
                <Text style={list.amount}>{money(p.sales)}</Text>
              </ListRow>
            ))}
          </Section>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 120 },
  pct: { width: 44, textAlign: "right", fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted, fontVariant: ["tabular-nums"] },
});
