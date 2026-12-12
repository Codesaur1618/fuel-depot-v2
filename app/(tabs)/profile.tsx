import { Feather } from "@expo/vector-icons";
import * as Location from "expo-location";
import { router } from "expo-router";
import React, { useState } from "react";
import { ActivityIndicator, Alert, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { InfoRow, ListRow, Section, TopBar, list } from "@/components/ui/List";
import Colors, { Radius } from "@/constants/colors";
import { COMPANY_LEGAL_NAME, COMPANY_PHONE } from "@/constants/jamaica";
import { Fonts, litres } from "@/constants/type";
import { FuelType, useApp } from "@/context/AppContext";
import { BuyerPreferences, useAuth } from "@/context/AuthContext";

const FUEL_OPTIONS: FuelType[] = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"];
const DELIVERY_TIMES = ["Morning (10:00 AM–1:00 PM)", "Afternoon (2:00 PM–5:00 PM)"];
const ACCOUNTS_EMAIL = "accounts2@fueldepot.com";

const fuelName = (f: string) => (f === "Diesel" ? "Diesel (ADO)" : f);

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  suffix,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: "phone-pad" | "numeric" | "default";
  multiline?: boolean;
  suffix?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          style={[styles.input, multiline && { minHeight: 64, textAlignVertical: "top" }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder ?? label}
          placeholderTextColor={Colors.textMuted}
          keyboardType={keyboardType}
          multiline={multiline}
          accessibilityLabel={label}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.chip, on && styles.chipOn]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
    >
      <Text style={[styles.chipText, on && { color: Colors.white }]}>{label}</Text>
    </Pressable>
  );
}

function FormButtons({ onSave, onCancel, saveLabel = "Save" }: { onSave: () => void; onCancel: () => void; saveLabel?: string }) {
  return (
    <View style={styles.formBtns}>
      <Pressable
        style={({ pressed }) => [list.wideBtn, styles.cancelBtn, pressed && { opacity: 0.7 }]}
        onPress={onCancel}
        accessibilityRole="button"
      >
        <Text style={[list.wideBtnText, { color: Colors.text }]}>Cancel</Text>
      </Pressable>
      <Pressable
        style={({ pressed }) => [list.wideBtn, styles.saveBtn, pressed && { opacity: 0.85 }]}
        onPress={onSave}
        accessibilityRole="button"
      >
        <Text style={[list.wideBtnText, { color: Colors.onPrimary }]}>{saveLabel}</Text>
      </Pressable>
    </View>
  );
}

