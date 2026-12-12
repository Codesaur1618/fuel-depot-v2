import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SkeletonList } from "@/components/motion/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { FuelChip } from "@/components/ui/FuelTag";
import { ListRow, Segmented, TopBar, list } from "@/components/ui/List";
import Colors, { Radius } from "@/constants/colors";
import { Fonts, litres, money } from "@/constants/type";
import { Order, OrderStatus, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

type Filter = "active" | "delivered" | "cancelled" | "all";

const FILTERS: { label: string; value: Filter }[] = [
  { label: "All", value: "all" },
  { label: "Active", value: "active" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
];

const STATUS: Record<OrderStatus, { text: string; color: string }> = {
  pending: { text: "Waiting", color: Colors.accent },
  confirmed: { text: "Confirmed", color: Colors.primary },
  in_transit: { text: "On the way", color: Colors.primary },
  delivered: { text: "Delivered", color: Colors.textMuted },
  cancelled: { text: "Cancelled", color: Colors.error },
};

function matchesFilter(order: Order, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "active")
    return order.status === "pending" || order.status === "confirmed" || order.status === "in_transit";
  return order.status === filter;
}

function dayText(order: Order): string {
  const iso = order.status === "delivered" && order.deliveredAt ? order.deliveredAt : order.requestedDate || order.createdAt;
  return new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function OrderRow({ order, first, last }: { order: Order; first: boolean; last: boolean }) {
  const s = STATUS[order.status];
  return (
    <View style={[list.item, first && list.itemFirst, last && list.itemLast]}>
      <ListRow first={first} onPress={() => router.push(`/order/${order.id}`)} label={`Open order ${order.orderNumber}`}>
        <FuelChip fuel={order.fuelType} size={36} />
        <View style={list.rowBody}>
          <Text style={list.rowTitle}>
            {litres(order.quantity)} L {order.fuelType === "Diesel" ? "Diesel (ADO)" : order.fuelType}
          </Text>
          <Text style={list.rowSub}>
            {order.orderNumber} · {dayText(order)}
          </Text>
        </View>
        <View style={styles.right}>
          <Text style={list.amount}>{money(order.totalAmount)}</Text>
          <Text style={[styles.status, { color: s.color }]}>{s.text}</Text>
        </View>
      </ListRow>
    </View>
  );
}

export default function OrdersScreen() {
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
      <TopBar
        title="Orders"
        right={
          <Pressable
            style={({ pressed }) => [list.pillBtn, pressed && { opacity: 0.7 }]}
            onPress={() => router.push("/order/new")}
            accessibilityRole="button"
            accessibilityLabel="New order"
          >
            <Feather name="plus" size={16} color={Colors.primary} />
            <Text style={list.pillText}>New</Text>
          </Pressable>
        }
      />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <OrderRow order={item} first={index === 0} last={index === filtered.length - 1} />
        )}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 16 }}>
            <View style={styles.search}>
              <Feather name="search" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search orders"
                placeholderTextColor={Colors.textMuted}
                value={search}
                onChangeText={setSearch}
                accessibilityLabel="Search orders"
              />
              {search ? (
                <Pressable onPress={() => setSearch("")} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
                  <Feather name="x" size={18} color={Colors.text} />
                </Pressable>
              ) : null}
            </View>
            <Segmented options={FILTERS} value={filter} onChange={setFilter} />
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <SkeletonList />
          ) : (
            <EmptyState
              icon="inbox"
              title={q ? "No orders match that search" : "No orders here"}
              subtitle={q ? "Try a different word." : "Tap New to order fuel."}
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 120 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: { flex: 1, fontSize: 16, fontFamily: Fonts.regular, color: Colors.text, paddingVertical: 10 },
  right: { alignItems: "flex-end" },
  status: { fontSize: 14, fontFamily: Fonts.medium, marginTop: 2 },
});
