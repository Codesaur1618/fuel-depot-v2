import { FUEL_LABELS } from "@/constants/delivery";
import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardSafeModal } from "@/components/KeyboardSafeModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DepotTank } from "@/components/ui/DepotTank";
import { FuelChip } from "@/components/ui/FuelTag";
import Colors, { FuelColors, Shadow } from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { useApp, FuelType, InventoryItem } from "@/context/AppContext";

const OP_ACCENT = Colors.operator;

function formatNum(n: number) { return n.toLocaleString("en-JM", { maximumFractionDigits: 0 }); }
function formatCurrency(n: number) { return `JMD ${n.toLocaleString("en-JM", { minimumFractionDigits: 2 })}`; }

const FUEL_COLORS: Record<FuelType, string> = { ULSD: "#8656b5", "Petrol 93": "#ab6730", Diesel: Colors.operator, "Petrol 87": Colors.primary, "Petrol 90": Colors.accent };

function StockBar({ current, max, low }: { current: number; max: number; low: number }) {
  const pct = Math.min(1, current / max);
  const isLow = current <= low;
  const barColor = isLow ? Colors.error : current <= low * 2 ? Colors.accent : Colors.primary;
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${pct * 100}%`, backgroundColor: barColor }]} />
    </View>
  );
}

function RestockModal({ item, visible, onClose }: { item: InventoryItem | null; visible: boolean; onClose: () => void }) {
  const { adjustInventory } = useApp();
  const [litres, setLitres] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  if (!item) return null;

  const handleSubmit = () => {
    const amount = parseFloat(litres);
    if (!amount || amount <= 0) { setError("Enter a valid litre amount"); return; }
    if (!reason.trim()) { setError("Enter a reason"); return; }
    adjustInventory(item.fuelType, amount, "restock", reason.trim());
    setLitres(""); setReason(""); setError(""); onClose();
  };

  return (
    <KeyboardSafeModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose} />
      <View style={styles.modalSheet}>
        <View style={styles.modalHandle} />
        <Text style={styles.modalTitle}>Restock – {FUEL_LABELS[item.fuelType]}</Text>
        <Text style={styles.modalSub}>Current: <Text style={{ color: Colors.primary }}>{formatNum(item.stockLitres)}L</Text></Text>
        <Text style={styles.fieldLabel}>Litres to add</Text>
        <View style={styles.inputWrap}>
          <Feather name="droplet" size={16} color={Colors.textMuted} />
          <TextInput style={styles.input} value={litres} onChangeText={(t) => { setLitres(t); setError(""); }} placeholder="e.g. 5000" placeholderTextColor={Colors.textMuted} keyboardType="numeric" />
          <Text style={styles.suffix}>L</Text>
        </View>
        <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Reason or reference</Text>
        <View style={styles.inputWrap}>
          <Feather name="file-text" size={16} color={Colors.textMuted} />
          <TextInput style={styles.input} value={reason} onChangeText={(t) => { setReason(t); setError(""); }} placeholder="e.g. Tanker delivery #T-441" placeholderTextColor={Colors.textMuted} />
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        <View style={styles.modalActions}>
          <Pressable style={styles.cancelBtn} onPress={onClose}><Text style={styles.cancelBtnText}>Cancel</Text></Pressable>
          <Pressable style={[styles.confirmBtn, { backgroundColor: OP_ACCENT }]} onPress={handleSubmit}><Text style={styles.confirmBtnText}>Add stock</Text></Pressable>
        </View>
      </View>
    </KeyboardSafeModal>
  );
}

export default function OperatorInventoryScreen() {
  const insets = useSafeAreaInsets();
  const { inventory, inventoryTransactions, fuelPrices } = useApp();
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [showModal, setShowModal] = useState(false);
  const topPad = insets.top + 16;

  const totalValue = inventory.reduce((s, item) => s + item.stockLitres * fuelPrices[item.fuelType], 0);
  const lowItems = inventory.filter((i) => i.stockLitres <= i.lowStockThreshold);

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: 120 }]} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>Inventory</Text>
          <Text style={styles.subheading}>View & restock fuel stock</Text>
        </View>
        {lowItems.length > 0 && (
          <View style={styles.alertBadge}>
            <Feather name="alert-triangle" size={15} color={Colors.error} />
            <Text style={styles.alertBadgeText}>{lowItems.length} low</Text>
          </View>
        )}
      </View>

      <View style={styles.summaryCard}>
        <Feather name="package" size={22} color={OP_ACCENT} />
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryLabel}>Total inventory value</Text>
          <Text style={[styles.summaryAmount, { color: OP_ACCENT }]}>{formatCurrency(totalValue)}</Text>
        </View>
      </View>

      {inventory.map((item) => {
        const available = item.stockLitres - item.reservedLitres;
        const isLow = item.stockLitres <= item.lowStockThreshold;
        const color = FuelColors[item.fuelType].solid;
                const lastDate = item.lastRestocked
          ? new Date(item.lastRestocked).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
          : "never";

        return (
          <View key={item.fuelType} style={[styles.card, Shadow.card, isLow && { borderColor: Colors.error, borderWidth: 1.5 }]}>
            <View style={styles.cardHeader}>
              <FuelChip fuel={item.fuelType} size={42} />
              <View style={{ flex: 1 }}>
                <Text style={styles.fuelName}>{item.fuelType}</Text>
                <Text style={styles.fuelSub}>Last restocked {lastDate}</Text>
              </View>
              {isLow && (
                <View style={styles.lowBadge}>
                  <Feather name="alert-triangle" size={14} color={Colors.error} />
                  <Text style={styles.lowBadgeText}>Low stock</Text>
                </View>
              )}
            </View>

            <View style={styles.stockNums}>
              <View style={styles.stockNumItem}>
                <Text style={[styles.stockBig, { color }]}>{formatNum(item.stockLitres)}L</Text>
                <Text style={styles.stockSmall}>Total stock</Text>
              </View>
              <View style={styles.stockDivider} />
              <View style={styles.stockNumItem}>
                <Text style={[styles.stockBig, { color: Colors.primary }]}>{formatNum(available)}L</Text>
                <Text style={styles.stockSmall}>Available</Text>
              </View>
              <View style={styles.stockDivider} />
              <View style={styles.stockNumItem}>
                <Text style={[styles.stockBig, { color: Colors.accent }]}>{formatNum(item.reservedLitres)}L</Text>
                <Text style={styles.stockSmall}>Reserved</Text>
              </View>
            </View>

            <DepotTank item={item} />

            <View style={styles.cardFooter}>
              <Text style={styles.footerText}>Threshold: {formatNum(item.lowStockThreshold)}L</Text>
              <Pressable
                style={({ pressed }) => [styles.restockBtn, pressed && { opacity: 0.75 }]}
                onPress={() => { setSelectedItem(item); setShowModal(true); }}
              >
                <Feather name="plus" size={16} color={OP_ACCENT} />
                <Text style={[styles.restockBtnText, { color: OP_ACCENT }]}>Restock</Text>
              </Pressable>
            </View>
          </View>
        );
      })}

      {inventoryTransactions.slice(0, 8).length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent activity</Text>
          <View style={styles.txList}>
            {inventoryTransactions.slice(0, 8).map((tx, i) => (
              <View key={tx.id} style={[styles.txRow, i < 7 && { borderBottomWidth: 1, borderBottomColor: Colors.divider }]}>
                <View style={[styles.txDot, { backgroundColor: tx.type === "restock" ? Colors.primaryTint : Colors.errorTint }]}>
                  <Feather name={tx.type === "restock" ? "plus" : "minus"} size={14} color={tx.type === "restock" ? Colors.primary : Colors.error} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.txReason}>{tx.reason}</Text>
                  <Text style={styles.txMeta}>{tx.fuelType} · {new Date(tx.date).toLocaleDateString("en-JM", { month: "short", day: "numeric" })}</Text>
                </View>
                <Text style={[styles.txLitres, { color: tx.type === "restock" ? Colors.primary : Colors.error }]}>
                  {tx.type === "restock" ? "+" : "-"}{formatNum(tx.litres)}L
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <RestockModal item={selectedItem} visible={showModal} onClose={() => setShowModal(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  heading: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text },
  subheading: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  alertBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: Colors.errorTint, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: Colors.error + "40" },
  alertBadgeText: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.error },
  summaryCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: Colors.border },
  summaryLabel: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.medium },
  summaryAmount: { fontSize: 20, fontFamily: Fonts.bold, marginTop: 2 },
  card: { backgroundColor: Colors.card, borderRadius: 20, padding: 16, marginBottom: 14, borderColor: "transparent" },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  fuelIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  fuelName: { flexShrink: 1, fontSize: 17, fontFamily: Fonts.semibold, color: Colors.text },
  fuelSub: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  lowBadge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: Colors.errorTint, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  lowBadgeText: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.error },
  stockNums: { flexDirection: "row", marginBottom: 12 },
  stockNumItem: { flex: 1, alignItems: "center" },
  stockDivider: { width: 1, backgroundColor: Colors.border },
  stockBig: { fontSize: 18, fontFamily: Fonts.bold },
  stockSmall: { fontSize: 13, color: Colors.textMuted, fontFamily: Fonts.medium, marginTop: 2 },
  barTrack: { height: 8, backgroundColor: Colors.divider, borderRadius: 4, marginBottom: 14, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4 },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  footerText: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.regular },
  restockBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: Colors.card, borderRadius: 12, paddingHorizontal: 16, minHeight: 44, borderWidth: 1.5, borderColor: OP_ACCENT },
  restockBtnText: { fontSize: 15, fontFamily: Fonts.semibold },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 10 },
  txList: { backgroundColor: Colors.card, borderRadius: 16, borderWidth: 1, borderColor: Colors.border },
  txRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  txDot: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  txReason: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium },
  txMeta: { fontSize: 13, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  txLitres: { fontSize: 15, fontFamily: Fonts.bold },
  modalOverlay: { flex: 1, backgroundColor: "rgba(18,18,18,0.45)" },
  modalSheet: { backgroundColor: Colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, borderWidth: 1, borderColor: Colors.border },
  modalHandle: { width: 36, height: 4, backgroundColor: Colors.border, borderRadius: 2, alignSelf: "center", marginBottom: 20 },
  modalTitle: { fontSize: 18, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 4 },
  modalSub: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginBottom: 16 },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 8 },
  inputWrap: { flexDirection: "row", alignItems: "center", backgroundColor: Colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, gap: 10, borderWidth: 1, borderColor: Colors.border },
  input: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },
  suffix: { fontSize: 16, color: Colors.textMuted, fontFamily: Fonts.medium },
  errorText: { fontSize: 15, color: Colors.error, fontFamily: Fonts.medium, marginTop: 8 },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 20 },
  cancelBtn: { flex: 1, borderRadius: 14, minHeight: 52, paddingVertical: 14, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.card },
  cancelBtnText: { fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  confirmBtn: { flex: 1, borderRadius: 14, minHeight: 52, paddingVertical: 14, alignItems: "center", justifyContent: "center" },
  confirmBtnText: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.white },
});
