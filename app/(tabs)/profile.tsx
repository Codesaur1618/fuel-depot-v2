import { FUEL_LABELS } from "@/constants/delivery";
import { Feather } from "@expo/vector-icons";
import * as Location from "expo-location";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "@/components/BrandLogo";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { useAuth, BuyerPreferences } from "@/context/AuthContext";
import { useApp, FuelType } from "@/context/AppContext";

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoLeft}>
        <Feather name={icon as any} size={16} color={Colors.textMuted} />
        <Text style={styles.infoLabel}>{label}</Text>
      </View>
      <Text style={styles.infoValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const FUEL_OPTIONS: FuelType[] = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"];
const DELIVERY_TIMES = ["Morning (10:00 AM–1:00 PM)", "Afternoon (2:00 PM–5:00 PM)"];

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, updateCurrentUser } = useAuth();
  const { getCustomerOrders, getCustomerInvoices } = useApp();

  // Edit profile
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

  // Buyer preferences
  const [editingPrefs, setEditingPrefs] = useState(false);
  const [prefFuel, setPrefFuel] = useState<FuelType | undefined>(user?.buyerPreferences?.preferredFuel as FuelType | undefined);
  const [prefQty, setPrefQty] = useState(user?.buyerPreferences?.preferredQuantity?.toString() || "");
  const [prefTime, setPrefTime] = useState(user?.buyerPreferences?.preferredDeliveryTime || "");
  const [prefNotes, setPrefNotes] = useState(user?.buyerPreferences?.notes || "");

  const orders = getCustomerOrders(user?.id || "");
  const invoices = getCustomerInvoices(user?.id || "");
  const delivered = orders.filter((o) => o.status === "delivered").length;
  const totalLitres = orders.filter((o) => o.status === "delivered").reduce((s, o) => s + o.quantity, 0);
  const unpaidCount = invoices.filter((i) => i.status === "unpaid").length;

  const topPad = insets.top + 16;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom + 20;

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
    const prefs: BuyerPreferences = {};
    if (prefFuel) prefs.preferredFuel = prefFuel;
    if (prefQty && parseFloat(prefQty) > 0) prefs.preferredQuantity = Math.min(400, Math.max(100, parseFloat(prefQty)));
    if (prefTime) prefs.preferredDeliveryTime = prefTime;
    if (prefNotes.trim()) prefs.notes = prefNotes.trim();
    await updateCurrentUser({ buyerPreferences: prefs });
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
          () => { setGettingGPS(false); }
        );
      }
      return;
    }
    setGettingGPS(true);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") { setGettingGPS(false); return; }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setLocationLat(loc.coords.latitude);
    setLocationLng(loc.coords.longitude);
    if (!locationAddress) {
      const [geo] = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      if (geo) {
        setLocationAddress([geo.street, geo.city, geo.region].filter(Boolean).join(", "));
      }
    }
    setGettingGPS(false);
  };

  const handleLogout = async () => {
    if (Platform.OS === "web") {
      await logout();
      router.replace("/login");
      return;
    }
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: async () => { await logout(); router.replace("/login"); } },
    ]);
  };

  return (
    <KeyboardAwareScrollViewCompat
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: bottomPad + 100 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Account</Text>
        <Pressable
          onPress={() => editing ? setEditing(false) : setEditing(true)}
          style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.75 }]}
        >
          <Feather name={editing ? "x" : "edit-2"} size={16} color={editing ? Colors.error : Colors.primary} />
        </Pressable>
      </View>

      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.name || "U").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.profileName}>{user?.name}</Text>
        <Text style={styles.profileCompany}>{user?.company}</Text>
        <View style={styles.accountBadge}>
          <Feather name="hash" size={14} color={Colors.textMuted} />
          <Text style={styles.accountNum}>{user?.accountNumber}</Text>
        </View>
      </View>

      {editing ? (
        <View style={styles.editCard}>
          <Text style={styles.sectionLabel}>Edit profile</Text>
          {[
            { label: "Full name", value: name, set: setName, icon: "user" },
            { label: "Company", value: company, set: setCompany, icon: "briefcase" },
            { label: "Phone", value: phone, set: setPhone, icon: "phone", keyboard: "phone-pad" },
            { label: "Address", value: address, set: setAddress, icon: "map-pin" },
          ].map((f) => (
            <View key={f.label} style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{f.label}</Text>
              <View style={styles.inputWrap}>
                <Feather name={f.icon as any} size={15} color={Colors.textMuted} />
                <TextInput
                  style={styles.input}
                  value={f.value}
                  onChangeText={f.set}
                  placeholder={f.label}
                  placeholderTextColor={Colors.textMuted}
                  keyboardType={f.keyboard as any}
                />
              </View>
            </View>
          ))}
          <Pressable style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }]} onPress={handleSave}>
            <Text style={styles.saveBtnText}>Save changes</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Account details</Text>
            <InfoRow icon="mail" label="Email" value={user?.email || ""} />
            <View style={styles.divider} />
            <InfoRow icon="phone" label="Phone" value={user?.phone || "Not set"} />
            <View style={styles.divider} />
            <InfoRow icon="map-pin" label="Address" value={user?.address || "Not set"} />
          </View>

          <Text style={[styles.sectionLabel, { marginBottom: 12 }]}>Your activity</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{delivered}</Text>
              <Text style={styles.statLabel}>Deliveries</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{totalLitres.toFixed(0)}L</Text>
              <Text style={styles.statLabel}>Litres</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statValue, unpaidCount > 0 && { color: Colors.accent }]}>
                {unpaidCount}
              </Text>
              <Text style={styles.statLabel}>Unpaid</Text>
            </View>
          </View>

          {/* Delivery Location */}
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <View style={styles.cardTitleLeft}>
                <Feather name="map-pin" size={16} color={Colors.primary} />
                <Text style={styles.cardTitle}>Delivery location</Text>
              </View>
              <Pressable onPress={() => setEditingLocation(!editingLocation)}>
                <Feather name={editingLocation ? "x" : "edit-2"} size={15} color={editingLocation ? Colors.error : Colors.primary} />
              </Pressable>
            </View>

            {editingLocation ? (
              <View style={{ marginTop: 12 }}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Location label (optional)</Text>
                  <View style={styles.inputWrap}>
                    <Feather name="tag" size={15} color={Colors.textMuted} />
                    <TextInput
                      style={styles.input}
                      value={locationLabel}
                      onChangeText={setLocationLabel}
                      placeholder="e.g. Main Depot, Site B"
                      placeholderTextColor={Colors.textMuted}
                    />
                  </View>
                </View>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Delivery address</Text>
                  <View style={styles.inputWrap}>
                    <Feather name="map-pin" size={15} color={Colors.textMuted} />
                    <TextInput
                      style={styles.input}
                      value={locationAddress}
                      onChangeText={setLocationAddress}
                      placeholder="Street address, Parish, Jamaica"
                      placeholderTextColor={Colors.textMuted}
                    />
                  </View>
                </View>
                {locationLat && locationLng && (
                  <View style={styles.gpsTag}>
                    <Feather name="crosshair" size={14} color={Colors.primary} />
                    <Text style={styles.gpsTagText}>
                      GPS: {locationLat.toFixed(5)}, {locationLng.toFixed(5)}
                    </Text>
                  </View>
                )}
                <Pressable
                  style={({ pressed }) => [styles.gpsBtn, pressed && { opacity: 0.75 }]}
                  onPress={handleGetGPS}
                  disabled={gettingGPS}
                >
                  {gettingGPS ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <Feather name="crosshair" size={15} color={Colors.primary} />
                  )}
                  <Text style={styles.gpsBtnText}>{gettingGPS ? "Getting location..." : "Use current GPS location"}</Text>
                </Pressable>
                <Pressable style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }]} onPress={handleSaveLocation}>
                  <Text style={styles.saveBtnText}>Save location</Text>
                </Pressable>
              </View>
            ) : user?.deliveryLocation ? (
              <View style={{ marginTop: 10 }}>
                {user.deliveryLocation.label && (
                  <Text style={styles.locLabel}>{user.deliveryLocation.label}</Text>
                )}
                <Text style={styles.locAddress}>{user.deliveryLocation.address}</Text>
                {user.deliveryLocation.lat && user.deliveryLocation.lng && (
                  <View style={styles.gpsTag}>
                    <Feather name="crosshair" size={14} color={Colors.primary} />
                    <Text style={styles.gpsTagText}>
                      {user.deliveryLocation.lat.toFixed(5)}, {user.deliveryLocation.lng.toFixed(5)}
                    </Text>
                  </View>
                )}
              </View>
            ) : (
              <Pressable
                style={styles.addLocationBtn}
                onPress={() => setEditingLocation(true)}
              >
                <Feather name="plus" size={16} color={Colors.primary} />
                <Text style={styles.addLocationText}>Add your delivery location</Text>
              </Pressable>
            )}
          </View>

          {/* Buyer Preferences */}
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <View style={styles.cardTitleLeft}>
                <Feather name="sliders" size={16} color={Colors.primary} />
                <Text style={styles.cardTitle}>Delivery preferences</Text>
              </View>
              <Pressable onPress={() => setEditingPrefs(!editingPrefs)}>
                <Feather name={editingPrefs ? "x" : "edit-2"} size={15} color={editingPrefs ? Colors.error : Colors.primary} />
              </Pressable>
            </View>

            {editingPrefs ? (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.fieldLabel}>Preferred fuel type</Text>
                <View style={styles.chipRow}>
                  {FUEL_OPTIONS.map((f) => (
                    <Pressable
                      key={f}
                      style={[styles.chip, prefFuel === f && styles.chipActive]}
                      onPress={() => setPrefFuel(prefFuel === f ? undefined : f)}
                    >
                      <Text style={[styles.chipText, prefFuel === f && styles.chipTextActive]}>{FUEL_LABELS[f]}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Preferred quantity (litres)</Text>
                  <View style={styles.inputWrap}>
                    <Feather name="droplet" size={15} color={Colors.textMuted} />
                    <TextInput
                      style={styles.input}
                      value={prefQty}
                      onChangeText={setPrefQty}
                      placeholder="e.g. 200"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="numeric"
                    />
                    <Text style={styles.inputSuffix}>L</Text>
                  </View>
                </View>
                <Text style={[styles.fieldLabel, { marginTop: 4 }]}>Preferred delivery window</Text>
                <View style={styles.chipRow}>
                  {DELIVERY_TIMES.map((t) => (
                    <Pressable
                      key={t}
                      style={[styles.chip, prefTime === t && styles.chipActive]}
                      onPress={() => setPrefTime(prefTime === t ? "" : t)}
                    >
                      <Text style={[styles.chipText, prefTime === t && styles.chipTextActive]}>{t}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Special notes</Text>
                  <View style={[styles.inputWrap, { alignItems: "flex-start", paddingTop: 12 }]}>
                    <Feather name="message-square" size={15} color={Colors.textMuted} />
                    <TextInput
                      style={[styles.input, { minHeight: 60, textAlignVertical: "top" }]}
                      value={prefNotes}
                      onChangeText={setPrefNotes}
                      placeholder="Any delivery instructions or preferences"
                      placeholderTextColor={Colors.textMuted}
                      multiline
                    />
                  </View>
                </View>
                <Pressable style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }, { marginTop: 8 }]} onPress={handleSavePrefs}>
                  <Text style={styles.saveBtnText}>Save preferences</Text>
                </Pressable>
              </View>
            ) : user?.buyerPreferences && Object.keys(user.buyerPreferences).some((k) => (user.buyerPreferences as any)[k]) ? (
              <View style={{ marginTop: 10, gap: 8 }}>
                {user.buyerPreferences.preferredFuel && (
                  <View style={styles.prefRow}>
                    <Feather name="droplet" size={13} color={Colors.textMuted} />
                    <Text style={styles.prefLabel}>Fuel</Text>
                    <Text style={styles.prefValue}>{user.buyerPreferences.preferredFuel}</Text>
                  </View>
                )}
                {user.buyerPreferences.preferredQuantity && (
                  <View style={styles.prefRow}>
                    <Feather name="bar-chart-2" size={13} color={Colors.textMuted} />
                    <Text style={styles.prefLabel}>Quantity</Text>
                    <Text style={styles.prefValue}>{user.buyerPreferences.preferredQuantity}L</Text>
                  </View>
                )}
                {user.buyerPreferences.preferredDeliveryTime && (
                  <View style={styles.prefRow}>
                    <Feather name="clock" size={13} color={Colors.textMuted} />
                    <Text style={styles.prefLabel}>Window</Text>
                    <Text style={styles.prefValue}>{user.buyerPreferences.preferredDeliveryTime}</Text>
                  </View>
                )}
                {user.buyerPreferences.notes && (
                  <View style={[styles.prefRow, { alignItems: "flex-start" }]}>
                    <Feather name="message-square" size={13} color={Colors.textMuted} />
                    <Text style={styles.prefLabel}>Notes</Text>
                    <Text style={[styles.prefValue, { flex: 1 }]}>{user.buyerPreferences.notes}</Text>
                  </View>
                )}
              </View>
            ) : (
              <Pressable style={styles.addLocationBtn} onPress={() => setEditingPrefs(true)}>
                <Feather name="plus" size={16} color={Colors.primary} />
                <Text style={styles.addLocationText}>Set your delivery preferences</Text>
              </Pressable>
            )}
          </View>

          {/* Company info */}
          <View style={styles.card}>
            <View style={styles.companyBrand}>
              <BrandLogo width={56} variant="mark" />
              <View>
                <Text style={styles.brandName}>The Fuel Depot Ltd</Text>
                <Text style={styles.brandTagline}>Better Power, Better Performance</Text>
              </View>
            </View>
            <View style={styles.divider} />
            <InfoRow icon="phone" label="Contact" value="+1 876 555 0000" />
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
        </>
      )}
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 },
  title: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text },
  editBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.card,
    borderWidth: 1, borderColor: Colors.border, alignItems: "center", justifyContent: "center",
  },
  avatarSection: { alignItems: "center", marginBottom: 24, gap: 6 },
  avatar: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: Colors.primaryTint,
    borderWidth: 2, borderColor: Colors.primary, alignItems: "center", justifyContent: "center", marginBottom: 4,
  },
  avatarText: { fontSize: 26, fontFamily: Fonts.bold, color: Colors.primaryDark },
  profileName: { fontSize: 22, fontFamily: Fonts.bold, color: Colors.text },
  profileCompany: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  accountBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: Colors.card, borderRadius: 999,
    paddingHorizontal: 12, paddingVertical: 5,
    borderWidth: 1, borderColor: Colors.border,
  },
  accountNum: { fontSize: 14, color: Colors.text, fontFamily: Fonts.semibold },
  card: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: Colors.border },
  cardTitleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 32 },
  cardTitleLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  cardTitle: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.text },
  sectionLabel: {
    fontSize: 17, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 8,
  },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12, gap: 12 },
  infoLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  infoLabel: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  infoValue: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium, maxWidth: "60%", textAlign: "right" },
  divider: { height: 1, backgroundColor: Colors.divider },
  statsGrid: { flexDirection: "row", gap: 12, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: Colors.card, borderRadius: 14, padding: 16, alignItems: "center", borderWidth: 1, borderColor: Colors.border, gap: 4 },
  statValue: { fontSize: 24, fontFamily: Fonts.bold, color: Colors.text },
  statLabel: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.medium },
  // Delivery location
  addLocationBtn: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginTop: 10, paddingVertical: 12,
  },
  addLocationText: { fontSize: 15, color: Colors.primary, fontFamily: Fonts.semibold },
  locLabel: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 4 },
  locAddress: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, lineHeight: 21 },
  gpsTag: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: Colors.primaryTint, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6,
    marginTop: 8, alignSelf: "flex-start",
  },
  gpsTagText: { fontSize: 13, color: Colors.primaryDark, fontFamily: Fonts.medium },
  gpsBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    borderRadius: 12, minHeight: 48, paddingVertical: 12, paddingHorizontal: 14,
    backgroundColor: Colors.card, marginBottom: 12,
    borderWidth: 1.5, borderColor: Colors.primary,
  },
  gpsBtnText: { fontSize: 15, color: Colors.primary, fontFamily: Fonts.semibold },
  // Preferences
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 4, marginTop: 8 },
  chip: {
    paddingHorizontal: 16, minHeight: 44, justifyContent: "center", borderRadius: 999,
    borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.card,
  },
  chipActive: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  chipText: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium },
  chipTextActive: { color: Colors.white, fontFamily: Fonts.semibold },
  prefRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  prefLabel: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, width: 76 },
  prefValue: { fontSize: 15, color: Colors.text, fontFamily: Fonts.semibold },
  inputSuffix: { fontSize: 16, color: Colors.textMuted, fontFamily: Fonts.medium },
  // Company
  companyBrand: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 12 },
  brandIcon: { width: 48, height: 48, borderRadius: 12, backgroundColor: Colors.primaryTint, alignItems: "center", justifyContent: "center" },
  brandName: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  brandTagline: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  editCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.border, marginBottom: 20 },
  fieldGroup: { marginBottom: 14 },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 8 },
  inputWrap: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.card,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 52,
    gap: 10, borderWidth: 1, borderColor: Colors.border,
  },
  input: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },
  saveBtn: {
    backgroundColor: Colors.primary, borderRadius: 14, minHeight: 52, paddingVertical: 14,
    alignItems: "center", justifyContent: "center", marginTop: 8,
  },
  saveBtnText: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.white },
  logoutBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
    minHeight: 52, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5,
    borderColor: Colors.error, backgroundColor: Colors.card,
  },
  logoutText: { fontSize: 16, color: Colors.error, fontFamily: Fonts.semibold },
});
