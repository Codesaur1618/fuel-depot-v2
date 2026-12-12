import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { EmptyState } from "@/components/ui/EmptyState";
import { InfoRow, ListRow, Section, Segmented, TopBar, list } from "@/components/ui/List";
import Colors, { Radius } from "@/constants/colors";
import { Fonts, money } from "@/constants/type";
import { useApp, Invoice } from "@/context/AppContext";

type Filter = "open" | "overdue" | "paid" | "all";
const FILTERS: { label: string; value: Filter }[] = [
  { label: "To collect", value: "open" },
  { label: "Overdue", value: "overdue" },
  { label: "Paid", value: "paid" },
  { label: "All", value: "all" },
];

function dayText(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function isOverdue(inv: Invoice): boolean {
  if (inv.status === "overdue") return true;
  return inv.status === "unpaid" && !!inv.dueDate && new Date(inv.dueDate).getTime() < Date.now();
}

/** Status in words, so it never relies on colour alone */
function statusLine(inv: Invoice): { text: string; color: string } {
  if (inv.status === "paid") return { text: `Paid${inv.paidAt ? " " + dayText(inv.paidAt) : ""}`, color: Colors.textMuted };
  if (isOverdue(inv)) return { text: `Overdue since ${dayText(inv.dueDate)}`, color: Colors.error };
  return { text: `Due ${dayText(inv.dueDate)}`, color: Colors.textMuted };
}

/** "Petrol 87 – Main Street, Ocho Rios" -> "Petrol 87" */
function fuelOf(inv: Invoice): string {
  const d = inv.items[0]?.description ?? "";
  return d.split(" – ")[0] || "";
}

function BillRow({ invoice, first, last }: { invoice: Invoice; first: boolean; last: boolean }) {
  const status = statusLine(invoice);
  const fuel = fuelOf(invoice);
  return (
    <View style={[list.item, first && list.itemFirst, last && list.itemLast]}>
      <ListRow first={first} onPress={() => router.push(`/invoice/${invoice.id}`)} label={`Open bill ${invoice.invoiceNumber}`}>
        <View style={list.rowBody}>
          <Text style={list.rowTitle} numberOfLines={1}>
            {invoice.billTo}
          </Text>
          <Text style={list.rowSub} numberOfLines={1}>
            {invoice.invoiceNumber}
            {fuel ? ` · ${fuel}` : ""}
          </Text>
          <Text style={[list.rowSub, { color: status.color }]}>{status.text}</Text>
        </View>
        <Text style={list.amount}>{money(invoice.totalAmount)}</Text>
        <Feather name="chevron-right" size={20} color={Colors.textMuted} />
      </ListRow>
    </View>
  );
}

export default function AdminBillsScreen() {
  const { allInvoices } = useApp();
  const [filter, setFilter] = useState<Filter>("open");
  const [search, setSearch] = useState("");

  const visible = allInvoices.filter((i) => i.status !== "draft" && i.status !== "voided");
  const open = visible.filter((i) => i.status === "unpaid" || i.status === "overdue");
  const overdue = open.filter(isOverdue);
  const paid = visible.filter((i) => i.status === "paid");
  const sum = (xs: Invoice[]) => xs.reduce((s, i) => s + i.totalAmount, 0);

  const q = search.trim().toLowerCase();
  const filtered = visible
    .filter((i) => {
      const matchStatus =
        filter === "all" ? true : filter === "open" ? open.includes(i) : filter === "overdue" ? isOverdue(i) : i.status === "paid";
      const matchSearch = !q || i.invoiceNumber.toLowerCase().includes(q) || i.billTo.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    })
    .sort((a, b) => (filter === "open" ? a.dueDate.localeCompare(b.dueDate) : b.date.localeCompare(a.date)));

  return (
    <View style={styles.container}>
      <TopBar title="Bills" />
      <FlatList
        data={filtered}
        keyExtractor={(i) => i.id}
        renderItem={({ item, index }) => <BillRow invoice={item} first={index === 0} last={index === filtered.length - 1} />}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ marginBottom: 16 }}>
            <Section style={{ marginBottom: 16 }}>
              <InfoRow first label={`To collect (${open.length})`} value={`JMD ${money(sum(open))}`} bold />
              {overdue.length ? (
                <ListRow dense onPress={() => setFilter("overdue")} label="Show overdue bills">
                  <Text style={[list.infoLabel, { color: Colors.error, flex: 1 }]}>Overdue ({overdue.length})</Text>
                  <Text style={[list.amount, { color: Colors.error }]}>JMD {money(sum(overdue))}</Text>
                </ListRow>
              ) : null}
              <InfoRow label={`Collected (${paid.length})`} value={`JMD ${money(sum(paid))}`} />
            </Section>
            <View style={{ gap: 12 }}>
              <View style={styles.search}>
                <Feather name="search" size={18} color={Colors.textMuted} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search bill number or client"
                  placeholderTextColor={Colors.textMuted}
                  value={search}
                  onChangeText={setSearch}
                  accessibilityLabel="Search bills"
                />
                {search ? (
                  <Pressable onPress={() => setSearch("")} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
                    <Feather name="x" size={18} color={Colors.text} />
                  </Pressable>
                ) : null}
              </View>
              <Segmented options={FILTERS} value={filter} onChange={setFilter} />
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="file-text"
            title={filter === "open" && !q ? "Nothing to collect" : "No bills here"}
            subtitle="A bill is made when an order is confirmed. Open one to record a payment."
          />
        }
        ListFooterComponent={filtered.length ? <Text style={list.footnote}>Open a bill to record a payment.</Text> : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 120 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: 16, fontFamily: Fonts.regular, color: Colors.text, paddingVertical: 10 },
});
