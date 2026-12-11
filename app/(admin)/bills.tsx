import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmptyState } from "@/components/ui/EmptyState";
import Colors, { Shadow } from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { useApp, Invoice } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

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
  unpaid: Colors.accent,
  overdue: Colors.error,
  paid: Colors.primary,
  draft: Colors.operator,
  voided: Colors.textMuted,
};

const STATUS_BG: Record<string, string> = {
  unpaid: Colors.accent + "1F",
  overdue: Colors.errorTint,
  paid: Colors.primaryTint,
  draft: Colors.operator + "1F",
  voided: Colors.divider,
};

function InvoiceCard({ invoice }: { invoice: Invoice }) {
  const { allOrders } = useApp();
  const { allCustomers } = useAuth();

  const order = allOrders.find((o) => o.id === invoice.orderId);
  const customer = allCustomers.find((c) => c.id === invoice.customerId);

  const isOverdue = invoice.status === "unpaid" && new Date(invoice.dueDate) < new Date();
  const displayStatus = isOverdue && invoice.status === "unpaid" ? "overdue" : invoice.status;

  return (
    <Pressable
      style={({ pressed }) => [styles.invoiceCard, displayStatus === "overdue" && styles.cardOverdue, pressed && { opacity: 0.8 }]}
      onPress={() => router.push(`/invoice/${invoice.id}`)}
    >
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.invoiceNum}>{invoice.invoiceNumber}</Text>
          <Text style={styles.billTo}>{invoice.billTo}</Text>
          {customer && (
            <Text style={styles.custName}>{customer.name}</Text>
          )}
        </View>
        <View style={[styles.statusBadge, { backgroundColor: STATUS_BG[displayStatus] }]}>
          <Text style={[styles.statusText, { color: STATUS_COLORS[displayStatus] }]}>
            {displayStatus.charAt(0).toUpperCase() + displayStatus.slice(1)}
          </Text>
        </View>
      </View>

      <View style={styles.cardMid}>
        <View style={styles.metaItem}>
          <Feather name="calendar" size={15} color={Colors.textMuted} />
          <Text style={styles.metaText}>Issued {formatDate(invoice.date)}</Text>
        </View>
        {invoice.status !== "paid" && (
          <View style={styles.metaItem}>
            <Feather name="clock" size={15} color={isOverdue ? Colors.error : Colors.textMuted} />
            <Text style={[styles.metaText, isOverdue && { color: Colors.error }]}>
              Due {formatDate(invoice.dueDate)}
            </Text>
          </View>
        )}
        {order && (
          <View style={styles.metaItem}>
            <Feather name="droplet" size={15} color={Colors.textMuted} />
            <Text style={styles.metaText}>{order.fuelType} · {order.quantity.toFixed(0)}L</Text>
          </View>
        )}
      </View>

      <View style={styles.cardBottom}>
        <Text style={styles.amount}>{formatCurrency(invoice.totalAmount)}</Text>
        <View style={styles.cardActions}>
          {invoice.status !== "paid" && invoice.status !== "voided" && invoice.status !== "draft" && (
            <Pressable
              style={({ pressed }) => [styles.payBtn, pressed && { opacity: 0.75 }]}
              onPress={(e) => {
                e.stopPropagation();
                router.push(`/invoice/${invoice.id}`);
              }}
            >
              <Feather name="check" size={16} color={Colors.white} />
              <Text style={styles.payBtnText}>Record payment</Text>
            </Pressable>
          )}
          <Feather name="chevron-right" size={18} color={Colors.textMuted} />
        </View>
      </View>
    </Pressable>
  );
}

