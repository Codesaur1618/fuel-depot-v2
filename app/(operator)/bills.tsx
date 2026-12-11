import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmptyState } from "@/components/ui/EmptyState";
import Colors, { Shadow } from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { useApp, Invoice } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const OP_ACCENT = Colors.operator;

function formatCurrency(n: number) {
  return `JMD ${n.toLocaleString("en-JM", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-JM", { month: "short", day: "numeric", year: "numeric" });
}

const STATUS_FILTERS: { label: string; value: Invoice["status"] | "all" }[] = [
  { label: "All", value: "all" },
  { label: "Unpaid", value: "unpaid" },
  { label: "Overdue", value: "overdue" },
  { label: "Paid", value: "paid" },
];

const STATUS_COLORS: Record<string, string> = {
  unpaid: Colors.accent, overdue: Colors.error, paid: Colors.primary,
};

function InvoiceCard({ invoice }: { invoice: Invoice & { effectiveStatus: string } }) {
  const { allOrders } = useApp();
  const order = allOrders.find((o) => o.id === invoice.orderId);
  const sc = STATUS_COLORS[invoice.effectiveStatus] || Colors.textMuted;

  return (
    <Pressable style={({ pressed }) => [styles.card, invoice.effectiveStatus === "overdue" && styles.cardOverdue, pressed && { opacity: 0.8 }]} onPress={() => router.push(`/invoice/${invoice.id}`)}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.invNum}>{invoice.invoiceNumber}</Text>
          <Text style={styles.billTo}>{invoice.billTo}</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: sc + "1F" }]}>
          <Text style={[styles.badgeText, { color: sc }]}>{invoice.effectiveStatus.charAt(0).toUpperCase() + invoice.effectiveStatus.slice(1)}</Text>
        </View>
      </View>
      <View style={styles.meta}>
        <View style={styles.metaItem}><Feather name="calendar" size={15} color={Colors.textMuted} /><Text style={styles.metaText}>Issued {formatDate(invoice.date)}</Text></View>
        {invoice.status !== "paid" && <View style={styles.metaItem}><Feather name="clock" size={15} color={invoice.effectiveStatus === "overdue" ? Colors.error : Colors.textMuted} /><Text style={[styles.metaText, invoice.effectiveStatus === "overdue" && { color: Colors.error }]}>Due {formatDate(invoice.dueDate)}</Text></View>}
        {order && <View style={styles.metaItem}><Feather name="droplet" size={15} color={Colors.textMuted} /><Text style={styles.metaText}>{order.fuelType} · {order.quantity.toFixed(0)}L</Text></View>}
      </View>
      <View style={styles.cardBottom}>
        <Text style={styles.amount}>{formatCurrency(invoice.totalAmount)}</Text>
        <View style={styles.cardActions}>
          {invoice.status !== "paid" && invoice.status !== "voided" && invoice.status !== "draft" && (
            <Pressable style={({ pressed }) => [styles.payBtn, pressed && { opacity: 0.75 }]} onPress={(e) => { e.stopPropagation(); router.push(`/invoice/${invoice.id}`); }}>
              <Feather name="check" size={15} color={Colors.white} />
              <Text style={styles.payBtnText}>Record payment</Text>
            </Pressable>
          )}
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </View>
      </View>
    </Pressable>
  );
}

export default function OperatorBillsScreen() {
  const insets = useSafeAreaInsets();
  const { allInvoices } = useApp();
  const [filter, setFilter] = useState<Invoice["status"] | "all">("all");
  const topPad = insets.top + 16;
  const now = new Date();

  const visible = allInvoices.filter((i) => i.status !== "draft" && i.status !== "voided");
  const enriched = visible.map((inv) => ({
    ...inv,
    effectiveStatus: inv.status === "unpaid" && new Date(inv.dueDate) < now ? "overdue" : inv.status,
  }));

  const filtered = filter === "all" ? enriched : enriched.filter((i) => i.effectiveStatus === filter);
  const totalUnpaid = visible.filter((i) => i.status === "unpaid" || i.status === "overdue").reduce((s, i) => s + i.totalAmount, 0);
  const paidTotal = visible.filter((i) => i.status === "paid").reduce((s, i) => s + i.totalAmount, 0);
  const overdueCount = enriched.filter((i) => i.effectiveStatus === "overdue").length;

  return (
    <View style={styles.container}>
      <FlatList
        data={filtered}
        keyExtractor={(i) => i.id}
        contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <Text style={styles.title}>Bills and invoices</Text>
            <View style={styles.summaryRow}>
              <View style={styles.summaryCard}>
                <Feather name="alert-circle" size={18} color={Colors.error} />
                <Text style={styles.summaryVal}>{formatCurrency(totalUnpaid)}</Text>
                <Text style={styles.summaryLbl}>Outstanding</Text>
              </View>
              <View style={styles.summaryCard}>
                <Feather name="check-circle" size={18} color={Colors.primary} />
                <Text style={[styles.summaryVal, { color: Colors.primary }]}>{formatCurrency(paidTotal)}</Text>
                <Text style={styles.summaryLbl}>Collected</Text>
              </View>
            </View>
            {overdueCount > 0 && (
              <View style={styles.overdueAlert}>
                <Feather name="alert-triangle" size={16} color={Colors.error} />
                <Text style={styles.overdueText}>{overdueCount} invoice{overdueCount > 1 ? "s" : ""} overdue</Text>
              </View>
            )}
            <View style={styles.filterRow}>
              {STATUS_FILTERS.map((f) => (
                <Pressable key={f.value} style={[styles.filterTab, filter === f.value && { backgroundColor: Colors.ink, borderColor: Colors.ink }]} onPress={() => setFilter(f.value)}>
                  <Text style={[styles.filterTabText, filter === f.value && { color: Colors.white, fontFamily: Fonts.semibold }]}>{f.label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        }
        renderItem={({ item }) => <InvoiceCard invoice={item} />}
        ListEmptyComponent={
          <EmptyState icon="file-text" title="No bills here" subtitle="A bill is made when an order is confirmed. Try another filter or clear the search." />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  title: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 16 },
  summaryRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  summaryCard: { flex: 1, backgroundColor: Colors.card, borderRadius: 16, padding: 14, alignItems: "center", gap: 6, ...Shadow.card },
  summaryVal: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.text, textAlign: "center" },
  summaryLbl: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.medium },
  overdueAlert: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: Colors.errorTint, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: Colors.error + "40", marginBottom: 12 },
  overdueText: { fontSize: 15, color: Colors.error, fontFamily: Fonts.semibold },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 16, flexWrap: "wrap" },
  filterTab: { paddingHorizontal: 16, paddingVertical: 10, minHeight: 44, justifyContent: "center", borderRadius: 999, backgroundColor: Colors.card, borderWidth: 1.5, borderColor: Colors.border },
  filterTabText: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium },
  card: { backgroundColor: Colors.card, borderRadius: 20, padding: 16, marginBottom: 12, ...Shadow.card },
  cardOverdue: { borderLeftWidth: 4, borderLeftColor: Colors.error },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 10 },
  invNum: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  billTo: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  badge: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  badgeText: { fontSize: 13, fontFamily: Fonts.bold },
  meta: { flexDirection: "row", gap: 14, flexWrap: "wrap", marginBottom: 12 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  cardBottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: Colors.divider, paddingTop: 12 },
  amount: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  cardActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  payBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: Colors.primary, borderRadius: 12, paddingHorizontal: 14, minHeight: 44 },
  payBtnText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.white },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 16, color: Colors.textMuted, fontFamily: Fonts.regular },
});
