import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardSafeModal } from "@/components/KeyboardSafeModal";
import { EmptyState } from "@/components/ui/EmptyState";
import { FuelChip } from "@/components/ui/FuelTag";
import { ListRow, Segmented, TopBar, list } from "@/components/ui/List";
import { waitingText } from "@/components/ui/QueueRow";
import Colors, { Radius } from "@/constants/colors";
import { Fonts, litres, money } from "@/constants/type";
import { useApp, Order, OrderStatus } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  pending: "confirmed",
  confirmed: "in_transit",
  in_transit: "delivered",
};

/** Full wording for the sheet title and its button */
const STATUS_ACTION: Partial<Record<OrderStatus, string>> = {
  pending: "Confirm order",
  confirmed: "Mark on the way",
  in_transit: "Mark delivered",
};

/** Short wording for the button on each row */
const ROW_ACTION: Partial<Record<OrderStatus, string>> = {
  pending: "Confirm",
  confirmed: "Send out",
  in_transit: "Delivered",
};

const STATUS: Record<OrderStatus, { text: string; color: string }> = {
  pending: { text: "To confirm", color: Colors.accent },
  confirmed: { text: "Booked", color: Colors.primary },
  in_transit: { text: "On the road", color: Colors.primary },
  delivered: { text: "Delivered", color: Colors.textMuted },
  cancelled: { text: "Cancelled", color: Colors.error },
};

