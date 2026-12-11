import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors, { Shadow } from "@/constants/colors";
import { COMPANY_ADDRESS, COMPANY_PHONE } from "@/constants/jamaica";
import { display, Fonts, litres } from "@/constants/type";
import { useAuth } from "@/context/AuthContext";
import { useApp, orderAssignedTo } from "@/context/AppContext";

const DRV_ACCENT = Colors.driver;

export default function DriverProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { allOrders } = useApp();

  const topPad = insets.top + 16;

  const myOrders = allOrders.filter((o) => orderAssignedTo(o, user));
  const delivered = myOrders.filter((o) => o.status === "delivered");
  const monthKey = new Date().toISOString().slice(0, 7);
  const thisMonth = delivered.filter((o) => (o.deliveredAt ?? "").startsWith(monthKey));
  const monthLitres = thisMonth.reduce((s, o) => s + (o.litresDelivered ?? o.quantity), 0);
  const totalLitres = delivered.reduce((s, o) => s + (o.litresDelivered ?? o.quantity), 0);

  const handleLogout = async () => {
    if (Platform.OS === "web") { await logout(); router.replace("/login"); return; }
    Alert.alert("Sign out", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: async () => { await logout(); router.replace("/login"); } },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: 120 }]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Profile</Text>

      <View style={[styles.profileCard, Shadow.card]}>
        <View style={[styles.avatar, { borderColor: DRV_ACCENT }]}>
          <Text style={[styles.avatarText, { color: DRV_ACCENT }]}>
            {(user?.name || "D").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.name}>{user?.name}</Text>
        <View style={styles.roleBadge}>
          <Feather name="truck" size={16} color={DRV_ACCENT} />
          <Text style={[styles.roleText, { color: DRV_ACCENT }]}>Delivery driver</Text>
        </View>
        <Text style={styles.company}>{user?.company}</Text>
        <View style={styles.idBadge}>
          <Feather name="hash" size={14} color={Colors.textMuted} />
          <Text style={styles.idText}>{user?.accountNumber}</Text>
        </View>
      </View>

      <View style={[styles.card, Shadow.card]}>
        <Text style={styles.sectionLabel}>Contact</Text>
        <View style={styles.infoRow}><Feather name="phone" size={18} color={Colors.textMuted} /><Text style={styles.infoText}>{user?.phone || "—"}</Text></View>
        <View style={styles.divider} />
        <View style={styles.infoRow}><Feather name="mail" size={18} color={Colors.textMuted} /><Text style={styles.infoText}>{user?.email}</Text></View>
      </View>

      <View style={[styles.card, Shadow.card]}>
        <Text style={styles.sectionLabel}>This month</Text>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[display(26), { color: Colors.text }]}>{thisMonth.length}</Text>
            <Text style={styles.statLbl}>drops</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[display(26), { color: Colors.primary }]}>{litres(monthLitres)}</Text>
            <Text style={styles.statLbl}>litres</Text>
          </View>
        </View>
        <Text style={[styles.statLbl, { marginTop: 10 }]}>
          All time: {delivered.length} drops, {litres(totalLitres)} litres
        </Text>
      </View>

      <View style={[styles.card, Shadow.card]}>
        <Text style={styles.sectionLabel}>The depot</Text>
        <View style={styles.infoRow}>
          <Feather name="map-pin" size={18} color={Colors.textMuted} />
          <Text style={[styles.infoText, { flex: 1 }]}>{COMPANY_ADDRESS}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.callDepot, pressed && { opacity: 0.85 }]}
          onPress={() => Linking.openURL(`tel:${COMPANY_PHONE.replace(/[^0-9+]/g, "")}`)}
          accessibilityRole="button"
        >
          <Feather name="phone" size={20} color={Colors.white} />
          <Text style={styles.callDepotText}>Call the depot</Text>
        </Pressable>
      </View>

      <Pressable style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.75 }]} onPress={handleLogout}>
        <Feather name="log-out" size={20} color={Colors.error} />
        <Text style={styles.logoutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  title: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 20 },
  profileCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 20, alignItems: "center", gap: 8, marginBottom: 16 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: DRV_ACCENT + "1F", borderWidth: 2, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 28, fontFamily: Fonts.bold },
  name: { fontSize: 20, fontFamily: Fonts.bold, color: Colors.text },
  roleBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: DRV_ACCENT + "1F", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 7, borderWidth: 1, borderColor: DRV_ACCENT + "40" },
  roleText: { fontSize: 15, fontFamily: Fonts.bold },
  company: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  idBadge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: Colors.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1, borderColor: Colors.border },
  idText: { fontSize: 14, color: Colors.text, fontFamily: Fonts.semibold },
  card: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginBottom: 16 },
  sectionLabel: { fontSize: 18, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 8 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14 },
  infoText: { fontSize: 16, color: Colors.text, fontFamily: Fonts.regular },
  divider: { height: 1, backgroundColor: Colors.divider },
  statsRow: { flexDirection: "row", gap: 10 },
  statItem: { flex: 1, backgroundColor: Colors.surface, borderRadius: 12, padding: 14, alignItems: "center", gap: 4, borderWidth: 1, borderColor: Colors.divider },
  statVal: { fontSize: 24, fontFamily: Fonts.bold, color: Colors.text },
  statLbl: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.medium },
  callDepot: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 56, borderRadius: 14, backgroundColor: Colors.primary, marginTop: 6 },
  callDepotText: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.white },
  permRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  permText: { flex: 1, fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 56, paddingVertical: 16, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.error, backgroundColor: Colors.errorTint },
  logoutText: { fontSize: 17, color: Colors.error, fontFamily: Fonts.bold },
});