export default function BillsScreen() {
  const insets = useSafeAreaInsets();
  const { allInvoices } = useApp();
  const [filter, setFilter] = useState<Invoice["status"] | "all">("all");

  const topPad = insets.top + 16;

  const now = new Date();
  const visible = allInvoices.filter((i) => i.status !== "draft" && i.status !== "voided");
  const enriched = visible.map((inv) => ({
    ...inv,
    effectiveStatus:
      inv.status === "unpaid" && new Date(inv.dueDate) < now ? "overdue" : inv.status,
  }));

  const filtered =
    filter === "all"
      ? enriched
      : enriched.filter((i) => i.effectiveStatus === filter);

  const totalUnpaid = visible
    .filter((i) => i.status === "unpaid" || i.status === "overdue")
    .reduce((s, i) => s + i.totalAmount, 0);
  const overdueCount = enriched.filter((i) => i.effectiveStatus === "overdue").length;
  const paidTotal = visible.filter((i) => i.status === "paid").reduce((s, i) => s + i.totalAmount, 0);

  return (
    <View style={styles.container}>
      <FlatList
        data={filtered}
        keyExtractor={(i) => i.id}
        contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Text style={styles.heading}>Bills & invoices</Text>
              <View style={styles.headerRight}>
                <Text style={styles.totalCount}>{allInvoices.length} total</Text>
              </View>
            </View>

            <View style={styles.summaryRow}>
              <View style={[styles.summaryCard, { borderColor: Colors.error + "40" }]}>
                <Feather name="alert-circle" size={20} color={Colors.error} />
                <Text style={styles.summaryValue}>{formatCurrency(totalUnpaid)}</Text>
                <Text style={styles.summaryLabel}>Outstanding</Text>
              </View>
              <View style={[styles.summaryCard, { borderColor: Colors.primary + "40" }]}>
                <Feather name="check-circle" size={20} color={Colors.primary} />
                <Text style={styles.summaryValue}>{formatCurrency(paidTotal)}</Text>
                <Text style={styles.summaryLabel}>Collected</Text>
              </View>
            </View>

            {overdueCount > 0 && (
              <View style={styles.overdueAlert}>
                <Feather name="alert-triangle" size={16} color={Colors.error} />
                <Text style={styles.overdueAlertText}>
                  {overdueCount} invoice{overdueCount > 1 ? "s" : ""} are overdue
                </Text>
              </View>
            )}

            <View style={styles.filterRow}>
              {STATUS_FILTERS.map((f) => (
                <Pressable
                  key={f.value}
                  style={[styles.filterTab, filter === f.value && styles.filterTabActive]}
                  onPress={() => setFilter(f.value)}
                >
                  <Text style={[styles.filterTabText, filter === f.value && styles.filterTabTextActive]}>
                    {f.label}
                  </Text>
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
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 12, marginBottom: 16 },
  heading: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text, flexShrink: 1 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  totalCount: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  summaryRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  summaryCard: {
    flex: 1, backgroundColor: Colors.card, borderRadius: 16, padding: 14,
    alignItems: "center", gap: 6, ...Shadow.card,
  },
  summaryValue: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text, textAlign: "center" },
  summaryLabel: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.medium },
  overdueAlert: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.errorTint, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: Colors.error + "40", marginBottom: 14,
  },
  overdueAlertText: { fontSize: 15, color: Colors.error, fontFamily: Fonts.semibold, flexShrink: 1 },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 16, flexWrap: "wrap" },
  filterTab: {
    paddingHorizontal: 16, paddingVertical: 10, minHeight: 44, borderRadius: 999, justifyContent: "center",
    backgroundColor: Colors.card, borderWidth: 1.5, borderColor: Colors.border,
  },
  filterTabActive: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  filterTabText: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium },
  filterTabTextActive: { color: Colors.white, fontFamily: Fonts.semibold },
  invoiceCard: {
    backgroundColor: Colors.card, borderRadius: 20, padding: 16,
    marginBottom: 12, ...Shadow.card,
  },
  cardOverdue: { borderLeftWidth: 4, borderLeftColor: Colors.error },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 10 },
  invoiceNum: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  billTo: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium, marginTop: 2 },
  custName: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  statusBadge: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  statusText: { fontSize: 13, fontFamily: Fonts.semibold },
  cardMid: { flexDirection: "row", gap: 14, flexWrap: "wrap", marginBottom: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  cardBottom: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12,
    borderTopWidth: 1, borderTopColor: Colors.divider, paddingTop: 12,
  },
  amount: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text, flexShrink: 1 },
  cardActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  payBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    backgroundColor: Colors.primary, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 10, minHeight: 44,
  },
  payBtnText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.white },
  emptyCard: {
    backgroundColor: Colors.card, borderRadius: 16, padding: 40,
    alignItems: "center", gap: 12, borderWidth: 1, borderColor: Colors.border, marginTop: 20,
  },
  emptyText: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
});
