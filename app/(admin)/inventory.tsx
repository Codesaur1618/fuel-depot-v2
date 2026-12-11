import { FUEL_LABELS } from "@/constants/delivery";
import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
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
import { DepotTank } from "@/components/ui/DepotTank";
import { FuelChip } from "@/components/ui/FuelTag";
import Colors, { FuelColors, Shadow } from "@/constants/colors";
import { Fonts, display } from "@/constants/type";
import { useApp, FuelType, InventoryItem } from "@/context/AppContext";

function formatNum(n: number) {
  return n.toLocaleString("en-JM", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function formatCurrency(n: number) {
  return `JMD ${n.toLocaleString("en-JM", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const FUEL_COLORS: Record<FuelType, string> = {
  Diesel: Colors.info,
  ULSD: "#8656b5",
  "Petrol 93": "#ab6730",
  "Petrol 87": Colors.primary,
  "Petrol 90": Colors.accent,
};

const FUEL_ICONS: Record<FuelType, string> = {
  Diesel: "droplet",
  ULSD: "droplet",
  "Petrol 93": "zap",
  "Petrol 87": "zap",
  "Petrol 90": "zap",
};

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

function AdjustModal({
  item,
  visible,
  onClose,
}: {
  item: InventoryItem | null;
  visible: boolean;
  onClose: () => void;
}) {
  const { adjustInventory } = useApp();
  const [mode, setMode] = useState<"restock" | "deduct" | "adjustment">("restock");
  const [litres, setLitres] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  if (!item) return null;

  const handleSubmit = () => {
    const amount = parseFloat(litres);
    if (!amount || amount <= 0) { setError("Enter a valid litre amount"); return; }
    if (!reason.trim()) { setError("Enter a reason"); return; }
    const delta = mode === "deduct" ? -amount : amount;
    adjustInventory(item.fuelType, delta, mode, reason.trim());
    setLitres("");
    setReason("");
    setError("");
    onClose();
  };

  const modeOptions: { label: string; value: typeof mode; icon: string; color: string }[] = [
    { label: "Restock", value: "restock", icon: "plus-circle", color: Colors.primary },
    { label: "Deduct", value: "deduct", icon: "minus-circle", color: Colors.error },
    { label: "Adjust", value: "adjustment", icon: "edit-2", color: Colors.accent },
  ];

  return (
    <KeyboardSafeModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose} />
      <View style={styles.modalSheet}>
        <View style={styles.modalHandle} />
        <Text style={styles.modalTitle}>Adjust stock – {FUEL_LABELS[item.fuelType]}</Text>
        <Text style={styles.modalSub}>
          Current: <Text style={{ color: Colors.text, fontFamily: Fonts.semibold }}>{formatNum(item.stockLitres)}L</Text>
        </Text>

        <View style={styles.modeRow}>
          {modeOptions.map((opt) => (
            <Pressable
              key={opt.value}
              style={[styles.modeBtn, mode === opt.value && { borderColor: opt.color, backgroundColor: opt.color + "1F" }]}
              onPress={() => setMode(opt.value)}
            >
              <Feather name={opt.icon as any} size={16} color={mode === opt.value ? opt.color : Colors.textMuted} />
              <Text style={[styles.modeBtnText, mode === opt.value && { color: opt.color }]}>{opt.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.fieldLabel}>Litres</Text>
        <View style={styles.inputWrap}>
          <Feather name="droplet" size={16} color={Colors.textMuted} />
          <TextInput
            style={styles.input}
            value={litres}
            onChangeText={(t) => { setLitres(t); setError(""); }}
            placeholder="e.g. 5000"
            placeholderTextColor={Colors.textMuted}
            keyboardType="numeric"
          />
          <Text style={styles.inputSuffix}>L</Text>
        </View>

        <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Reason or reference</Text>
        <View style={styles.inputWrap}>
          <Feather name="file-text" size={16} color={Colors.textMuted} />
          <TextInput
            style={styles.input}
            value={reason}
            onChangeText={(t) => { setReason(t); setError(""); }}
            placeholder="e.g. Tanker delivery #T-441"
            placeholderTextColor={Colors.textMuted}
          />
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.modalActions}>
          <Pressable style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </Pressable>
          <Pressable style={styles.confirmBtn} onPress={handleSubmit}>
            <Text style={styles.confirmBtnText}>Save</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardSafeModal>
  );
}

function InventoryCard({ item, onAdjust }: { item: InventoryItem; onAdjust: (item: InventoryItem) => void }) {
  const available = item.stockLitres - item.reservedLitres;
  const isLow = item.stockLitres <= item.lowStockThreshold;
  const color = FuelColors[item.fuelType].solid;
    const lastDate = item.lastRestocked
          ? new Date(item.lastRestocked).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
          : "never";

  return (
    <View style={[styles.card, Shadow.card, isLow && { borderColor: Colors.error, borderWidth: 1.5 }]}>
      <View style={styles.cardHeader}>
        <FuelChip fuel={item.fuelType} size={42} />
        <View style={{ flex: 1 }}>
          <Text style={styles.fuelName}>{item.fuelType}</Text>
          <Text style={styles.fuelSub}>Selling @ {formatCurrency(item.costPerLitre)}/L cost</Text>
        </View>
        {isLow && (
          <View style={styles.lowBadge}>
            <Feather name="alert-triangle" size={14} color={Colors.error} />
            <Text style={styles.lowBadgeText}>Low</Text>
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
        <Text style={styles.footerText}>
          Threshold: {formatNum(item.lowStockThreshold)}L · Restocked {lastDate}
        </Text>
        <Pressable
          style={({ pressed }) => [styles.adjustBtn, pressed && { opacity: 0.75 }]}
          onPress={() => onAdjust(item)}
        >
          <Feather name="sliders" size={16} color={Colors.primary} />
          <Text style={styles.adjustBtnText}>Adjust</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function InventoryScreen() {
  const insets = useSafeAreaInsets();
  const { inventory, inventoryTransactions, fuelPrices } = useApp();
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [showModal, setShowModal] = useState(false);

  const topPad = insets.top + 16;

  const totalValue = inventory.reduce((s, item) => s + item.stockLitres * fuelPrices[item.fuelType], 0);
  const lowItems = inventory.filter((i) => i.stockLitres <= i.lowStockThreshold);

  const recentTx = inventoryTransactions.slice(0, 10);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: 120 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>Inventory</Text>
          <Text style={styles.subheading}>Fuel stock management</Text>
        </View>
        {lowItems.length > 0 && (
          <View style={styles.alertBadge}>
            <Feather name="alert-triangle" size={15} color={Colors.error} />
            <Text style={styles.alertBadgeText}>{lowItems.length} low</Text>
          </View>
        )}
      </View>

      <View style={styles.summaryCard}>
        <Feather name="package" size={22} color={Colors.admin} />
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryLabel}>Total inventory value</Text>
          <Text style={styles.summaryAmount} numberOfLines={1} adjustsFontSizeToFit>{formatCurrency(totalValue)}</Text>
        </View>
      </View>

      {inventory.map((item) => (
        <InventoryCard
          key={item.fuelType}
          item={item}
          onAdjust={(i) => { setSelectedItem(i); setShowModal(true); }}
        />
      ))}

      {recentTx.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent adjustments</Text>
          <View style={styles.txList}>
            {recentTx.map((tx, i) => (
              <View key={tx.id} style={[styles.txRow, i < recentTx.length - 1 && { borderBottomWidth: 1, borderBottomColor: Colors.divider }]}>
                <View style={[styles.txDot, {
                  backgroundColor: tx.type === "restock" ? Colors.primary + "1F" : tx.type === "deduct" ? Colors.error + "1F" : Colors.accent + "1F"
                }]}>
                  <Feather
                    name={tx.type === "restock" ? "plus" : tx.type === "deduct" ? "minus" : "edit-2"}
                    size={14}
                    color={tx.type === "restock" ? Colors.primary : tx.type === "deduct" ? Colors.error : Colors.accent}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.txReason}>{tx.reason}</Text>
                  <Text style={styles.txMeta}>{tx.fuelType} · {new Date(tx.date).toLocaleDateString("en-JM", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</Text>
                </View>
                <Text style={[styles.txLitres, { color: tx.type === "restock" ? Colors.primary : tx.type === "deduct" ? Colors.error : Colors.accent }]}>
                  {tx.type === "deduct" ? "-" : "+"}{formatNum(tx.litres)}L
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <AdjustModal item={selectedItem} visible={showModal} onClose={() => setShowModal(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 },
  heading: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text },
  subheading: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  alertBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: Colors.errorTint, borderRadius: 999,
    paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: Colors.error + "40",
  },
  alertBadgeText: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.error },
  summaryCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: Colors.border,
  },
  summaryLabel: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.medium, marginBottom: 4 },
  summaryAmount: { ...display(24), color: Colors.text },
  card: {
    backgroundColor: Colors.card, borderRadius: 16, padding: 16,
    marginBottom: 14, borderColor: "transparent",
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  fuelIcon: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  fuelName: { flexShrink: 1, fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  fuelSub: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  lowBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: Colors.errorTint, borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  lowBadgeText: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.error },
  stockNums: { flexDirection: "row", marginBottom: 14 },
  stockNumItem: { flex: 1, alignItems: "center" },
  stockDivider: { width: 1, backgroundColor: Colors.divider },
  stockBig: { fontSize: 18, fontFamily: Fonts.bold },
  stockSmall: { fontSize: 13, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  barTrack: { height: 8, backgroundColor: Colors.border, borderRadius: 4, marginBottom: 14, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4 },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  footerText: { fontSize: 13, color: Colors.textMuted, fontFamily: Fonts.regular, flex: 1 },
  adjustBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    backgroundColor: Colors.card, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 10, minHeight: 44,
    borderWidth: 1.5, borderColor: Colors.primary,
  },
  adjustBtnText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.primary },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 12 },
  txList: { backgroundColor: Colors.card, borderRadius: 16, borderWidth: 1, borderColor: Colors.border },
  txRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  txDot: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  txReason: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium },
  txMeta: { fontSize: 13, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  txLitres: { fontSize: 15, fontFamily: Fonts.bold },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(18,18,18,0.45)" },
  modalSheet: {
    backgroundColor: Colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 40, borderWidth: 1, borderColor: Colors.border,
  },
  modalHandle: { width: 40, height: 4, backgroundColor: Colors.border, borderRadius: 2, alignSelf: "center", marginBottom: 20 },
  modalTitle: { fontSize: 20, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 4 },
  modalSub: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginBottom: 16 },
  modeRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  modeBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 10, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  modeBtnText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.textMuted },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 8 },
  inputWrap: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.card,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 50,
    gap: 10, borderWidth: 1, borderColor: Colors.border,
  },
  input: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },
  inputSuffix: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.medium },
  errorText: { fontSize: 14, color: Colors.error, fontFamily: Fonts.medium, marginTop: 8 },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 20 },
  cancelBtn: {
    flex: 1, borderRadius: 14, paddingVertical: 14, minHeight: 50, alignItems: "center", justifyContent: "center",
    borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.card,
  },
  cancelBtnText: { fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  confirmBtn: {
    flex: 1, borderRadius: 14, paddingVertical: 14, minHeight: 50, alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.primary,
  },
  confirmBtnText: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.white },
});
