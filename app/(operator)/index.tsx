import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardSafeModal } from "@/components/KeyboardSafeModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DayHeader } from "@/components/ui/DayHeader";
import { QueueRow } from "@/components/ui/QueueRow";
import { EmptyState } from "@/components/ui/EmptyState";
import Colors, { Radius, Shadow } from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { useApp, Order, OrderStatus } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const OP_ACCENT = Colors.operator;

function formatCurrency(amount: number) {
  return `JMD ${amount.toLocaleString("en-JM", { minimumFractionDigits: 2 })}`;
}

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  pending: "confirmed",
  confirmed: "in_transit",
  in_transit: "delivered",
};

const STATUS_ACTION: Partial<Record<OrderStatus, string>> = {
  pending: "Confirm order",
  confirmed: "Mark on the way",
  in_transit: "Mark delivered",
};

type Filter = OrderStatus | "all" | "open";
const FILTER_TABS: { label: string; value: Filter }[] = [
  { label: "Needs action", value: "open" },
  { label: "To confirm", value: "pending" },
  { label: "Booked", value: "confirmed" },
  { label: "On the road", value: "in_transit" },
  { label: "Delivered", value: "delivered" },
  { label: "All", value: "all" },
];

/** Waiting orders first (oldest first), then booked and moving ones by their delivery day */
function queueOrder(a: Order, b: Order) {
  const rank: Partial<Record<OrderStatus, number>> = { pending: 0, in_transit: 1, confirmed: 2 };
  const r = (rank[a.status] ?? 3) - (rank[b.status] ?? 3);
  if (r) return r;
  if (a.status === "pending") return a.createdAt.localeCompare(b.createdAt);
  if (a.status === "confirmed") return (a.requestedDate ?? "").localeCompare(b.requestedDate ?? "");
  return b.createdAt.localeCompare(a.createdAt);
}

function openMaps(address: string, lat?: number, lng?: number) {
  const dest = lat && lng ? `${lat},${lng}` : encodeURIComponent(address);
  const url = Platform.OS === "ios"
    ? `maps://?daddr=${dest}`
    : `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
  Linking.openURL(url).catch(() =>
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`)
  );
}

