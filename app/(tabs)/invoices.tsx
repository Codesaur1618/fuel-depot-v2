import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { SkeletonList } from "@/components/motion/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListRow, Section, Segmented, TopBar, list } from "@/components/ui/List";
import Colors from "@/constants/colors";
import { COMPANY_ADDRESS, COMPANY_LEGAL_NAME } from "@/constants/jamaica";
import { Fonts, money } from "@/constants/type";
import { Invoice, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

type Tab = "due" | "paid";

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
  return d.split(" – ")[0] || inv.billTo;
}

function BillRow({ invoice, first, last }: { invoice: Invoice; first: boolean; last: boolean }) {
  const status = statusLine(invoice);
  return (
    <View style={[list.item, first && list.itemFirst, last && list.itemLast]}>
      <ListRow first={first} onPress={() => router.push(`/invoice/${invoice.id}`)} label={`Open bill ${invoice.invoiceNumber}`}>
        <View style={list.rowBody}>
          <Text style={list.rowTitle}>
            {invoice.invoiceNumber} · {fuelOf(invoice)}
          </Text>
          <Text style={[list.rowSub, { color: status.color }]}>{status.text}</Text>
        </View>
        <Text style={list.amount}>{money(invoice.totalAmount)}</Text>
        <Feather name="chevron-right" size={20} color={Colors.textMuted} />
      </ListRow>
    </View>
  );
}

export default function BillsScreen() {
  const { user } = useAuth();
  const { getCustomerInvoices, isLoading } = useApp();
  const [tab, setTab] = useState<Tab>("due");

  const invoices = getCustomerInvoices(user?.id || "");
  const due = invoices
    .filter((i) => i.status === "unpaid" || i.status === "overdue")
    .sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a)) || a.dueDate.localeCompare(b.dueDate));
  const paid = invoices.filter((i) => i.status === "paid").sort((a, b) => b.date.localeCompare(a.date));
  const owed = due.reduce((s, i) => s + i.totalAmount, 0);
  const overdue = due.filter(isOverdue);
  const overdueSum = overdue.reduce((s, i) => s + i.totalAmount, 0);
  const rows = tab === "due" ? due : paid;

  return (
    <View style={styles.container}>
      <TopBar title="Bills" />
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => <BillRow invoice={item} first={index === 0} last={index === rows.length - 1} />}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ marginBottom: 16 }}>
            <Section style={{ marginBottom: 20 }}>
              <ListRow first>
                <Text style={[list.rowTitle, list.rowBody]}>To pay</Text>
                <Text style={styles.total}>JMD {money(owed)}</Text>
              </ListRow>
              {overdue.length > 0 ? (
                <ListRow>
                  <Text style={[list.rowTitle, list.rowBody, { color: Colors.error }]}>
                    {overdue.length} overdue
                  </Text>
                  <Text style={[list.amount, { color: Colors.error }]}>JMD {money(overdueSum)}</Text>
                </ListRow>
              ) : null}
            </Section>
            <Segmented
              options={[
                { value: "due", label: `To pay (${due.length})` },
                { value: "paid", label: "Paid" },
              ]}
              value={tab}
              onChange={setTab}
            />
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <SkeletonList />
          ) : (
            <EmptyState
              icon={tab === "due" ? "check-circle" : "file-text"}
              title={tab === "due" ? "Nothing to pay" : "No paid bills yet"}
              subtitle={tab === "due" ? "Bills show up here once we confirm an order." : undefined}
            />
          )
        }
        ListFooterComponent={
          <Section title="How to pay">
            <ListRow first>
              <View style={list.rowBody}>
                <Text style={list.rowTitle}>Bank transfer</Text>
                <Text style={list.rowSub}>Bank details are on each bill. Use the bill number as the reference.</Text>
              </View>
            </ListRow>
            <ListRow>
              <View style={list.rowBody}>
                <Text style={list.rowTitle}>Cash or cheque</Text>
                <Text style={list.rowSub}>
                  Give it to your driver or pay at {COMPANY_ADDRESS.split(",")[0]}. Cheques to {COMPANY_LEGAL_NAME}.
                </Text>
              </View>
            </ListRow>
          </Section>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 120 },
  total: { fontSize: 20, fontFamily: Fonts.bold, color: Colors.text, fontVariant: ["tabular-nums"] },
});
