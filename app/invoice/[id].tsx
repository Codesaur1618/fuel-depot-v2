import { Feather } from "@expo/vector-icons";
import { Redirect, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardSafeModal } from "@/components/KeyboardSafeModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "@/components/BrandLogo";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import Colors from "@/constants/colors";
import { COMPANY_LEGAL_NAME } from "@/constants/jamaica";
import { Fonts, display } from "@/constants/type";
import { useApp, InvoiceStatus, PaymentMethod } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

function formatCurrency(amount: number, currency = "JMD") {
  return `${currency} ${amount.toLocaleString("en-JM", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Status always shows its word as well as its colour */
const STATUS_CONFIG: Record<
  InvoiceStatus,
  { label: string; bg: string; text: string; icon: React.ComponentProps<typeof Feather>["name"] }
> = {
  paid: { label: "Paid", bg: Colors.primaryTint, text: Colors.primary, icon: "check-circle" },
  unpaid: { label: "Unpaid", bg: Colors.accent + "1F", text: Colors.accent, icon: "clock" },
  overdue: { label: "Overdue", bg: Colors.errorTint, text: Colors.error, icon: "alert-triangle" },
  draft: { label: "Draft", bg: Colors.info + "1F", text: Colors.info, icon: "edit-3" },
  voided: { label: "Voided", bg: Colors.surface, text: Colors.textMuted, icon: "slash" },
};

const PAY_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "transfer", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "cheque", label: "Cheque" },
];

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
        <Feather name="alert-circle" size={36} color={Colors.textMuted} />
        <Text style={styles.notFoundText}>Invoice not found</Text>
      </View>
    );
  }

  const staff = user.role === "admin" || user.role === "operator";
  if (user.role === "customer" && invoice.customerId !== user.id) {
    return <Redirect href="/" />;
  }

  const displayStatus: InvoiceStatus =
    invoice.status === "unpaid" && new Date(invoice.dueDate) < new Date()
      ? "overdue"
      : invoice.status;
  const config = STATUS_CONFIG[displayStatus] || STATUS_CONFIG.unpaid;
  const canMarkPaid =
    staff && (invoice.status === "unpaid" || invoice.status === "overdue");

  const handleMarkPaid = () => {
    const result = markInvoicePaid(invoice.id, {
      method,
      reference: reference.trim() || undefined,
    });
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
      {/* The printed sheet */}
      <View style={styles.paper}>
        {/* Company details and status */}
        <View style={styles.headerTop}>
          <View style={styles.brandSection}>
            <BrandLogo width={48} variant="mark" />
            <View style={styles.brandText}>
              <Text style={styles.brandName}>{COMPANY_LEGAL_NAME}</Text>
              <Text style={styles.brandAddress}>10 Argyle Road, Kingston, JA</Text>
              <Text style={styles.brandAddress}>
                TRN: {invoice.trn || businessSettings.trn}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.statusStamp,
              { backgroundColor: config.bg, borderColor: config.text + "40" },
            ]}
          >
            <Feather name={config.icon} size={15} color={config.text} />
            <Text style={[styles.statusText, { color: config.text }]}>
              {config.label}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Invoice number and dates */}
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Invoice no.</Text>
          <Text style={styles.metaValue}>{invoice.invoiceNumber}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Date</Text>
          <Text style={styles.metaValue}>{invoice.date}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Due date</Text>
          <Text style={styles.metaValue}>{invoice.dueDate}</Text>
        </View>

        <View style={styles.divider} />

        {/* Bill to */}
        <Text style={styles.sectionLabel}>Bill to</Text>
        <Text style={styles.billToName}>{invoice.billTo}</Text>
        <Text style={styles.billToTerms}>
          Terms: Net 7 days from invoice date
        </Text>

        <View style={styles.divider} />

        {/* Line items */}
        <View style={styles.itemsHeader}>
          <Text style={[styles.itemsHeaderText, { flex: 1 }]}>Description</Text>
          <Text style={[styles.itemsHeaderText, styles.itemsHeaderRight]}>Amount</Text>
        </View>
        {invoice.items.map((item, i) => (
          <View key={i}>
            <View style={styles.lineItem}>
              <View style={styles.lineItemMain}>
                <Text style={styles.itemDesc} numberOfLines={3}>
                  {item.description}
                </Text>
                <Text style={styles.itemValue}>
                  Qty {item.quantity.toFixed(2)} × Rate{" "}
                  {item.rate.toLocaleString("en-JM", {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 0,
                  })}
                </Text>
              </View>
              <Text style={styles.itemAmount}>
                {formatCurrency(item.amount, "")}
              </Text>
            </View>
            {i < invoice.items.length - 1 && <View style={styles.itemRowDivider} />}
          </View>
        ))}

        {/* Totals */}
        <View style={styles.totalsBlock}>
          <View style={styles.totalRow}>
            <Text style={styles.totalRowLabel}>Subtotal</Text>
            <Text style={styles.totalRowValue}>
              {formatCurrency(invoice.subtotal, invoice.currency)}
            </Text>
          </View>
          {(invoice.gctPercent ?? 0) > 0 ? (
            <View style={styles.totalRow}>
              <Text style={styles.totalRowLabel}>
                GCT ({invoice.gctPercent ?? 0}%)
              </Text>
              <Text style={styles.totalRowValue}>
                {formatCurrency(invoice.gctAmount ?? 0, invoice.currency)}
              </Text>
            </View>
          ) : null}
          <View style={styles.totalDivider} />
          <Text style={styles.balanceDueLabel}>
            {invoice.status === "paid" ? "Total paid" : "Balance due"}
          </Text>
          <Text style={styles.balanceDueValue}>
            {formatCurrency(invoice.totalAmount, invoice.currency)}
          </Text>
          {invoice.status === "paid" && invoice.paymentMethod ? (
            <Text style={styles.paidMeta}>
              Paid via {invoice.paymentMethod}
              {invoice.paymentReference ? ` · Ref ${invoice.paymentReference}` : ""}
            </Text>
          ) : null}
        </View>

        {/* Small print */}
        <View style={styles.legalCard}>
          <Feather name="info" size={16} color={Colors.textMuted} />
          <Text style={styles.legalText}>
            I/We having inspected the products identified above hereby accept(s)
            possession of same, understanding and agreeing that {COMPANY_LEGAL_NAME}{" "}
            provides no warranty as to merchantable quality and hereby indemnifies
            and holds {COMPANY_LEGAL_NAME} harmless from and against any and all
            loss, liability, cost, claim, damage, expense or demand.
          </Text>
        </View>
      </View>

      {canMarkPaid ? (
        <PrimaryButton
          label="Mark paid"
          icon="check-circle"
          onPress={() => setPayOpen(true)}
          large
        />
      ) : null}

      <KeyboardSafeModal visible={payOpen} transparent animationType="slide" onRequestClose={() => setPayOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setPayOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>Record payment</Text>
            <Text style={styles.sheetSub}>How did the customer pay?</Text>
            <View style={styles.methodRow}>
              {PAY_METHODS.map((m) => (
                <Pressable
                  key={m.value}
                  style={[
                    styles.methodChip,
                    method === m.value && styles.methodChipActive,
                  ]}
                  onPress={() => setMethod(m.value)}
                >
                  <Text
                    style={[
                      styles.methodChipText,
                      method === m.value && { color: Colors.white },
                    ]}
                  >
                    {m.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.fieldLabel}>Reference (optional)</Text>
            <TextInput
              style={styles.refInput}
              value={reference}
              onChangeText={setReference}
              placeholder="Transfer ref / cheque no."
              placeholderTextColor={Colors.textMuted}
            />
            <PrimaryButton
              label="Confirm paid"
              icon="check-circle"
              onPress={handleMarkPaid}
              large
              style={{ marginTop: 16 }}
            />
            <Pressable style={styles.cancelBtn} onPress={() => setPayOpen(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </KeyboardSafeModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  notFound: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  notFoundText: {
    color: Colors.textMuted,
    fontFamily: Fonts.medium,
    fontSize: 16,
  },
  paper: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  brandSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  brandText: { flex: 1 },
  brandName: {
    fontSize: 16,
    fontFamily: Fonts.bold,
    color: Colors.text,
  },
  brandAddress: {
    fontSize: 14,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
    marginTop: 2,
  },
  statusStamp: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 15,
    fontFamily: Fonts.bold,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: 16,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  metaLabel: {
    fontSize: 15,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
  },
  metaValue: {
    fontSize: 15,
    color: Colors.text,
    fontFamily: Fonts.semibold,
  },
  sectionLabel: {
    fontSize: 14,
    color: Colors.textMuted,
    fontFamily: Fonts.semibold,
    marginBottom: 6,
  },
  billToName: {
    fontSize: 17,
    fontFamily: Fonts.semibold,
    color: Colors.text,
  },
  billToTerms: {
    fontSize: 14,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
    marginTop: 4,
  },
  itemsHeader: {
    flexDirection: "row",
    backgroundColor: Colors.surface,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 4,
  },
  itemsHeaderText: {
    fontSize: 14,
    color: Colors.textMuted,
    fontFamily: Fonts.semibold,
  },
  itemsHeaderRight: { textAlign: "right" },
  lineItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  lineItemMain: { flex: 1, gap: 4 },
  itemDesc: {
    fontSize: 15,
    color: Colors.text,
    fontFamily: Fonts.medium,
    lineHeight: 21,
  },
  itemValue: {
    fontSize: 14,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
  },
  itemAmount: {
    fontSize: 15,
    color: Colors.text,
    fontFamily: Fonts.semibold,
    textAlign: "right",
  },
  itemRowDivider: { height: 1, backgroundColor: Colors.divider, marginHorizontal: 10 },
  totalsBlock: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    marginTop: 4,
    paddingTop: 12,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 5,
  },
  totalRowLabel: {
    fontSize: 15,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
  },
  totalRowValue: {
    fontSize: 15,
    color: Colors.text,
    fontFamily: Fonts.medium,
  },
  totalDivider: {
    height: 2,
    backgroundColor: Colors.text,
    marginVertical: 12,
  },
  balanceDueLabel: {
    fontSize: 16,
    fontFamily: Fonts.bold,
    color: Colors.text,
    textAlign: "right",
  },
  balanceDueValue: {
    ...display(30),
    color: Colors.text,
    textAlign: "right",
    marginTop: 6,
  },
  paidMeta: {
    marginTop: 8,
    fontSize: 14,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
    textAlign: "right",
  },
  legalCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 14,
    marginTop: 20,
    borderWidth: 1,
    borderColor: Colors.divider,
  },
  legalText: {
    flex: 1,
    fontSize: 13,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
    lineHeight: 19,
  },
  overlay: {
    flex: 1,
    backgroundColor: Colors.ink + "80",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
  },
  sheetTitle: {
    fontSize: 22,
    fontFamily: Fonts.bold,
    color: Colors.text,
  },
  sheetSub: {
    fontSize: 15,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
    marginBottom: 16,
    marginTop: 4,
  },
  methodRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  methodChip: {
    paddingHorizontal: 16,
    minHeight: 48,
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  methodChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  methodChipText: {
    fontSize: 15,
    fontFamily: Fonts.semibold,
    color: Colors.text,
  },
  fieldLabel: {
    fontSize: 15,
    fontFamily: Fonts.semibold,
    color: Colors.text,
    marginBottom: 8,
  },
  refInput: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    minHeight: 52,
    color: Colors.text,
    fontFamily: Fonts.regular,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cancelBtn: { alignItems: "center", paddingVertical: 16 },
  cancelBtnText: {
    fontSize: 16,
    color: Colors.textMuted,
    fontFamily: Fonts.semibold,
  },
});
