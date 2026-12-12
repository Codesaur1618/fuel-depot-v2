import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardSafeModal } from "@/components/KeyboardSafeModal";
import { FuelChip } from "@/components/ui/FuelTag";
import { InfoRow, ListRow, Section, Segmented, TopBar, list } from "@/components/ui/List";
import Colors, { Radius } from "@/constants/colors";
import { FUEL_TYPES, TANK_CAPACITY_LITRES } from "@/constants/delivery";
import { Fonts, litres, money } from "@/constants/type";
import { useApp, InventoryItem } from "@/context/AppContext";

type Mode = "restock" | "deduct" | "adjustment";
const MODES: { label: string; value: Mode }[] = [
  { label: "Add fuel", value: "restock" },
  { label: "Take out", value: "deduct" },
  { label: "Correct", value: "adjustment" },
];

const fuelName = (f: string) => (f === "Diesel" ? "Diesel (ADO)" : f);

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function AdjustModal({ item, visible, onClose }: { item: InventoryItem | null; visible: boolean; onClose: () => void }) {
  const { adjustInventory } = useApp();
  const [mode, setMode] = useState<Mode>("restock");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  if (!item) return null;

  const close = () => {
    setAmount("");
    setReason("");
    setError("");
    onClose();
  };

  const handleSubmit = () => {
    const n = parseFloat(amount);
    if (!n || n <= 0) {
      setError("Enter how many litres");
      return;
    }
    if (!reason.trim()) {
      setError("Enter a reason, like the tanker number");
      return;
    }
    adjustInventory(item.fuelType, mode === "deduct" ? -n : n, mode, reason.trim());
    close();
  };

  return (
    <KeyboardSafeModal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.modalOverlay} onPress={close} />
      <View style={styles.modalSheet}>
        <View style={styles.modalHandle} />
        <Text style={styles.modalTitle}>{fuelName(item.fuelType)}</Text>
        <Text style={styles.modalSub}>In the tank now: {litres(item.stockLitres)} L</Text>

        <Segmented options={MODES} value={mode} onChange={setMode} />

        <Text style={styles.fieldLabel}>Litres</Text>
        <TextInput
          style={styles.input}
          value={amount}
          onChangeText={(t) => {
            setAmount(t);
            setError("");
          }}
          placeholder="How many litres"
          placeholderTextColor={Colors.textMuted}
          keyboardType="numeric"
          accessibilityLabel="Litres"
        />

        <Text style={styles.fieldLabel}>Reason</Text>
        <TextInput
          style={styles.input}
          value={reason}
          onChangeText={(t) => {
            setReason(t);
            setError("");
          }}
          placeholder="Tanker number or a short note"
          placeholderTextColor={Colors.textMuted}
          accessibilityLabel="Reason"
        />

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable
          style={({ pressed }) => [list.wideBtn, { backgroundColor: Colors.primary, marginTop: 20 }, pressed && { opacity: 0.85 }]}
          onPress={handleSubmit}
          accessibilityRole="button"
        >
          <Text style={[list.wideBtnText, { color: Colors.white }]}>Save</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.7 }]} onPress={close} accessibilityRole="button">
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </Pressable>
      </View>
    </KeyboardSafeModal>
  );
}

function TankRow({ item, first, onAdjust }: { item: InventoryItem; first: boolean; onAdjust: () => void }) {
  const cap = TANK_CAPACITY_LITRES[item.fuelType] ?? 10000;
  const free = Math.max(0, item.stockLitres - item.reservedLitres);
  const isLow = item.stockLitres <= item.lowStockThreshold;
  const pct = Math.round((Math.min(item.stockLitres, cap) / cap) * 100);
  return (
    <ListRow first={first} onPress={onAdjust} label={`Change ${item.fuelType} stock`}>
      <FuelChip fuel={item.fuelType} size={36} />
      <View style={list.rowBody}>
        <Text style={list.rowTitle}>
          {fuelName(item.fuelType)}
          {isLow ? <Text style={{ color: Colors.error }}> · Low</Text> : null}
        </Text>
        <Text style={[list.rowSub, { color: Colors.text }]}>
          {litres(item.stockLitres)} L · {pct}% full
        </Text>
        <Text style={list.rowSub}>
          {litres(free)} free · {litres(item.reservedLitres)} booked
        </Text>
        <Text style={list.rowSub}>
          Reorder at {litres(item.lowStockThreshold)} · {item.lastRestocked ? `filled ${shortDate(item.lastRestocked)}` : "never filled"}
        </Text>
      </View>
      <Feather name="chevron-right" size={18} color={Colors.textMuted} />
    </ListRow>
  );
}

