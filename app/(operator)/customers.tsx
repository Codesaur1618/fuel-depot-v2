import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmptyState } from "@/components/ui/EmptyState";
import Colors, { Shadow } from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { useAuth, AuthUser } from "@/context/AuthContext";
import { useApp } from "@/context/AppContext";

function formatCurrency(n: number) {
  return `JMD ${n.toLocaleString("en-JM", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function CustomerCard({ customer }: { customer: AuthUser }) {
  const { allOrders } = useApp();
  const [expanded, setExpanded] = useState(false);
  const orders = allOrders.filter((o) => o.customerId === customer.id);
  const delivered = orders.filter((o) => o.status === "delivered");
  const totalSpend = delivered.reduce((s, o) => s + o.totalAmount, 0);

  return (
    <Pressable style={styles.card} onPress={() => setExpanded(!expanded)}>
      <View style={styles.cardTop}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(customer.name || "?").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.customerName}>{customer.name}</Text>
          <Text style={styles.customerCompany}>{customer.company}</Text>
          <View style={styles.accountBadge}>
            <Feather name="hash" size={13} color={Colors.textMuted} />
            <Text style={styles.accountNum}>{customer.accountNumber}</Text>
          </View>
        </View>
        <View style={styles.statsCol}>
          <Text style={styles.ordersCount}>{orders.length}</Text>
          <Text style={styles.ordersLabel}>orders</Text>
        </View>
        <Feather name={expanded ? "chevron-up" : "chevron-down"} size={20} color={Colors.textMuted} />
      </View>

      {expanded && (
        <View style={styles.details}>
          <View style={styles.divider} />
          <View style={styles.detailRow}><Feather name="mail" size={16} color={Colors.textMuted} /><Text style={styles.detailText}>{customer.email}</Text></View>
          <View style={styles.detailRow}><Feather name="phone" size={16} color={Colors.textMuted} /><Text style={styles.detailText}>{customer.phone || "—"}</Text></View>
          <View style={styles.detailRow}><Feather name="map-pin" size={16} color={Colors.textMuted} /><Text style={styles.detailText}>{customer.address || "—"}</Text></View>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statVal}>{delivered.length}</Text>
              <Text style={styles.statLbl}>Delivered</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statVal, { color: Colors.primary }]}>{formatCurrency(totalSpend)}</Text>
              <Text style={styles.statLbl}>Total spend</Text>
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

export default function OperatorCustomersScreen() {
  const insets = useSafeAreaInsets();
  const { allUsers } = useAuth();
  const [search, setSearch] = useState("");

  const topPad = insets.top + 16;
  const customers = allUsers.filter((u) => u.role === "customer" && u.active !== false);

  const filtered = customers.filter((c) =>
    !search ||
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.company?.toLowerCase().includes(search.toLowerCase()) ||
    c.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={filtered}
        keyExtractor={(c) => c.id}
        contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Text style={styles.title}>Customers</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{customers.length}</Text>
              </View>
            </View>
            <Text style={styles.subtitle}>View only. Ask an admin to edit accounts.</Text>
            <View style={styles.searchBox}>
              <Feather name="search" size={18} color={Colors.textMuted} />
              <TextInput style={styles.searchInput} value={search} onChangeText={setSearch} placeholder="Search customers" placeholderTextColor={Colors.textMuted} />
            </View>
          </>
        }
        renderItem={({ item }) => <CustomerCard customer={item} />}
        ListEmptyComponent={
          <EmptyState icon="users" title="No customers match" subtitle="Search by name, company, phone or parish." />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  header: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 },
  title: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text },
  subtitle: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginBottom: 16 },
  countBadge: { backgroundColor: Colors.operator + "1F", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  countText: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.operator },
  searchBox: { flexDirection: "row", alignItems: "center", backgroundColor: Colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, gap: 10, marginBottom: 16, ...Shadow.card },
  searchInput: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },
  card: { backgroundColor: Colors.card, borderRadius: 20, padding: 16, marginBottom: 12, ...Shadow.card },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: Colors.primaryTint, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.primaryDark },
  customerName: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  customerCompany: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 1 },
  accountBadge: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  accountNum: { fontSize: 13, color: Colors.textMuted, fontFamily: Fonts.medium },
  statsCol: { alignItems: "center" },
  ordersCount: { fontSize: 20, fontFamily: Fonts.bold, color: Colors.text },
  ordersLabel: { fontSize: 13, color: Colors.textMuted, fontFamily: Fonts.regular },
  details: { marginTop: 14 },
  divider: { height: 1, backgroundColor: Colors.divider, marginBottom: 12 },
  detailRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  detailText: { fontSize: 15, color: Colors.text, fontFamily: Fonts.regular, flex: 1 },
  statsRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  statItem: { flex: 1, backgroundColor: Colors.surface, borderRadius: 12, padding: 12, alignItems: "center", borderWidth: 1, borderColor: Colors.divider },
  statVal: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  statLbl: { fontSize: 13, color: Colors.textMuted, fontFamily: Fonts.medium, marginTop: 2 },
  empty: { alignItems: "center", paddingVertical: 60, gap: 10 },
  emptyText: { fontSize: 16, color: Colors.textMuted, fontFamily: Fonts.regular },
});
