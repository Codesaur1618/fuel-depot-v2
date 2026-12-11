import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SkeletonList } from "@/components/motion/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterChip } from "@/components/ui/FilterChip";
import { FuelChip } from "@/components/ui/FuelTag";
import { StatusBadge } from "@/components/ui/StatusBadge";
import Colors, { FuelColors, Shadow } from "@/constants/colors";
import { requestedWindowText } from "@/constants/jamaica";
import { Fonts, litres, money } from "@/constants/type";
import { Order, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

type Filter = "all" | "active" | "delivered" | "cancelled";

const FILTERS: { label: string; value: Filter }[] = [
  { label: "All", value: "all" },
  { label: "Active", value: "active" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
];

function matchesFilter(order: Order, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "active")
    return order.status === "pending" || order.status === "confirmed" || order.status === "in_transit";
  return order.status === filter;
}

function OrderRow({ order }: { order: Order }) {
  const when = requestedWindowText(order.requestedDate, order.timeWindow);
  const placed = new Date(order.createdAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return (
    <Pressable
      style={({ pressed }) => [styles.row, Shadow.card, { borderLeftColor: FuelColors[order.fuelType].solid }, pressed && { opacity: 0.85 }]}
      onPress={() => router.push(`/order/${order.id}`)}
      accessibilityRole="button"
    >
      <View style={styles.rowTop}>
        <FuelChip fuel={order.fuelType} size={38} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.rowTitle}>
            {litres(order.quantity)} litres of {order.fuelType === "Diesel" ? "ADO" : order.fuelType}
          </Text>
          <Text style={styles.small}>
            {order.orderNumber}, placed {placed}
          </Text>
        </View>
        <StatusBadge status={order.status} />
      </View>
      <View style={styles.meta}>
        <Feather name="map-pin" size={15} color={Colors.textMuted} />
        <Text style={styles.small} numberOfLines={1}>
          {order.deliveryAddress}
        </Text>
      </View>
      {when ? (
        <View style={styles.meta}>
          <Feather name="calendar" size={15} color={Colors.textMuted} />
          <Text style={styles.small}>{when}</Text>
        </View>
      ) : null}
      <View style={styles.rowBottom}>
        <Text style={styles.amount}>JMD {money(order.totalAmount)}</Text>
        <Feather name="chevron-right" size={20} color={Colors.text} />
      </View>
    </Pressable>
  );
}

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { getCustomerOrders, isLoading } = useApp();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const orders = getCustomerOrders(user?.id || "");
  const q = search.trim().toLowerCase();
  const filtered = orders.filter((o) => {
    const matchSearch =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.fuelType.toLowerCase().includes(q) ||
      o.deliveryAddress.toLowerCase().includes(q);
    return matchesFilter(o, filter) && matchSearch;
  });

  return (
    <View style={styles.container}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <OrderRow order={item} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 16 }}>
            <View style={styles.header}>
              <Text style={styles.title}>Orders</Text>
              <Pressable
                style={({ pressed }) => [styles.newBtn, pressed && { opacity: 0.85 }]}
                onPress={() => router.push("/order/new")}
                accessibilityRole="button"
              >
                <Feather name="plus" size={18} color={Colors.onPrimary} />
                <Text style={styles.newBtnText}>New order</Text>
              </Pressable>
            </View>
            <View style={styles.search}>
              <Feather name="search" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search by number, fuel or place"
                placeholderTextColor={Colors.textMuted}
                value={search}
                onChangeText={setSearch}
                accessibilityLabel="Search orders"
              />
              {search ? (
                <Pressable
                  onPress={() => setSearch("")}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                >
                  <Feather name="x" size={18} color={Colors.text} />
                </Pressable>
              ) : null}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {FILTERS.map((f) => (
                <FilterChip
                  key={f.value}
                  label={f.label}
                  active={filter === f.value}
                  onPress={() => setFilter(f.value)}
                />
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <SkeletonList />
          ) : (
            <EmptyState
              truck={!q}
              icon="inbox"
              title={q ? "No orders match that search" : "No orders here yet"}
              subtitle={q ? "Try a different word or clear the search." : "Tap New order to get fuel delivered."}
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 },
  title: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text },
  newBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: Colors.primary,
  },
  newBtnText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.onPrimary },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  searchInput: { flex: 1, fontSize: 16, fontFamily: Fonts.regular, color: Colors.text, paddingVertical: 12 },
  row: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    borderLeftWidth: 4,
    padding: 16,
    gap: 8,
  },
  rowTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  rowTitle: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 3 },
  small: { flexShrink: 1, fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted },
  meta: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 },
  amount: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
});