type Filter = "open" | "delivered" | "cancelled" | "all";
const FILTERS: { label: string; value: Filter }[] = [
  { label: "To do", value: "open" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
  { label: "All", value: "all" },
];

/** "Mon 14 Dec AM": the delivery day and half-day, short enough for one line */
function shortSlot(order: Order): string {
  if (!order.requestedDate) return "No day set";
  const day = new Date(`${order.requestedDate}T12:00:00Z`).toLocaleDateString(
    "en-GB",
    {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    },
  );
  return order.timeWindow
    ? `${day} ${order.timeWindow === "morning" ? "AM" : "PM"}`
    : day;
}

/** Waiting orders first (oldest first), then moving, then booked by delivery day, then history newest first */
function queueOrder(a: Order, b: Order) {
  const rank: Partial<Record<OrderStatus, number>> = {
    pending: 0,
    in_transit: 1,
    confirmed: 2,
  };
  const r = (rank[a.status] ?? 3) - (rank[b.status] ?? 3);
  if (r) return r;
  if (a.status === "pending") return a.createdAt.localeCompare(b.createdAt);
  if (a.status === "confirmed")
    return (a.requestedDate ?? "").localeCompare(b.requestedDate ?? "");
  return b.createdAt.localeCompare(a.createdAt);
}

function UpdateModal({
  order,
  visible,
  onClose,
}: {
  order: Order | null;
  visible: boolean;
  onClose: () => void;
}) {
  const { updateOrderStatus, allOrders } = useApp();
  const { allUsers } = useAuth();
  const stopsFor = (id: string) =>
    allOrders.filter(
      (o) =>
        o.driverId === id &&
        (o.status === "confirmed" || o.status === "in_transit"),
    ).length;
  const [driverId, setDriverId] = useState(order?.driverId || "");
  const [driverName, setDriverName] = useState(order?.driverName || "");
  const [driverPhone, setDriverPhone] = useState(order?.driverPhone || "");
  const drivers = allUsers.filter(
    (u) => u.role === "delivery" && u.active !== false,
  );

  useEffect(() => {
    setDriverId(order?.driverId || "");
    setDriverName(order?.driverName || "");
    setDriverPhone(order?.driverPhone || "");
  }, [
    order?.id,
    order?.driverId,
    order?.driverName,
    order?.driverPhone,
    visible,
  ]);

  if (!order) return null;
  const nextStatus = NEXT_STATUS[order.status];
  if (!nextStatus) return null;

  const handleConfirm = () => {
    if (nextStatus === "confirmed" && !driverId && !driverName.trim()) {
      Alert.alert(
        "Driver required",
        "Pick a driver before confirming this order.",
      );
      return;
    }
    const result = updateOrderStatus(order.id, nextStatus, {
      driverId: driverId || undefined,
      driverName: driverName || undefined,
      driverPhone: driverPhone || undefined,
    });
    if (!result.success) {
      Alert.alert("Could not update", result.error || "Try again");
      return;
    }
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    onClose();
  };

  const pickDriver = order.status === "pending" || order.status === "confirmed";

  return (
    <KeyboardSafeModal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{STATUS_ACTION[order.status]}</Text>
          <Text style={styles.sheetSub}>
            {order.orderNumber} · {order.customerCompany || order.customerName}{" "}
            · {litres(order.quantity)} L
          </Text>

          {pickDriver && (
            <>
              <Text style={styles.fieldLabel}>Driver</Text>
              {drivers.length ? (
                <View style={[list.group, { marginBottom: 12 }]}>
                  {drivers.map((d, i) => {
                    const on = driverId === d.id;
                    return (
                      <ListRow
                        key={d.id}
                        first={i === 0}
                        dense
                        label={`Pick ${d.name}`}
                        onPress={() => {
                          setDriverId(d.id);
                          setDriverName(d.name);
                          setDriverPhone(d.phone);
                        }}
                      >
                        <View style={list.rowBody}>
                          <Text style={list.rowTitle}>{d.name}</Text>
                          <Text style={list.rowSub}>
                            {stopsFor(d.id)}{" "}
                            {stopsFor(d.id) === 1 ? "stop" : "stops"} booked
                          </Text>
                        </View>
                        {on ? (
                          <Feather
                            name="check"
                            size={20}
                            color={Colors.primary}
                          />
                        ) : null}
                      </ListRow>
                    );
                  })}
                </View>
              ) : null}
              <TextInput
                style={styles.input}
                value={driverName}
                onChangeText={(t) => {
                  setDriverName(t);
                  setDriverId("");
                }}
                placeholder="Or type a driver's name"
                placeholderTextColor={Colors.textMuted}
                accessibilityLabel="Driver name"
              />
              <TextInput
                style={styles.input}
                value={driverPhone}
                onChangeText={setDriverPhone}
                placeholder="Driver phone, +1 876 ..."
                placeholderTextColor={Colors.textMuted}
                keyboardType="phone-pad"
                accessibilityLabel="Driver phone"
              />
            </>
          )}

          <Pressable
            style={({ pressed }) => [
              list.wideBtn,
              { backgroundColor: Colors.primary, marginTop: 8 },
              pressed && { opacity: 0.85 },
            ]}
            onPress={handleConfirm}
            accessibilityRole="button"
          >
            <Text style={[list.wideBtnText, { color: Colors.white }]}>
              {STATUS_ACTION[order.status]}
            </Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.cancelBtn,
              pressed && { opacity: 0.7 },
            ]}
            onPress={onClose}
            accessibilityRole="button"
          >
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </KeyboardSafeModal>
  );
}

function OrderRow({
  order,
  first,
  last,
  onAction,
}: {
  order: Order;
  first: boolean;
  last: boolean;
  onAction: () => void;
}) {
  const action = ROW_ACTION[order.status];
  const s = STATUS[order.status];
  const who = order.driverName
    ? order.driverName.split(" ")[0]
    : order.status === "pending"
      ? `${waitingText(order.createdAt)} ago`
      : "";
  return (
    <View style={[list.item, first && list.itemFirst, last && list.itemLast]}>
      <ListRow first={first}>
        <Pressable
          onPress={() => router.push(`/order/${order.id}`)}
          style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel={`Open order ${order.orderNumber}`}
        >
          <FuelChip fuel={order.fuelType} size={36} />
          <View style={list.rowBody}>
            <Text style={list.rowTitle} numberOfLines={1}>
              {order.customerCompany || order.customerName}
            </Text>
            <Text style={list.rowSub} numberOfLines={1}>
              {litres(order.quantity)} L · {shortSlot(order)}
            </Text>
            <Text style={list.rowSub} numberOfLines={1}>
              {order.orderNumber}
              {who
                ? ` · ${who}`
                : action
                  ? ""
                  : ` · ${money(order.totalAmount)}`}
            </Text>
          </View>
        </Pressable>
        {action ? (
          <Pressable
            style={({ pressed }) => [list.pillBtn, pressed && { opacity: 0.7 }]}
            onPress={onAction}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`${STATUS_ACTION[order.status]} ${order.orderNumber}`}
          >
            <Text style={list.pillText}>{action}</Text>
          </Pressable>
        ) : (
          <Text style={[styles.status, { color: s.color }]}>{s.text}</Text>
        )}
      </ListRow>
    </View>
  );
}

