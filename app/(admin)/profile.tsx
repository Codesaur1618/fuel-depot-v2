import { FUEL_LABELS } from "@/constants/delivery";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { COMPANY_LEGAL_NAME, COMPANY_ADDRESS } from "@/constants/jamaica";
import { useAuth } from "@/context/AuthContext";
import { useApp, FuelType } from "@/context/AppContext";

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoLeft}>
        <Feather name={icon as any} size={16} color={Colors.textMuted} />
        <Text style={styles.infoLabel}>{label}</Text>
      </View>
      <Text style={styles.infoValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

export default function AdminProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const {
    allOrders,
    allInvoices,
    fuelPrices,
    setFuelPrice,
    businessSettings,
    updateBusinessSettings,
  } = useApp();
  const { allCustomers } = useAuth();

  const [editingPrices, setEditingPrices] = useState(false);
  const [priceDraft, setPriceDraft] = useState<Record<FuelType, string>>({
    Diesel: String(fuelPrices.Diesel),
    ULSD: String(fuelPrices.ULSD),
    "Petrol 93": String(fuelPrices["Petrol 93"]),
    "Petrol 87": String(fuelPrices["Petrol 87"]),
    "Petrol 90": String(fuelPrices["Petrol 90"]),
  });
  const [trn, setTrn] = useState(businessSettings.trn);
  const [gct, setGct] = useState(String(businessSettings.gctPercent));

  const [editingBiz, setEditingBiz] = useState(false);

  const topPad = insets.top + 16;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom + 20;

  const totalOrders = allOrders.length;
  const totalRevenue = allOrders
    .filter((o) => o.status === "delivered")
    .reduce((s, o) => s + o.totalAmount, 0);
  const totalCustomers = allCustomers.length;
  const unpaidInvoices = allInvoices.filter(
    (i) => i.status === "unpaid" || i.status === "overdue"
  ).length;

  const handleLogout = async () => {
    if (Platform.OS === "web") {
      await logout();
      router.replace("/login");
      return;
    }
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/login");
        },
      },
    ]);
  };

  const savePrices = () => {
    (Object.keys(priceDraft) as FuelType[]).forEach((ft) => {
      const n = parseFloat(priceDraft[ft]);
      if (n > 0) setFuelPrice(ft, n);
    });
    setEditingPrices(false);
    Alert.alert("Saved", "Fuel prices updated.");
  };

  const saveBiz = () => {
    const gctN = parseFloat(gct);

    updateBusinessSettings({
      trn: trn.trim() || businessSettings.trn,
      gctPercent: isNaN(gctN) ? businessSettings.gctPercent : Math.max(0, gctN),

    });
    setEditingBiz(false);
    Alert.alert("Saved", "Business settings updated.");
  };

  return (
    <KeyboardAwareScrollViewCompat
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad, paddingBottom: bottomPad + 100 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Settings</Text>

      <View style={styles.adminCard}>
        <View style={styles.adminCardTop}>
          <View style={styles.adminAvatar}>
            <Feather name="shield" size={28} color={Colors.admin} />
          </View>
          <View style={styles.adminInfo}>
            <Text style={styles.adminName}>{user?.name}</Text>
            <View style={styles.adminRoleBadge}>
              <Feather name="shield" size={14} color={Colors.admin} />
              <Text style={styles.adminRoleText}>Administrator</Text>
            </View>
          </View>
        </View>
        <View style={styles.divider} />
        <InfoRow icon="mail" label="Email" value={user?.email || ""} />
        <View style={styles.divider} />
        <InfoRow icon="phone" label="Phone" value={user?.phone || ""} />
        <View style={styles.divider} />
        <InfoRow icon="building" label="Company" value={user?.company || COMPANY_LEGAL_NAME} />
      </View>

      <Text style={styles.sectionTitle}>Business overview</Text>
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalOrders}</Text>
          <Text style={styles.statLabel}>Total orders</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalCustomers}</Text>
          <Text style={styles.statLabel}>Customers</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statValue, { fontSize: 18 }]}>
            JMD {(totalRevenue / 1000000).toFixed(2)}M
          </Text>
          <Text style={styles.statLabel}>Revenue</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statValue, unpaidInvoices > 0 && { color: Colors.accent }]}>
            {unpaidInvoices}
          </Text>
          <Text style={styles.statLabel}>Unpaid bills</Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Fuel prices (JMD/L)</Text>
        <Pressable style={styles.editBtn} onPress={() => setEditingPrices(!editingPrices)}>
          <Text style={styles.editLink}>{editingPrices ? "Cancel" : "Edit"}</Text>
        </Pressable>
      </View>
      <View style={styles.card}>
        {(Object.keys(fuelPrices) as FuelType[]).map((name, i, arr) => (
          <View key={name}>
            <View style={styles.priceRow}>
              <Text style={styles.fuelName}>{FUEL_LABELS[name]}</Text>
              {editingPrices ? (
                <TextInput
                  style={styles.priceInput}
                  value={priceDraft[name]}
                  onChangeText={(t) => setPriceDraft((d) => ({ ...d, [name]: t }))}
                  keyboardType="decimal-pad"
                />
              ) : (
                <Text style={styles.fuelPrice}>JMD {fuelPrices[name].toFixed(2)}</Text>
              )}
            </View>
            {i < arr.length - 1 && <View style={styles.divider} />}
          </View>
        ))}
        {editingPrices ? (
          <PrimaryButton label="Save prices" icon="save" onPress={savePrices} style={{ marginTop: 12 }} />
        ) : null}
      </View>

      <Text style={styles.infoLabel}>ULSD default: provisional JMD 271.10/L reference (5 Nov 2026). Confirm your selling price. Petrol 93 needs a price before ordering.</Text>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Billing & orders</Text>
        <Pressable style={styles.editBtn} onPress={() => setEditingBiz(!editingBiz)}>
          <Text style={styles.editLink}>{editingBiz ? "Cancel" : "Edit"}</Text>
        </Pressable>
      </View>
      <View style={styles.card}>
        {editingBiz ? (
          <>
            <Text style={styles.fieldLabel}>Company TRN</Text>
            <TextInput style={styles.textInput} value={trn} onChangeText={setTrn} />
            <Text style={styles.fieldLabel}>GCT %</Text>
            <TextInput
              style={styles.textInput}
              value={gct}
              onChangeText={setGct}
              keyboardType="decimal-pad"
            />
            <Text style={styles.fieldLabel}>Delivery quantity: 100–400 litres (400 litres per unit)</Text>
            <PrimaryButton label="Save settings" icon="save" onPress={saveBiz} style={{ marginTop: 12 }} />
          </>
        ) : (
          <>
            <InfoRow icon="hash" label="TRN" value={businessSettings.trn} />
            <View style={styles.divider} />
            <InfoRow icon="percent" label="GCT" value={`${businessSettings.gctPercent}%`} />
            <View style={styles.divider} />
            <InfoRow
              icon="layers"
              label="Min order"
              value={`${businessSettings.minOrderLitres.toLocaleString()} L`}
            />
          </>
        )}
      </View>

      <Text style={styles.sectionTitle}>Company</Text>
      <View style={styles.card}>
        <InfoRow icon="building" label="Name" value={COMPANY_LEGAL_NAME} />
        <View style={styles.divider} />
        <InfoRow icon="map-pin" label="Address" value={COMPANY_ADDRESS} />
        <View style={styles.divider} />
        <InfoRow icon="mail" label="Accounts" value="accounts2@fueldepot.com" />
      </View>

      <Pressable
        style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.75 }]}
        onPress={handleLogout}
      >
        <Feather name="log-out" size={18} color={Colors.error} />
        <Text style={styles.logoutText}>Sign out</Text>
      </Pressable>
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  title: {
    fontSize: 28,
    fontFamily: Fonts.bold,
    color: Colors.text,
    marginBottom: 20,
  },
  adminCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 24,
  },
  adminCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 14,
  },
  adminAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.admin + "1F",
    borderWidth: 2,
    borderColor: Colors.admin + "40",
    alignItems: "center",
    justifyContent: "center",
  },
  adminInfo: { flex: 1 },
  adminName: { fontSize: 20, fontFamily: Fonts.bold, color: Colors.text },
  adminRoleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
    backgroundColor: Colors.admin + "1F",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  adminRoleText: {
    fontSize: 13,
    fontFamily: Fonts.bold,
    color: Colors.admin,
  },
  divider: { height: 1, backgroundColor: Colors.divider, marginVertical: 8 },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },
  infoLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  infoLabel: {
    fontSize: 15,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
  },
  infoValue: {
    fontSize: 15,
    color: Colors.text,
    fontFamily: Fonts.medium,
    maxWidth: "58%",
    textAlign: "right",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: Fonts.bold,
    color: Colors.text,
    marginBottom: 12,
  },
  editBtn: {
    minHeight: 44,
    justifyContent: "center",
    paddingLeft: 12,
    marginBottom: 12,
  },
  editLink: {
    fontSize: 15,
    color: Colors.primary,
    fontFamily: Fonts.semibold,
  },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 24 },
  statCard: {
    width: "47.5%",
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: { fontSize: 22, fontFamily: Fonts.bold, color: Colors.text },
  statLabel: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.medium },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 24,
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    minHeight: 44,
  },
  fuelName: { flexShrink: 1, fontSize: 16, color: Colors.text, fontFamily: Fonts.medium },
  fuelPrice: {
    fontSize: 16,
    color: Colors.text,
    fontFamily: Fonts.semibold,
  },
  priceInput: {
    width: 120,
    minHeight: 44,
    backgroundColor: Colors.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: Colors.text,
    fontFamily: Fonts.medium,
    fontSize: 16,
    textAlign: "right",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  fieldLabel: {
    fontSize: 15,
    fontFamily: Fonts.semibold,
    color: Colors.text,
    marginBottom: 8,
    marginTop: 10,
  },
  textInput: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 50,
    color: Colors.text,
    fontFamily: Fonts.regular,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.error,
    backgroundColor: Colors.card,
  },
  logoutText: { fontSize: 16, color: Colors.error, fontFamily: Fonts.semibold },
});
