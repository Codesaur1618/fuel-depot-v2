import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { InfoRow, ListRow, Section, TopBar, list } from "@/components/ui/List";
import Colors, { Radius } from "@/constants/colors";
import { FUEL_TYPES, MAX_ORDER_LITRES } from "@/constants/delivery";
import { COMPANY_ADDRESS, COMPANY_LEGAL_NAME } from "@/constants/jamaica";
import { Fonts, money } from "@/constants/type";
import { useApp, FuelType } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const fuelName = (f: FuelType) => (f === "Diesel" ? "Diesel (ADO)" : f);

/** A plain text row that does something, like a link in phone settings */
function ActionRow({ text, onPress, color = Colors.primary }: { text: string; onPress: () => void; color?: string }) {
  return (
    <ListRow dense onPress={onPress} label={text}>
      <Text style={[list.rowTitle, { color, flex: 1 }]}>{text}</Text>
    </ListRow>
  );
}

export default function AdminSettingsScreen() {
  const { user, logout, allCustomers } = useAuth();
  const { allOrders, allInvoices, fuelPrices, setFuelPrice, businessSettings, updateBusinessSettings } = useApp();

  const [editingPrices, setEditingPrices] = useState(false);
  const [priceDraft, setPriceDraft] = useState<Record<FuelType, string>>({
    Diesel: String(fuelPrices.Diesel),
    ULSD: String(fuelPrices.ULSD),
    "Petrol 93": String(fuelPrices["Petrol 93"]),
    "Petrol 87": String(fuelPrices["Petrol 87"]),
    "Petrol 90": String(fuelPrices["Petrol 90"]),
  });
  const [editingBiz, setEditingBiz] = useState(false);
  const [trn, setTrn] = useState(businessSettings.trn);
  const [gct, setGct] = useState(String(businessSettings.gctPercent));

  const totalRevenue = allOrders.filter((o) => o.status === "delivered").reduce((s, o) => s + o.totalAmount, 0);
  const unpaidInvoices = allInvoices.filter((i) => i.status === "unpaid" || i.status === "overdue").length;
  const fuels = FUEL_TYPES.filter((f) => f in fuelPrices) as FuelType[];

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

  const startPrices = () => {
    setPriceDraft(Object.fromEntries(fuels.map((f) => [f, String(fuelPrices[f])])) as Record<FuelType, string>);
    setEditingPrices(true);
  };

  const savePrices = () => {
    fuels.forEach((ft) => {
      const n = parseFloat(priceDraft[ft]);
      if (n > 0) setFuelPrice(ft, n);
    });
    setEditingPrices(false);
    Alert.alert("Saved", "Fuel prices updated.");
  };

  const startBiz = () => {
    setTrn(businessSettings.trn);
    setGct(String(businessSettings.gctPercent));
    setEditingBiz(true);
  };

  const saveBiz = () => {
    const gctN = parseFloat(gct);
    updateBusinessSettings({
      trn: trn.trim() || businessSettings.trn,
      gctPercent: isNaN(gctN) ? businessSettings.gctPercent : Math.max(0, gctN),
    });
    setEditingBiz(false);
    Alert.alert("Saved", "Billing settings updated.");
  };

  return (
    <View style={styles.container}>
      <TopBar title="Settings" />
      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Section style={{ marginTop: 0 }}>
          <ListRow first>
            <Feather name="shield" size={22} color={Colors.textMuted} style={list.rowIcon} />
            <View style={list.rowBody}>
              <Text style={list.rowTitle}>{user?.name}</Text>
              <Text style={list.rowSub}>Administrator</Text>
            </View>
          </ListRow>
          <InfoRow label="Email" value={user?.email || ""} />
          <InfoRow label="Phone" value={user?.phone || ""} />
          <InfoRow label="Company" value={user?.company || COMPANY_LEGAL_NAME} />
        </Section>

        <Section
          title="Fuel prices, JMD per litre"
          footnote="ULSD default: provisional JMD 271.10/L reference (5 Nov 2026). Confirm your selling price. Petrol 93 needs a price before ordering."
        >
          {fuels.map((name, i) => (
            <ListRow key={name} first={i === 0} dense>
              <Text style={[list.infoLabel, { flex: 1, color: Colors.text }]}>{fuelName(name)}</Text>
              {editingPrices ? (
                <TextInput
                  style={styles.priceInput}
                  value={priceDraft[name]}
                  onChangeText={(t) => setPriceDraft((d) => ({ ...d, [name]: t }))}
                  keyboardType="decimal-pad"
                  accessibilityLabel={`${name} price`}
                />
              ) : (
                <Text style={list.amount}>{fuelPrices[name] > 0 ? money(fuelPrices[name]) : "Not set"}</Text>
              )}
            </ListRow>
          ))}
          {editingPrices ? (
            <>
              <ActionRow text="Save prices" onPress={savePrices} />
              <ActionRow text="Cancel" onPress={() => setEditingPrices(false)} color={Colors.textMuted} />
            </>
          ) : (
            <ActionRow text="Change prices" onPress={startPrices} />
          )}
        </Section>

        <Section title="Billing">
          {editingBiz ? (
            <>
              <ListRow first dense>
                <Text style={[list.infoLabel, { flex: 1 }]}>Company TRN</Text>
                <TextInput style={styles.priceInput} value={trn} onChangeText={setTrn} accessibilityLabel="Company TRN" />
              </ListRow>
              <ListRow dense>
                <Text style={[list.infoLabel, { flex: 1 }]}>GCT %</Text>
                <TextInput style={styles.priceInput} value={gct} onChangeText={setGct} keyboardType="decimal-pad" accessibilityLabel="GCT percent" />
              </ListRow>
              <ActionRow text="Save" onPress={saveBiz} />
              <ActionRow text="Cancel" onPress={() => setEditingBiz(false)} color={Colors.textMuted} />
            </>
          ) : (
            <>
              <InfoRow first label="TRN" value={businessSettings.trn} />
              <InfoRow label="GCT" value={`${businessSettings.gctPercent}%`} />
              <InfoRow label="Order size" value={`${businessSettings.minOrderLitres.toLocaleString()} – ${MAX_ORDER_LITRES} L`} />
              <ActionRow text="Change TRN or GCT" onPress={startBiz} />
            </>
          )}
        </Section>

        <Section title="All time">
          <InfoRow first label="Orders" value={allOrders.length.toLocaleString()} />
          <InfoRow label="Clients" value={String(allCustomers.length)} />
          <InfoRow label="Sales (delivered)" value={`JMD ${money(totalRevenue)}`} />
          <InfoRow label="Bills to collect" value={String(unpaidInvoices)} />
        </Section>

        <Section title="Company">
          <InfoRow first label="Name" value={COMPANY_LEGAL_NAME} />
          <InfoRow label="Address" value={COMPANY_ADDRESS} />
          <InfoRow label="Accounts" value="accounts2@fueldepot.com" />
        </Section>

        <Section style={{ marginTop: 28 }}>
          <ListRow first onPress={handleLogout} label="Sign out">
            <Text style={[list.rowTitle, { color: Colors.error, flex: 1 }]}>Sign out</Text>
          </ListRow>
        </Section>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 120 },
  priceInput: {
    width: 130,
    minHeight: 40,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    paddingHorizontal: 10,
    fontSize: 16,
    fontFamily: Fonts.medium,
    color: Colors.text,
    textAlign: "right",
  },
});
