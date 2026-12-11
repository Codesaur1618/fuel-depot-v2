import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SkeletonList } from "@/components/motion/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import Colors, { Shadow } from "@/constants/colors";
import { COMPANY_ADDRESS, COMPANY_LEGAL_NAME } from "@/constants/jamaica";
import { display, Fonts, money } from "@/constants/type";
import { Invoice, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

type Tab = "due" | "paid";

function dayText(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function isOverdue(inv: Invoice): boolean {
  if (inv.status === "overdue") return true;
  return inv.status === "unpaid" && !!inv.dueDate && new Date(inv.dueDate).getTime() < Date.now();
}

/** Status in words, so it never relies on colour alone */
function statusLine(inv: Invoice): { text: string; color: string } {
  if (inv.status === "paid") {
    const how =
      inv.paymentMethod === "transfer" ? " by bank transfer" : inv.paymentMethod ? ` by ${inv.paymentMethod}` : "";
    return { text: `Paid${inv.paidAt ? " " + dayText(inv.paidAt) : ""}${how}`, color: Colors.primaryDark };
  }
  if (isOverdue(inv)) {
    const since = new Date(inv.dueDate).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    return { text: `Overdue since ${since}`, color: Colors.error };
  }
  return { text: `Due ${dayText(inv.dueDate)}`, color: Colors.text };
}

function BillRow({ invoice }: { invoice: Invoice }) {
  const status = statusLine(invoice);
  const overdue = isOverdue(invoice);
  const paid = invoice.status === "paid";
  const what = invoice.items[0]?.description ?? invoice.billTo;
  return (
    <Pressable
      style={({ pressed }) => [styles.bill, Shadow.card, overdue && styles.billAlert, pressed && { opacity: 0.85 }]}
      onPress={() => router.push(`/invoice/${invoice.id}`)}
      accessibilityRole="button"
    >
      <View style={[styles.billIcon, overdue ? styles.iconAlert : paid ? styles.iconPaid : styles.iconOpen]}>
        <Feather
          name={paid ? "check" : "file-text"}
          size={20}
          color={overdue ? Colors.error : paid ? Colors.textMuted : Colors.primaryDark}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.billNum}>{invoice.invoiceNumber}</Text>
        <Text style={styles.small} numberOfLines={1}>
          {what}
        </Text>
        <Text style={[styles.status, { color: status.color }]}>{status.text}</Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={styles.amount}>{money(invoice.totalAmount)}</Text>
        <Text style={styles.small}>{invoice.currency || "JMD"}</Text>
      </View>
    </Pressable>
  );
}

export default function BillsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { getCustomerInvoices, isLoading } = useApp();
  const [tab, setTab] = useState<Tab>("due");

  const invoices = getCustomerInvoices(user?.id || "");
  const due = invoices
    .filter((i) => i.status === "unpaid" || i.status === "overdue")
    .sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a)) || a.dueDate.localeCompare(b.dueDate));
  const paid = invoices.filter((i) => i.status === "paid").sort((a, b) => b.date.localeCompare(a.date));
  const owed = due.reduce((s, i) => s + i.totalAmount, 0);
  const list = tab === "due" ? due : paid;

  return (
    <View style={styles.container}>
      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <BillRow invoice={item} />}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ gap: 20, marginBottom: 12 }}>
            <View style={{ paddingHorizontal: 4 }}>
              <Text style={styles.title}>Bills</Text>
              <Text style={[styles.small, { marginTop: 18 }]}>
                {owed > 0 ? "You owe" : "You owe nothing right now"}
              </Text>
              {owed > 0 ? (
                <View style={styles.owedRow}>
                  <Text style={styles.owedCurrency}>JMD</Text>
                  <Text style={[display(36), { color: Colors.text }]}>{money(owed)}</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.segment} accessibilityRole="tablist">
              {(
                [
                  ["due", `To pay (${due.length})`],
                  ["paid", "Paid"],
                ] as const
              ).map(([key, label]) => {
                const on = tab === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setTab(key)}
                    style={[styles.segmentBtn, on && styles.segmentOn]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.segmentText, on && { color: Colors.white }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        ListEmptyComponent={
          isLoading ? (
            <SkeletonList />
          ) : (
            <EmptyState
              icon={tab === "due" ? "check-circle" : "file-text"}
              title={tab === "due" ? "Nothing to pay" : "No paid bills yet"}
              subtitle={tab === "due" ? "New bills show up here once we confirm an order." : undefined}
            />
          )
        }
        ListFooterComponent={
          <View style={styles.howTo}>
            <Text style={styles.howTitle}>How to pay</Text>
            <View>
              <Text style={styles.howHead}>Bank transfer</Text>
              <Text style={styles.howText}>
                Our bank details are printed on each invoice. Put the invoice number in the reference.
              </Text>
            </View>
            <View style={styles.hr} />
            <View>
              <Text style={styles.howHead}>Cash or cheque</Text>
              <Text style={styles.howText}>
                Give it to your driver, or pay at {COMPANY_ADDRESS}. Make cheques out to {COMPANY_LEGAL_NAME}.
              </Text>
            </View>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16 },
  title: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text },
  small: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted },
  owedRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 6 },
  owedCurrency: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  segment: {
    flexDirection: "row",
    gap: 4,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    padding: 4,
  },
  segmentBtn: { flex: 1, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  segmentOn: { backgroundColor: Colors.ink },
  segmentText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text },
  billAlert: { borderLeftWidth: 4, borderLeftColor: Colors.error },
  bill: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
  },
  billIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  iconAlert: { backgroundColor: Colors.errorTint },
  iconOpen: { backgroundColor: Colors.primaryTint },
  iconPaid: { backgroundColor: Colors.neutralTint },
  billNum: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 3 },
  status: { fontSize: 14, fontFamily: Fonts.semibold, marginTop: 6 },
  amount: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 3 },
  howTo: {
    marginTop: 20,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 20,
    padding: 18,
    gap: 14,
  },
  howTitle: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  howHead: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text },
  howText: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.textMuted, lineHeight: 21, marginTop: 4 },
  hr: { height: 1, backgroundColor: Colors.divider },
});