function UpdateModal({ order, visible, onClose }: { order: Order | null; visible: boolean; onClose: () => void }) {
  const { updateOrderStatus, allOrders } = useApp();
  const { allUsers } = useAuth();
  const stopsFor = (id: string) =>
    allOrders.filter((o) => o.driverId === id && (o.status === "confirmed" || o.status === "in_transit")).length;
  const [driverId, setDriverId] = useState(order?.driverId || "");
  const [driverName, setDriverName] = useState(order?.driverName || "");
  const [driverPhone, setDriverPhone] = useState(order?.driverPhone || "");

  const drivers = allUsers.filter((u) => u.role === "delivery" && u.active !== false);

  useEffect(() => {
    setDriverId(order?.driverId || "");
    setDriverName(order?.driverName || "");
    setDriverPhone(order?.driverPhone || "");
  }, [order?.id, order?.driverId, order?.driverName, order?.driverPhone, visible]);

  if (!order) return null;
  const nextStatus = NEXT_STATUS[order.status];
  if (!nextStatus) return null;

  const handleConfirm = () => {
    if (nextStatus === "confirmed" && !driverId && !driverName.trim()) {
      Alert.alert("Driver required", "Assign a driver before confirming this order.");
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
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  return (
    <KeyboardSafeModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{STATUS_ACTION[order.status]}</Text>
          <Text style={styles.sheetSub}>{order.orderNumber} · {order.customerCompany || order.customerName}</Text>

          {(order.status === "pending" || order.status === "confirmed") && (
            <>
              <Text style={styles.fieldLabel}>Assign driver</Text>
              {drivers.length > 0 && (
                <View style={styles.driverChips}>
                  {drivers.map((d) => (
                    <Pressable
                      key={d.id}
                      style={[styles.driverChip, driverId === d.id && styles.driverChipActive]}
                      onPress={() => { setDriverId(d.id); setDriverName(d.name); setDriverPhone(d.phone); }}
                    >
                      <Feather name="user" size={15} color={driverId === d.id ? OP_ACCENT : Colors.textMuted} />
                      <Text style={[styles.driverChipText, driverId === d.id && { color: OP_ACCENT }]}>
                        {d.name} · {stopsFor(d.id)} {stopsFor(d.id) === 1 ? "stop" : "stops"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
              <View style={styles.inputWrap}>
                <Feather name="user" size={16} color={Colors.textMuted} />
                <TextInput
                  style={styles.input}
                  value={driverName}
                  onChangeText={(t) => { setDriverName(t); setDriverId(""); }}
                  placeholder="Driver name"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Driver phone</Text>
              <View style={styles.inputWrap}>
                <Feather name="phone" size={16} color={Colors.textMuted} />
                <TextInput
                  style={styles.input}
                  value={driverPhone}
                  onChangeText={setDriverPhone}
                  placeholder="+1 876 ..."
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="phone-pad"
                />
              </View>
            </>
          )}

          <Pressable style={({ pressed }) => [styles.confirmBtn, { backgroundColor: OP_ACCENT }, pressed && { opacity: 0.85 }]} onPress={handleConfirm}>
            <Feather name="check-circle" size={18} color={Colors.white} />
            <Text style={styles.confirmBtnText}>{STATUS_ACTION[order.status]}</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.75 }]} onPress={onClose}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </KeyboardSafeModal>
  );
}

function OrderCard({ order, onUpdate }: { order: Order; onUpdate: () => void }) {
  const nextStatus = NEXT_STATUS[order.status];
  return <QueueRow order={order} action={nextStatus ? STATUS_ACTION[order.status] : undefined} onAction={onUpdate} />;
}

export default function OperatorOrdersScreen() {
  const insets = useSafeAreaInsets();
  const { allOrders } = useApp();
  const { user } = useAuth();
  const [filter, setFilter] = useState<Filter>("open");
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const topPad = insets.top + 16;

  const filtered = allOrders.filter((o) => {
    const matchStatus =
      filter === "all" ||
      (filter === "open" ? o.status === "pending" || o.status === "confirmed" || o.status === "in_transit" : o.status === filter);
    const matchSearch = !search || o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      o.customerName.toLowerCase().includes(search.toLowerCase()) ||
      o.customerCompany?.toLowerCase().includes(search.toLowerCase()) ||
      o.deliveryAddress.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  const sorted = [...filtered].sort(queueOrder);
  const toConfirm = allOrders.filter((o) => o.status === "pending").length;
  const moving = allOrders.filter((o) => o.status === "in_transit").length;

  return (
    <View style={styles.container}>
      <FlatList
        data={sorted}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <DayHeader
              name={user?.name?.split(" ")[0]}
              line={`${toConfirm} to confirm · ${moving} on the road`}
              right={
                <View style={styles.roleBadge}>
                  <Feather name="briefcase" size={14} color={OP_ACCENT} />
                  <Text style={[styles.roleBadgeText, { color: OP_ACCENT }]}>Operator</Text>
                </View>
              }
            />
            <View style={styles.pad}>
            <View style={[styles.searchBox, Shadow.card]}>
              <Feather name="search" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                value={search}
                onChangeText={setSearch}
                placeholder="Search orders or customers"
                placeholderTextColor={Colors.textMuted}
              />
            </View>
            <FlatList
              data={FILTER_TABS}
              keyExtractor={(f) => f.value}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterList}
              renderItem={({ item }) => (
                <Pressable
                  style={[styles.filterTab, filter === item.value && { backgroundColor: Colors.ink, borderColor: Colors.ink }]}
                  onPress={() => setFilter(item.value)}
                >
                  <Text style={[styles.filterTabText, filter === item.value && { color: Colors.white, fontFamily: Fonts.semibold }]}>
                    {item.label}
                  </Text>
                </Pressable>
              )}
            />
            </View>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.pad}>
          <OrderCard
            order={item}
            onUpdate={() => { setSelectedOrder(item); setModalVisible(true); }}
          />
          </View>
        )}
        ListEmptyComponent={
          filter === "open" && !search ? (
            <EmptyState truck title="Nothing waiting" subtitle="Every order has a driver and none are on the road. New orders land at the top." />
          ) : (
            <EmptyState icon="search" title="No orders match" subtitle="Try another filter or clear the search." />
          )
        }
      />
      <UpdateModal order={selectedOrder} visible={modalVisible} onClose={() => { setModalVisible(false); setSelectedOrder(null); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  pad: { paddingHorizontal: 16 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  title: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text },
  roleBadge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: Colors.card, borderRadius: 999,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  roleBadgeText: { fontSize: 14, fontFamily: Fonts.bold },
  searchBox: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.card,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    gap: 10, marginBottom: 14, marginTop: -6,
  },
  searchInput: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },
  filterList: { gap: 8, paddingBottom: 16 },
  filterTab: { paddingHorizontal: 16, paddingVertical: 10, minHeight: 44, justifyContent: "center", borderRadius: 999, backgroundColor: Colors.card, borderWidth: 1.5, borderColor: Colors.border },
  filterTabText: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium },
  orderCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: Colors.border },
  orderTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 10 },
  orderNum: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  orderCustomer: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  orderMeta: { flexDirection: "row", gap: 14, marginBottom: 12, flexWrap: "wrap" },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  orderBottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: Colors.divider, paddingTop: 12, marginBottom: 12 },
  orderAmount: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  driverBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: OP_ACCENT + "1F", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  driverBadgeText: { fontSize: 14, fontFamily: Fonts.semibold },
  cardActions: { flexDirection: "row", gap: 10 },
  navigateBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 12, minHeight: 48, paddingHorizontal: 16, borderWidth: 1.5, borderColor: Colors.primary, backgroundColor: Colors.card },
  navigateBtnText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.primary },
  actionBtn: { borderRadius: 12, minHeight: 48, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  actionBtnText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.white },
  emptyState: { alignItems: "center", paddingVertical: 60, gap: 10 },
  emptyTitle: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.textMuted },
  // Modal
  overlay: { flex: 1, backgroundColor: "rgba(18,18,18,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: Colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: "center", marginBottom: 20 },
  sheetTitle: { fontSize: 20, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 4 },
  sheetSub: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginBottom: 20 },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 8 },
  driverChips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  driverChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44, borderRadius: 999, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.card },
  driverChipActive: { borderColor: OP_ACCENT, backgroundColor: OP_ACCENT + "1F" },
  driverChipText: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium },
  inputWrap: { flexDirection: "row", alignItems: "center", backgroundColor: Colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, gap: 10, borderWidth: 1, borderColor: Colors.border },
  input: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },
  confirmBtn: { borderRadius: 14, minHeight: 52, paddingVertical: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 20 },
  confirmBtnText: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.white },
  cancelBtn: { borderRadius: 14, minHeight: 48, paddingVertical: 14, alignItems: "center", justifyContent: "center", marginTop: 10 },
  cancelBtnText: { fontSize: 16, color: Colors.text, fontFamily: Fonts.medium },
});