export default function AdminOrdersScreen() {
  const { allOrders } = useApp();
  const [filter, setFilter] = useState<Filter>("open");
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const q = search.trim().toLowerCase();
  const matches = allOrders.filter((o) => {
    const matchStatus =
      filter === "all" ||
      (filter === "open"
        ? o.status === "pending" ||
          o.status === "confirmed" ||
          o.status === "in_transit"
        : o.status === filter);
    const matchSearch =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.customerCompany?.toLowerCase().includes(q) ||
      o.deliveryAddress.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });
  const sorted = [...matches].sort(queueOrder);

  // "To do" splits into the three steps; every other filter is one plain list
  const sections =
    filter === "open"
      ? (["pending", "in_transit", "confirmed"] as OrderStatus[])
          .map((st) => ({
            title: STATUS[st].text,
            data: sorted.filter((o) => o.status === st),
          }))
          .filter((s) => s.data.length)
      : sorted.length
        ? [{ title: "", data: sorted }]
        : [];

  return (
    <View style={styles.container}>
      <TopBar title="Orders" />
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) =>
          section.title ? (
            <Text
              style={[list.sectionTitle, { marginTop: 20 }]}
            >{`${section.title} (${section.data.length})`}</Text>
          ) : null
        }
        renderItem={({ item, index, section }) => (
          <OrderRow
            order={item}
            first={index === 0}
            last={index === section.data.length - 1}
            onAction={() => {
              setSelectedOrder(item);
              setModalVisible(true);
            }}
          />
        )}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: filter === "open" ? 0 : 16 }}>
            <View style={styles.search}>
              <Feather name="search" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search order, client, address"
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
            <Segmented options={FILTERS} value={filter} onChange={setFilter} />
          </View>
        }
        ListEmptyComponent={
          filter === "open" && !q ? (
            <EmptyState
              icon="check-circle"
              title="Nothing waiting"
              subtitle="Every order has a driver and none are on the road."
            />
          ) : (
            <EmptyState
              icon="search"
              title="No orders match"
              subtitle="Try another filter or clear the search."
            />
          )
        }
      />
      <UpdateModal
        order={selectedOrder}
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setSelectedOrder(null);
        }}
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
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    fontFamily: Fonts.regular,
    color: Colors.text,
    paddingVertical: 10,
  },
  status: { fontSize: 14, fontFamily: Fonts.medium },
  rowMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  // Sheet
  overlay: {
    flex: 1,
    backgroundColor: "rgba(18,18,18,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: 20,
    paddingBottom: 36,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: "center",
    marginBottom: 16,
  },
  sheetTitle: { fontSize: 20, fontFamily: Fonts.semibold, color: Colors.text },
  sheetSub: {
    fontSize: 15,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
    marginTop: 4,
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 15,
    fontFamily: Fonts.semibold,
    color: Colors.textMuted,
    marginBottom: 8,
    marginLeft: 4,
  },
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
    marginBottom: 10,
  },
  cancelBtn: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  cancelBtnText: {
    fontSize: 16,
    color: Colors.textMuted,
    fontFamily: Fonts.medium,
  },
});
