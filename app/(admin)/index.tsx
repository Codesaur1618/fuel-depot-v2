import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SalesReport } from "@/components/charts/SalesReport";
import { DayHeader } from "@/components/ui/DayHeader";
import { DepotTankRow } from "@/components/ui/DepotTank";
import { FuelChip } from "@/components/ui/FuelTag";
import { QueueRow } from "@/components/ui/QueueRow";
import Colors, { Radius, Shadow } from "@/constants/colors";
import { compact } from "@/constants/charts";
import { jamaicaToday } from "@/constants/delivery";
import { JAMAICA_PARISHES } from "@/constants/jamaica";
import { display, Fonts, litres, money } from "@/constants/type";
import { FuelType, Invoice, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const PARISHES = ["All", ...JAMAICA_PARISHES];
const FUELS: FuelType[] = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"];

function jamaicaDay(iso?: string) {
  return iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Jamaica" }) : "";
}

function isOverdue(inv: Invoice) {
  return inv.status === "overdue" || (inv.status === "unpaid" && new Date(inv.dueDate).getTime() < Date.now());
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <View style={[styles.tile, Shadow.card]}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={[display(26), { color: tone ?? Colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      {sub ? <Text style={styles.tileSub}>{sub}</Text> : null}
    </View>
  );
}

export default function AdminDashboard() {
  const { allOrders, allInvoices, inventory } = useApp();
  const { user, allCustomers } = useAuth();
  const [parishFilter, setParishFilter] = useState("All");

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

  const filteredOrders =
    parishFilter === "All"
      ? allOrders
      : allOrders.filter((o) => o.parish === parishFilter || o.deliveryAddress.toLowerCase().includes(parishFilter.toLowerCase()));
  const fuelBreakdown = FUELS.map((ft) => {
    const done = filteredOrders.filter((o) => o.fuelType === ft && o.status === "delivered");
    return {
      fuelType: ft,
      count: done.length,
      litres: done.reduce((s, o) => s + (o.litresDelivered ?? o.quantity), 0),
      revenue: done.reduce((s, o) => s + o.totalAmount, 0),
    };
  });
  const maxLitres = Math.max(1, ...fuelBreakdown.map((f) => f.litres));

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
      <DayHeader
        name={user?.name?.split(" ")[0]}
        line="The Fuel Depot, Kingston"
        right={
          <View style={styles.rolePill}>
            <Feather name="shield" size={14} color={Colors.admin} />
            <Text style={styles.roleText}>Admin</Text>
          </View>
        }
      />

      <View style={styles.content}>
        {/* Queue: what needs a decision now */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>
              {pending.length ? `${pending.length} ${pending.length === 1 ? "order" : "orders"} to confirm` : "Nothing to confirm"}
            </Text>
            <Pressable onPress={() => router.push("/(admin)/orders")} hitSlop={10} accessibilityRole="link">
              <Text style={styles.link}>All orders</Text>
            </Pressable>
          </View>
          {pending.length ? (
            pending.slice(0, 3).map((o) => (
              <QueueRow key={o.id} order={o} action="Review and assign driver" onAction={() => router.push("/(admin)/orders")} />
            ))
          ) : (
            <View style={[styles.calm, Shadow.card]}>
              <Feather name="check-circle" size={22} color={Colors.primary} />
              <Text style={styles.calmText}>Every order has a driver. New ones land here.</Text>
            </View>
          )}
        </View>

        {/* Today */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Today</Text>
          <View style={styles.tiles}>
            <Tile label="On the road" value={String(onRoad.length)} sub={`${booked.length} booked ahead`} tone={onRoad.length ? Colors.driver : undefined} />
            <Tile label="Delivered" value={String(deliveredToday.length)} sub={`${litres(litresToday)} litres out`} tone={Colors.primary} />
            <Tile label="Owed to us" value={compact(owed)} sub={`JMD · ${open.length} bills`} />
            <Tile
              label="Overdue"
              value={overdue.length ? compact(overdueAmount) : "0"}
              sub={overdue.length ? `JMD · ${overdue.length} ${overdue.length === 1 ? "bill" : "bills"}` : "Nothing late"}
              tone={overdue.length ? Colors.error : undefined}
            />
          </View>
          {overdue.length ? (
            <Pressable
              onPress={() => router.push("/(admin)/bills")}
              style={({ pressed }) => [styles.overdueBar, pressed && { opacity: 0.85 }]}
              accessibilityRole="button"
            >
              <Feather name="alert-triangle" size={18} color={Colors.error} />
              <Text style={styles.overdueText}>
                Chase {overdue[0].billTo}: JMD {money(overdue[0].totalAmount)} was due {new Date(overdue[0].dueDate).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </Text>
              <Feather name="chevron-right" size={18} color={Colors.error} />
            </Pressable>
          ) : null}
        </View>

        <DepotTankRow inventory={inventory} href="/(admin)/inventory" />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sales</Text>
          <SalesReport orders={allOrders} customers={allCustomers} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Delivered by parish</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.parishScroll} contentContainerStyle={styles.parishRow}>
            {PARISHES.map((p) => (
              <Pressable
                key={p}
                style={[styles.parishTab, parishFilter === p && styles.parishTabActive]}
                onPress={() => setParishFilter(p)}
                accessibilityRole="button"
                accessibilityState={{ selected: parishFilter === p }}
              >
                <Text style={[styles.parishTabText, parishFilter === p && styles.parishTabTextActive]}>{p}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={[styles.fuelCard, Shadow.card]}>
            {fuelBreakdown.every((f) => f.count === 0) ? (
              <Text style={styles.empty}>No deliveries to {parishFilter} yet.</Text>
            ) : (
              fuelBreakdown.map((fb) => (
                <View key={fb.fuelType} style={styles.fuelRow}>
                  <FuelChip fuel={fb.fuelType} size={32} />
                  <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                    <View style={styles.fuelTop}>
                      <Text style={styles.fuelName}>{fb.fuelType === "Diesel" ? "Diesel (ADO)" : fb.fuelType}</Text>
                      <Text style={styles.fuelLitres}>{litres(fb.litres)} L</Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${(fb.litres / maxLitres) * 100}%` }]} />
                    </View>
                    <Text style={styles.fuelSub}>
                      {fb.count} drops{fb.revenue > 0 ? ` · JMD ${compact(fb.revenue)}` : ""}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, gap: 26, marginTop: -6 },
  section: { gap: 12 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 },
  sectionTitle: { fontSize: 19, fontFamily: Fonts.bold, color: Colors.text, paddingHorizontal: 4 },
  link: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.primary },
  rolePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  roleText: { fontSize: 14, fontFamily: Fonts.bold, color: Colors.admin },
  calm: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.card, borderRadius: Radius.lg, padding: 16 },
  calmText: { flex: 1, fontSize: 15, fontFamily: Fonts.medium, color: Colors.text },

  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { width: "46%", flexGrow: 1, backgroundColor: Colors.card, borderRadius: Radius.lg, padding: 14, gap: 2 },
  tileLabel: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.textMuted, textTransform: "uppercase", letterSpacing: 0.5 },
  tileSub: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.textMuted },
  overdueBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.errorTint,
    borderRadius: Radius.md,
    padding: 14,
  },
  overdueText: { flex: 1, fontSize: 14, fontFamily: Fonts.medium, color: Colors.error },

  parishScroll: { marginHorizontal: -16 },
  parishRow: { gap: 8, paddingHorizontal: 16 },
  parishTab: {
    paddingHorizontal: 16,
    minHeight: 42,
    borderRadius: 999,
    justifyContent: "center",
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  parishTabActive: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  parishTabText: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium },
  parishTabTextActive: { color: Colors.white, fontFamily: Fonts.semibold },
  fuelCard: { backgroundColor: Colors.card, borderRadius: Radius.lg, padding: 16, gap: 16 },
  fuelRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  fuelTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  fuelName: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text },
  fuelLitres: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.text },
  fuelSub: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.textMuted },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: Colors.neutralTint, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 4, backgroundColor: Colors.ink },
  empty: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.textMuted, textAlign: "center", paddingVertical: 12 },
});
