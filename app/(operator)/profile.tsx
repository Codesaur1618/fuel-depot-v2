import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { useAuth } from "@/context/AuthContext";
import { useApp } from "@/context/AppContext";

const OP_ACCENT = Colors.operator;

export default function OperatorProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { allOrders, allInvoices } = useApp();

  const topPad = insets.top + 16;

  const pending = allOrders.filter((o) => o.status === "pending").length;
  const inTransit = allOrders.filter((o) => o.status === "in_transit").length;
  const unpaidInv = allInvoices.filter((i) => i.status !== "paid").length;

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

      <View style={styles.profileCard}>
        <View style={[styles.avatar, { borderColor: OP_ACCENT }]}>
          <Text style={[styles.avatarText, { color: OP_ACCENT }]}>
            {(user?.name || "O").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.name}>{user?.name}</Text>
        <View style={styles.roleBadge}>
          <Feather name="briefcase" size={15} color={OP_ACCENT} />
          <Text style={[styles.roleText, { color: OP_ACCENT }]}>Operator</Text>
        </View>
        <Text style={styles.company}>{user?.company}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Contact</Text>
        <View style={styles.infoRow}><Feather name="mail" size={15} color={Colors.textMuted} /><Text style={styles.infoText}>{user?.email}</Text></View>
        <View style={styles.divider} />
        <View style={styles.infoRow}><Feather name="phone" size={15} color={Colors.textMuted} /><Text style={styles.infoText}>{user?.phone || "—"}</Text></View>
        <View style={styles.divider} />
        <View style={styles.infoRow}><Feather name="hash" size={15} color={Colors.textMuted} /><Text style={styles.infoText}>{user?.accountNumber}</Text></View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Today's overview</Text>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[styles.statVal, { color: Colors.accent }]}>{pending}</Text>
            <Text style={styles.statLbl}>Pending</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statVal, { color: OP_ACCENT }]}>{inTransit}</Text>
            <Text style={styles.statLbl}>On the way</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statVal, { color: Colors.error }]}>{unpaidInv}</Text>
            <Text style={styles.statLbl}>Unpaid bills</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Permissions</Text>
        {[
          { icon: "list", label: "Manage orders", ok: true },
          { icon: "package", label: "View and restock inventory", ok: true },
          { icon: "file-text", label: "Manage bills and invoices", ok: true },
          { icon: "users", label: "View customers", ok: true },
          { icon: "user-plus", label: "Create or edit accounts", ok: false },
          { icon: "settings", label: "Business settings", ok: false },
        ].map((p) => (
          <View key={p.label} style={styles.permRow}>
            <Feather name={p.icon as any} size={17} color={p.ok ? Colors.primary : Colors.textMuted} />
            <Text style={[styles.permText, !p.ok && { color: Colors.textMuted }]}>{p.label}</Text>
            <Feather name={p.ok ? "check-circle" : "x-circle"} size={18} color={p.ok ? Colors.primary : Colors.textMuted} />
          </View>
        ))}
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
  profileCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 20, alignItems: "center", gap: 8, marginBottom: 16, borderWidth: 1, borderColor: Colors.border },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: OP_ACCENT + "1F", borderWidth: 2, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 26, fontFamily: Fonts.bold },
  name: { fontSize: 20, fontFamily: Fonts.bold, color: Colors.text },
  roleBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: OP_ACCENT + "1F", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: OP_ACCENT + "40" },
  roleText: { fontSize: 14, fontFamily: Fonts.bold },
  company: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  card: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: Colors.border },
  sectionLabel: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 8 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  infoText: { fontSize: 15, color: Colors.text, fontFamily: Fonts.regular },
  divider: { height: 1, backgroundColor: Colors.divider },
  statsRow: { flexDirection: "row", gap: 10 },
  statItem: { flex: 1, backgroundColor: Colors.surface, borderRadius: 12, padding: 12, alignItems: "center", gap: 4, borderWidth: 1, borderColor: Colors.divider },
  statVal: { fontSize: 24, fontFamily: Fonts.bold, color: Colors.text },
  statLbl: { fontSize: 13, color: Colors.textMuted, fontFamily: Fonts.medium, textAlign: "center" },
  permRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  permText: { flex: 1, fontSize: 15, fontFamily: Fonts.medium, color: Colors.text },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 52, paddingVertical: 16, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.error, backgroundColor: Colors.errorTint },
  logoutText: { fontSize: 16, color: Colors.error, fontFamily: Fonts.semibold },
});
