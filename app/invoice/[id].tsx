import { Feather } from "@expo/vector-icons";
import { Redirect, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardSafeModal } from "@/components/KeyboardSafeModal";
import { InfoRow, ListRow, Section, list } from "@/components/ui/List";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import Colors, { Radius } from "@/constants/colors";
import { COMPANY_ADDRESS, COMPANY_LEGAL_NAME } from "@/constants/jamaica";
import { Fonts, litres, money } from "@/constants/type";
import { InvoiceStatus, PaymentMethod, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

/** Status always shows its word as well as its colour */
const STATUS: Record<InvoiceStatus, { label: string; color: string }> = {
  paid: { label: "Paid", color: Colors.primaryDark },
  unpaid: { label: "To pay", color: Colors.text },
  overdue: { label: "Overdue", color: Colors.error },
  draft: { label: "Draft", color: Colors.textMuted },
  voided: { label: "Voided", color: Colors.textMuted },
};

const PAY_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "transfer", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "cheque", label: "Cheque" },
];

const METHOD_TEXT: Record<string, string> = { transfer: "bank transfer", cash: "cash", cheque: "cheque" };

function dayText(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function InvoiceDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { allInvoices, markInvoicePaid, businessSettings } = useApp();
  const { user } = useAuth();
  const [payOpen, setPayOpen] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("transfer");
  const [reference, setReference] = useState("");

  const invoice = allInvoices.find((i) => i.id === id);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  if (!user) return <Redirect href="/login" />;

  if (!invoice) {
    return (
      <View style={styles.notFound}>
        <Feather name="alert-circle" size={32} color={Colors.textMuted} />
        <Text style={styles.notFoundText}>This bill could not be found.</Text>
      </View>
    );
  }

  const staff = user.role === "admin";
  if (user.role === "customer" && invoice.customerId !== user.id) return <Redirect href="/" />;

  const shown: InvoiceStatus =
    invoice.status === "unpaid" && new Date(invoice.dueDate) < new Date() ? "overdue" : invoice.status;
  const status = STATUS[shown] || STATUS.unpaid;
  const open = invoice.status === "unpaid" || invoice.status === "overdue";
  const canMarkPaid = staff && open;
  const cur = invoice.currency || "JMD";

  let statusDetail = "";
  if (invoice.status === "paid") {
    statusDetail = [
      invoice.paidAt ? `Paid ${dayText(invoice.paidAt)}` : "Paid",
      invoice.paymentMethod ? `by ${METHOD_TEXT[invoice.paymentMethod] ?? invoice.paymentMethod}` : "",
      invoice.paymentReference ? `· Ref ${invoice.paymentReference}` : "",
    ]
      .filter(Boolean)
      .join(" ");
  } else if (open) {
    statusDetail = `Due ${dayText(invoice.dueDate)}`;
  } else if (invoice.status === "draft") {
    statusDetail = "Sent once the order is confirmed";
  }

  const handleMarkPaid = () => {
    const result = markInvoicePaid(invoice.id, { method, reference: reference.trim() || undefined });
    if (!result.success) {
      Alert.alert("Payment", result.error || "Could not mark paid");
      return;
    }
    setPayOpen(false);
    setReference("");
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 40 }]}
      showsVerticalScrollIndicator={false}
    >
      <Section style={{ marginTop: 4 }}>
        <View style={styles.head}>
          <View style={styles.headTop}>
            <Text style={[styles.statusWord, { color: status.color }]}>{status.label}</Text>
            <Text style={styles.number}>{invoice.invoiceNumber}</Text>
          </View>
          <Text style={styles.total}>
            {cur} {money(invoice.totalAmount)}
          </Text>
          {statusDetail ? (
            <Text style={[styles.headSub, shown === "overdue" && { color: Colors.error }]}>{statusDetail}</Text>
          ) : null}
        </View>
      </Section>

      <Section title="Items">
        {invoice.items.map((item, i) => (
          <ListRow key={i} first={i === 0}>
            <View style={list.rowBody}>
              <Text style={list.rowTitle}>{item.description.split(" – ")[0]}</Text>
              <Text style={list.rowSub}>
                {item.quantity === 1 ? "1" : `${litres(item.quantity)} L`} × {money(item.rate)}
              </Text>
            </View>
            <Text style={list.amount}>{money(item.amount)}</Text>
          </ListRow>
        ))}
        <InfoRow label="Subtotal" value={money(invoice.subtotal)} />
        {(invoice.gctPercent ?? 0) > 0 ? (
          <InfoRow label={`GCT ${invoice.gctPercent}%`} value={money(invoice.gctAmount ?? 0)} />
        ) : null}
        <InfoRow label={`Total ${cur}`} value={money(invoice.totalAmount)} bold />
      </Section>

      <Section title="Details">
        <InfoRow first label="Bill to" value={invoice.billTo} />
        <InfoRow label="Date" value={dayText(invoice.date)} />
        <InfoRow label="Due" value={dayText(invoice.dueDate)} />
        <InfoRow label="Terms" value="7 days" />
        <InfoRow label="From" value={COMPANY_LEGAL_NAME} />
        <InfoRow label="TRN" value={invoice.trn || businessSettings.trn} />
      </Section>

      {open && !staff ? (
        <Section title="How to pay">
          <ListRow first>
            <View style={list.rowBody}>
              <Text style={list.rowTitle}>Bank transfer</Text>
              <Text style={list.rowSub}>Use {invoice.invoiceNumber} as the reference.</Text>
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
      ) : null}

      <Text style={styles.legal}>
        I/We having inspected the products identified above hereby accept(s) possession of same, understanding and
        agreeing that {COMPANY_LEGAL_NAME} provides no warranty as to merchantable quality and hereby indemnifies and
        holds {COMPANY_LEGAL_NAME} harmless from and against any and all loss, liability, cost, claim, damage, expense
        or demand.
      </Text>

      {canMarkPaid ? (
        <PrimaryButton label="Mark paid" icon="check" onPress={() => setPayOpen(true)} large style={{ marginTop: 24 }} />
      ) : null}

      <KeyboardSafeModal visible={payOpen} transparent animationType="slide" onRequestClose={() => setPayOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setPayOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>Record payment</Text>
            <Text style={styles.sheetSub}>How did the customer pay?</Text>
            <View style={styles.methodRow}>
              {PAY_METHODS.map((m) => {
                const on = method === m.value;
                return (
                  <Pressable
                    key={m.value}
                    style={[styles.methodChip, on && styles.methodChipOn]}
                    onPress={() => setMethod(m.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.methodText, on && { color: Colors.white }]}>{m.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.fieldLabel}>Reference (optional)</Text>
            <TextInput
              style={styles.refInput}
              value={reference}
              onChangeText={setReference}
              placeholder="Transfer ref or cheque no."
              placeholderTextColor={Colors.textMuted}
            />
            <PrimaryButton label="Confirm paid" onPress={handleMarkPaid} large style={{ marginTop: 16 }} />
            <Pressable style={styles.cancelBtn} onPress={() => setPayOpen(false)} accessibilityRole="button">
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </KeyboardSafeModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, paddingTop: 12 },
  notFound: { flex: 1, backgroundColor: Colors.background, alignItems: "center", justifyContent: "center", gap: 12 },
  notFoundText: { color: Colors.textMuted, fontFamily: Fonts.regular, fontSize: 16 },

  head: { padding: 16, gap: 4 },
  headTop: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  statusWord: { fontSize: 17, fontFamily: Fonts.semibold },
  number: { fontSize: 15, fontFamily: Fonts.medium, color: Colors.textMuted },
  total: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text, fontVariant: ["tabular-nums"], marginTop: 4 },
  headSub: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.textMuted },

  legal: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.textMuted, lineHeight: 17, marginTop: 24, marginHorizontal: 4 },

  overlay: { flex: 1, backgroundColor: Colors.ink + "80", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: 20,
    paddingBottom: 36,
  },
  sheetTitle: { fontSize: 20, fontFamily: Fonts.semibold, color: Colors.text },
  sheetSub: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 4, marginBottom: 16 },
  methodRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  methodChip: {
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: "center",
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  methodChipOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  methodText: { fontSize: 15, fontFamily: Fonts.medium, color: Colors.text },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.textMuted, marginBottom: 8 },
  refInput: {
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    minHeight: 48,
    color: Colors.text,
    fontFamily: Fonts.regular,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cancelBtn: { alignItems: "center", paddingVertical: 16 },
  cancelText: { fontSize: 16, color: Colors.textMuted, fontFamily: Fonts.semibold },
});