export default function StockScreen() {
  const { inventory, inventoryTransactions, fuelPrices } = useApp();
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [showModal, setShowModal] = useState(false);

  const totalValue = inventory.reduce((s, item) => s + item.stockLitres * fuelPrices[item.fuelType], 0);
  const lowItems = inventory.filter((i) => i.stockLitres <= i.lowStockThreshold);
  const recentTx = inventoryTransactions.slice(0, 10);

  return (
    <View style={styles.container}>
      <TopBar title="Stock" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Section style={{ marginTop: 0 }} footnote="Value at today's selling prices.">
          <InfoRow first label="Stock value" value={`JMD ${money(totalValue)}`} bold />
          <ListRow dense>
            <Text style={[list.infoLabel, { flex: 1 }]}>Low on stock</Text>
            <Text style={[list.amount, lowItems.length ? { color: Colors.error } : null]}>
              {lowItems.length ? lowItems.map((i) => i.fuelType).join(", ") : "None"}
            </Text>
          </ListRow>
        </Section>

        <Section title="Tanks" footnote="Tap a tank to add fuel, take some out, or correct the count.">
          {[...inventory].sort((a, b) => FUEL_TYPES.indexOf(a.fuelType) - FUEL_TYPES.indexOf(b.fuelType)).map((item, i) => (
            <TankRow
              key={item.fuelType}
              item={item}
              first={i === 0}
              onAdjust={() => {
                setSelectedItem(item);
                setShowModal(true);
              }}
            />
          ))}
        </Section>

        {recentTx.length > 0 && (
          <Section title="Recent changes">
            {recentTx.map((tx, i) => {
              const out = tx.type === "deduct";
              return (
                <ListRow key={tx.id} first={i === 0} dense>
                  <View style={list.rowBody}>
                    <Text style={list.rowTitle} numberOfLines={1}>
                      {tx.reason}
                    </Text>
                    <Text style={list.rowSub}>
                      {fuelName(tx.fuelType)} ·{" "}
                      {new Date(tx.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    </Text>
                  </View>
                  <Text style={[list.amount, { color: out ? Colors.error : Colors.primary }]}>
                    {out ? "−" : "+"}
                    {litres(tx.litres)} L
                  </Text>
                </ListRow>
              );
            })}
          </Section>
        )}
      </ScrollView>

      <AdjustModal item={selectedItem} visible={showModal} onClose={() => setShowModal(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 120 },
  // Sheet
  modalOverlay: { flex: 1, backgroundColor: "rgba(18,18,18,0.45)" },
  modalSheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: 20,
    paddingBottom: 36,
  },
  modalHandle: { width: 40, height: 4, backgroundColor: Colors.border, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  modalTitle: { fontSize: 20, fontFamily: Fonts.semibold, color: Colors.text },
  modalSub: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 4, marginBottom: 16 },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.textMuted, marginTop: 16, marginBottom: 6, marginLeft: 4 },
  input: {
    backgroundColor: Colors.card,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    minHeight: 46,
    fontSize: 16,
    fontFamily: Fonts.regular,
    color: Colors.text,
  },
  errorText: { fontSize: 14, color: Colors.error, fontFamily: Fonts.medium, marginTop: 10 },
  cancelBtn: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 4 },
  cancelBtnText: { fontSize: 16, color: Colors.textMuted, fontFamily: Fonts.medium },
});