function EditLink({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={label}>
      <Text style={styles.editLink}>Edit</Text>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { user, logout, updateCurrentUser } = useAuth();
  const { getCustomerOrders, getCustomerInvoices } = useApp();

  // Profile
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [company, setCompany] = useState(user?.company || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(user?.address || "");

  // Delivery location
  const [editingLocation, setEditingLocation] = useState(false);
  const [locationLabel, setLocationLabel] = useState(user?.deliveryLocation?.label || "");
  const [locationAddress, setLocationAddress] = useState(user?.deliveryLocation?.address || "");
  const [gettingGPS, setGettingGPS] = useState(false);
  const [locationLat, setLocationLat] = useState(user?.deliveryLocation?.lat);
  const [locationLng, setLocationLng] = useState(user?.deliveryLocation?.lng);

  // Preferences
  const [editingPrefs, setEditingPrefs] = useState(false);
  const [prefFuel, setPrefFuel] = useState<FuelType | undefined>(user?.buyerPreferences?.preferredFuel as FuelType | undefined);
  const [prefQty, setPrefQty] = useState(user?.buyerPreferences?.preferredQuantity?.toString() || "");
  const [prefTime, setPrefTime] = useState(user?.buyerPreferences?.preferredDeliveryTime || "");
  const [prefNotes, setPrefNotes] = useState(user?.buyerPreferences?.notes || "");

  const orders = getCustomerOrders(user?.id || "");
  const invoices = getCustomerInvoices(user?.id || "");
  const delivered = orders.filter((o) => o.status === "delivered");
  const totalLitres = delivered.reduce((s, o) => s + (o.litresDelivered ?? o.quantity), 0);
  const toPay = invoices.filter((i) => i.status === "unpaid" || i.status === "overdue").length;
  const prefs = user?.buyerPreferences;
  const hasPrefs = !!prefs && Object.values(prefs).some(Boolean);

  const handleSave = async () => {
    await updateCurrentUser({ name, company, phone, address });
    setEditing(false);
  };

  const handleSaveLocation = async () => {
    await updateCurrentUser({
      deliveryLocation: {
        address: locationAddress.trim(),
        label: locationLabel.trim() || undefined,
        lat: locationLat,
        lng: locationLng,
      },
    });
    setEditingLocation(false);
  };

  const handleSavePrefs = async () => {
    const next: BuyerPreferences = {};
    if (prefFuel) next.preferredFuel = prefFuel;
    if (prefQty && parseFloat(prefQty) > 0) next.preferredQuantity = Math.min(400, Math.max(100, parseFloat(prefQty)));
    if (prefTime) next.preferredDeliveryTime = prefTime;
    if (prefNotes.trim()) next.notes = prefNotes.trim();
    await updateCurrentUser({ buyerPreferences: next });
    setEditingPrefs(false);
  };

  const handleGetGPS = async () => {
    if (Platform.OS === "web") {
      if (navigator.geolocation) {
        setGettingGPS(true);
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setLocationLat(pos.coords.latitude);
            setLocationLng(pos.coords.longitude);
            if (!locationAddress) {
              setLocationAddress(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
            }
            setGettingGPS(false);
          },
          () => setGettingGPS(false),
        );
      }
      return;
    }
    setGettingGPS(true);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      setGettingGPS(false);
      return;
    }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setLocationLat(loc.coords.latitude);
    setLocationLng(loc.coords.longitude);
    if (!locationAddress) {
      const [geo] = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      if (geo) setLocationAddress([geo.street, geo.city, geo.region].filter(Boolean).join(", "));
    }
    setGettingGPS(false);
  };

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

  return (
    <View style={styles.container}>
      <TopBar title="Account" />
      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile */}
        <Section style={{ marginTop: 4 }}>
          {editing ? (
            <View style={styles.form}>
              <Field label="Full name" value={name} onChangeText={setName} />
              <Field label="Company" value={company} onChangeText={setCompany} />
              <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              <Field label="Address" value={address} onChangeText={setAddress} />
              <FormButtons onSave={handleSave} onCancel={() => setEditing(false)} />
            </View>
          ) : (
            <>
              <ListRow first>
                <View style={list.rowBody}>
                  <Text style={styles.name}>{user?.name}</Text>
                  <Text style={list.rowSub}>
                    {user?.company}
                    {user?.accountNumber ? ` · ${user.accountNumber}` : ""}
                  </Text>
                </View>
                <EditLink onPress={() => setEditing(true)} label="Edit profile" />
              </ListRow>
              <InfoRow label="Email" value={user?.email || ""} />
              <InfoRow label="Phone" value={user?.phone || "Not set"} />
              <InfoRow label="Address" value={user?.address || "Not set"} />
            </>
          )}
        </Section>

        {/* Delivery location */}
        <Section title="Delivery location">
          {editingLocation ? (
            <View style={styles.form}>
              <Field label="Name for this place (optional)" value={locationLabel} onChangeText={setLocationLabel} placeholder="Main yard, Site B" />
              <Field label="Address" value={locationAddress} onChangeText={setLocationAddress} placeholder="Street, town, parish" />
              {locationLat && locationLng ? (
                <Text style={styles.gpsText}>
                  GPS {locationLat.toFixed(5)}, {locationLng.toFixed(5)}
                </Text>
              ) : null}
              <Pressable
                style={({ pressed }) => [list.wideBtn, styles.outlineBtn, pressed && { opacity: 0.7 }]}
                onPress={handleGetGPS}
                disabled={gettingGPS}
                accessibilityRole="button"
              >
                {gettingGPS ? (
                  <ActivityIndicator size="small" color={Colors.primary} />
                ) : (
                  <Feather name="crosshair" size={16} color={Colors.primary} />
                )}
                <Text style={[list.wideBtnText, { color: Colors.primary, fontSize: 16 }]}>
                  {gettingGPS ? "Finding you..." : "Use my location"}
                </Text>
              </Pressable>
              <FormButtons onSave={handleSaveLocation} onCancel={() => setEditingLocation(false)} />
            </View>
          ) : user?.deliveryLocation?.address ? (
            <ListRow first>
              <View style={list.rowBody}>
                <Text style={list.rowTitle}>{user.deliveryLocation.label || user.deliveryLocation.address}</Text>
                {user.deliveryLocation.label ? <Text style={list.rowSub}>{user.deliveryLocation.address}</Text> : null}
                {user.deliveryLocation.lat && user.deliveryLocation.lng ? (
                  <Text style={list.rowSub}>GPS pin saved</Text>
                ) : null}
              </View>
              <EditLink onPress={() => setEditingLocation(true)} label="Edit delivery location" />
            </ListRow>
          ) : (
            <ListRow first onPress={() => setEditingLocation(true)} label="Add delivery location">
              <Feather name="plus" size={18} color={Colors.primary} />
              <Text style={[list.rowTitle, list.rowBody, { color: Colors.primary }]}>Add delivery location</Text>
            </ListRow>
          )}
        </Section>

        {/* Preferences */}
        <Section title="Usual order">
          {editingPrefs ? (
            <View style={styles.form}>
              <Text style={styles.fieldLabel}>Fuel</Text>
              <View style={styles.chipRow}>
                {FUEL_OPTIONS.map((f) => (
                  <Choice key={f} label={fuelName(f)} on={prefFuel === f} onPress={() => setPrefFuel(prefFuel === f ? undefined : f)} />
                ))}
              </View>
              <Field label="Litres" value={prefQty} onChangeText={setPrefQty} placeholder="100 to 400" keyboardType="numeric" suffix="L" />
              <Text style={styles.fieldLabel}>Time</Text>
              <View style={styles.chipRow}>
                {DELIVERY_TIMES.map((t) => (
                  <Choice key={t} label={t} on={prefTime === t} onPress={() => setPrefTime(prefTime === t ? "" : t)} />
                ))}
              </View>
              <Field label="Note for the driver" value={prefNotes} onChangeText={setPrefNotes} placeholder="Gate code, tank location" multiline />
              <FormButtons onSave={handleSavePrefs} onCancel={() => setEditingPrefs(false)} />
            </View>
          ) : hasPrefs ? (
            <>
              <ListRow first>
                <Text style={[list.rowTitle, list.rowBody]}>
                  {[
                    prefs?.preferredQuantity ? `${prefs.preferredQuantity} L` : "",
                    prefs?.preferredFuel ? fuelName(prefs.preferredFuel) : "",
                  ]
                    .filter(Boolean)
                    .join(" ") || "Usual order"}
                </Text>
                <EditLink onPress={() => setEditingPrefs(true)} label="Edit usual order" />
              </ListRow>
              {prefs?.preferredDeliveryTime ? <InfoRow label="Time" value={prefs.preferredDeliveryTime} /> : null}
              {prefs?.notes ? <InfoRow label="Note" value={prefs.notes} /> : null}
            </>
          ) : (
            <ListRow first onPress={() => setEditingPrefs(true)} label="Set usual order">
              <Feather name="plus" size={18} color={Colors.primary} />
              <Text style={[list.rowTitle, list.rowBody, { color: Colors.primary }]}>Set your usual order</Text>
            </ListRow>
          )}
        </Section>

        {/* Activity */}
        <Section title="Your activity">
          <InfoRow first label="Deliveries" value={litres(delivered.length)} />
          <InfoRow label="Litres delivered" value={`${litres(totalLitres)} L`} />
          <InfoRow label="Bills to pay" value={String(toPay)} />
        </Section>

        {/* Contact */}
        <Section title={COMPANY_LEGAL_NAME}>
          <ListRow first onPress={() => Linking.openURL(`tel:${COMPANY_PHONE.replace(/[^0-9+]/g, "")}`)} label="Call The Fuel Depot">
            <Feather name="phone" size={18} color={Colors.textMuted} />
            <Text style={[list.rowTitle, list.rowBody]}>Call us</Text>
            <Text style={list.rowSub}>{COMPANY_PHONE}</Text>
          </ListRow>
          <ListRow onPress={() => Linking.openURL(`mailto:${ACCOUNTS_EMAIL}`)} label="Email accounts">
            <Feather name="mail" size={18} color={Colors.textMuted} />
            <Text style={[list.rowTitle, list.rowBody]}>Accounts</Text>
            <Text style={list.rowSub}>{ACCOUNTS_EMAIL}</Text>
          </ListRow>
        </Section>

        <Section style={{ marginTop: 28 }}>
          <ListRow first onPress={handleLogout} label="Sign out">
            <Text style={[list.rowTitle, list.rowBody, { color: Colors.error, textAlign: "center" }]}>Sign out</Text>
          </ListRow>
        </Section>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 140 },
  name: { fontSize: 18, fontFamily: Fonts.semibold, color: Colors.text },
  editLink: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.primary },
  gpsText: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted, marginBottom: 12 },

  form: { padding: 16 },
  field: { marginBottom: 14 },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.textMuted, marginBottom: 8 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  input: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16, paddingVertical: 12 },
  suffix: { fontSize: 16, color: Colors.textMuted, fontFamily: Fonts.medium },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  chip: {
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: "center",
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  chipOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium },
  formBtns: { flexDirection: "row", gap: 10, marginTop: 6 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.card },
  saveBtn: { flex: 1, backgroundColor: Colors.primary },
  outlineBtn: { borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.card, marginBottom: 12 },
});
