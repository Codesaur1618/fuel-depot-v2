import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardSafeModal } from "@/components/KeyboardSafeModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors, { Shadow } from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { useApp } from "@/context/AppContext";
import { useAuth, AuthUser, CustomerFormData } from "@/context/AuthContext";

// ── Shared helpers ─────────────────────────────────────────────────────────

function initials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
}

function formatCurrency(amount: number) {
  return `JMD ${amount.toLocaleString("en-JM", { minimumFractionDigits: 0 })}`;
}

function formatDate(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-JM", { day: "numeric", month: "short", year: "numeric" });
}

// ── Field component ────────────────────────────────────────────────────────

function Field({
  label,
  value,
  onChange,
  placeholder,
  icon,
  keyboardType,
  secure,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  icon: string;
  keyboardType?: any;
  secure?: boolean;
  required?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>
        {label}
        {required && <Text style={{ color: Colors.accent }}> *</Text>}
      </Text>
      <View style={styles.inputWrap}>
        <Feather name={icon as any} size={16} color={Colors.textMuted} />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder || label}
          placeholderTextColor={Colors.textMuted}
          keyboardType={keyboardType}
          secureTextEntry={secure && !show}
          autoCapitalize={keyboardType === "email-address" ? "none" : "words"}
          autoCorrect={false}
        />
        {secure && (
          <Pressable onPress={() => setShow(!show)} hitSlop={12}>
            <Feather name={show ? "eye-off" : "eye"} size={18} color={Colors.textMuted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

// ── Create / Edit Modal ────────────────────────────────────────────────────

function CustomerFormModal({
  visible,
  customer,
  onClose,
  onSaved,
}: {
  visible: boolean;
  customer: AuthUser | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { adminCreateCustomer, adminUpdateCustomer } = useAuth();
  const isEdit = !!customer;

  const [name, setName] = useState(customer?.name || "");
  const [company, setCompany] = useState(customer?.company || "");
  const [phone, setPhone] = useState(customer?.phone || "");
  const [email, setEmail] = useState(customer?.email || "");
  const [address, setAddress] = useState(customer?.address || "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Reset form when modal opens with new data
  React.useEffect(() => {
    if (visible) {
      setName(customer?.name || "");
      setCompany(customer?.company || "");
      setPhone(customer?.phone || "");
      setEmail(customer?.email || "");
      setAddress(customer?.address || "");
      setPassword("");
      setError("");
    }
  }, [visible, customer]);

  const handleSave = async () => {
    setError("");
    setLoading(true);

    let result;
    if (isEdit) {
      const updateData: any = { name, company, phone, email, address };
      if (password) updateData.newPassword = password;
      result = await adminUpdateCustomer(customer!.id, updateData);
    } else {
      const formData: CustomerFormData = { name, company, phone, email, address, password: password || "password123" };
      result = await adminCreateCustomer(formData);
    }

    setLoading(false);
    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved();
    } else {
      setError(result.error || "Something went wrong");
    }
  };

  return (
    <KeyboardSafeModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.overlayBg} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />

          {/* Header */}
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetTitle}>
                {isEdit ? "Edit account" : "New customer account"}
              </Text>
              <Text style={styles.sheetSubtitle}>
                {isEdit
                  ? `Editing ${customer?.accountNumber}`
                  : "Create a customer login for the app"}
              </Text>
            </View>
            <Pressable style={styles.closeBtn} onPress={onClose}>
              <Feather name="x" size={20} color={Colors.text} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {error ? (
              <View style={styles.errorBanner}>
                <Feather name="alert-circle" size={16} color={Colors.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.sectionDivider}>Contact info</Text>
            <Field label="Full name" value={name} onChange={setName} icon="user" placeholder="John Smith" required />
            <Field label="Company or business" value={company} onChange={setCompany} icon="briefcase" placeholder="AGIC Ocho Rios" />
            <Field label="Phone number" value={phone} onChange={setPhone} icon="phone" placeholder="+1 876 555 0100" keyboardType="phone-pad" />
            <Field label="Email address" value={email} onChange={(t) => { setEmail(t); setError(""); }} icon="mail" placeholder="customer@example.com" keyboardType="email-address" required />
            <Field label="Delivery address" value={address} onChange={setAddress} icon="map-pin" placeholder="Kingston, Jamaica" />

            <Text style={styles.sectionDivider}>
              {isEdit ? "Change password (leave blank to keep)" : "Login password"}
            </Text>
            <Field
              label={isEdit ? "New password" : "Password"}
              value={password}
              onChange={setPassword}
              icon="lock"
              secure
              placeholder={isEdit ? "Leave blank to keep current" : "Default: password123"}
            />

            {!isEdit && (
              <View style={styles.defaultPwdNote}>
                <Feather name="info" size={16} color={Colors.accent} />
                <Text style={styles.defaultPwdText}>
                  If left blank, default password will be{" "}
                  <Text style={{ fontFamily: Fonts.semibold }}>password123</Text>
                </Text>
              </View>
            )}

            <Pressable
              style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }, loading && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={loading}
            >
              <Feather name={isEdit ? "check" : "user-plus"} size={18} color={Colors.white} />
              <Text style={styles.saveBtnText}>
                {loading ? "Saving..." : isEdit ? "Save changes" : "Create account"}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </KeyboardSafeModal>
  );
}

// ── Reset Password Modal ───────────────────────────────────────────────────

function ResetPasswordModal({
  visible,
  customer,
  onClose,
}: {
  visible: boolean;
  customer: AuthUser | null;
  onClose: () => void;
}) {
  const { adminResetPassword } = useAuth();
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  React.useEffect(() => {
    if (visible) { setNewPwd(""); setConfirmPwd(""); setError(""); setDone(false); }
  }, [visible]);

  const handleReset = async () => {
    if (!newPwd) { setError("Enter a new password"); return; }
    if (newPwd !== confirmPwd) { setError("Passwords do not match"); return; }
    const result = await adminResetPassword(customer!.id, newPwd);
    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDone(true);
    } else {
      setError(result.error || "Failed");
    }
  };

  return (
    <KeyboardSafeModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.overlayBg} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: 40 }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Reset password</Text>
          <Text style={styles.sheetSubtitle}>{customer?.name} · {customer?.accountNumber}</Text>

          {done ? (
            <View style={styles.successBanner}>
              <Feather name="check-circle" size={20} color={Colors.primaryDark} />
              <Text style={styles.successText}>Password updated successfully</Text>
            </View>
          ) : (
            <>
              {error ? (
                <View style={styles.errorBanner}>
                  <Feather name="alert-circle" size={16} color={Colors.error} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}
              <Field label="New password" value={newPwd} onChange={setNewPwd} icon="lock" secure placeholder="Min. 6 characters" />
              <Field label="Confirm password" value={confirmPwd} onChange={setConfirmPwd} icon="lock" secure placeholder="Repeat password" />
              <Pressable
                style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }]}
                onPress={handleReset}
              >
                <Feather name="refresh-cw" size={18} color={Colors.white} />
                <Text style={styles.saveBtnText}>Reset password</Text>
              </Pressable>
            </>
          )}

          <Pressable style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelBtnText}>{done ? "Close" : "Cancel"}</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardSafeModal>
  );
}

// ── Delete Confirm Modal ───────────────────────────────────────────────────

function DeleteConfirmModal({
  visible,
  customer,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  customer: AuthUser | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <KeyboardSafeModal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.overlayBg} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: 40 }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.deleteIconWrap}>
            <Feather name="trash-2" size={28} color={Colors.error} />
          </View>
          <Text style={[styles.sheetTitle, { textAlign: "center" }]}>Delete account?</Text>
          <Text style={styles.deleteWarning}>
            This will permanently remove <Text style={{ color: Colors.text, fontFamily: Fonts.semibold }}>{customer?.name}</Text>'s account.
            Their order history will be preserved.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.85 }]}
            onPress={onConfirm}
          >
            <Text style={styles.deleteBtnText}>Yes, delete account</Text>
          </Pressable>
          <Pressable style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardSafeModal>
  );
}

// ── Customer Card ──────────────────────────────────────────────────────────

function CustomerCard({
  customer,
  onEdit,
  onResetPwd,
  onDelete,
}: {
  customer: AuthUser;
  onEdit: () => void;
  onResetPwd: () => void;
  onDelete: () => void;
}) {
  const { allOrders, allInvoices } = useApp();
  const [expanded, setExpanded] = useState(false);

  const orders = allOrders.filter((o) => o.customerId === customer.id);
  const delivered = orders.filter((o) => o.status === "delivered");
  const totalSpend = delivered.reduce((s, o) => s + o.totalAmount, 0);
  const unpaid = allInvoices.filter((i) => i.customerId === customer.id && i.status === "unpaid").length;

  return (
    <View style={styles.customerCard}>
      {/* Card header — always visible */}
      <Pressable style={styles.cardHeader} onPress={() => setExpanded(!expanded)}>
        <View style={styles.avatarWrap}>
          <Text style={styles.avatarText}>{initials(customer.name)}</Text>
        </View>
        <View style={styles.cardInfo}>
          <Text style={styles.customerName}>{customer.name}</Text>
          <Text style={styles.customerCompany}>{customer.company || "—"}</Text>
          <View style={styles.badgeRow}>
            <View style={styles.acctBadge}>
              <Text style={styles.acctBadgeText}>{customer.accountNumber}</Text>
            </View>
            {unpaid > 0 && (
              <View style={styles.unpaidBadge}>
                <Text style={styles.unpaidBadgeText}>{unpaid} unpaid</Text>
              </View>
            )}
          </View>
        </View>
        <Feather name={expanded ? "chevron-up" : "chevron-down"} size={18} color={Colors.textMuted} />
      </Pressable>

      {/* Quick stats row */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statVal}>{orders.length}</Text>
          <Text style={styles.statLbl}>Orders</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statVal}>{delivered.length}</Text>
          <Text style={styles.statLbl}>Delivered</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={[styles.statVal, { fontSize: 15 }]}>
            {totalSpend > 0 ? `JMD ${(totalSpend / 1000).toFixed(0)}K` : "—"}
          </Text>
          <Text style={styles.statLbl}>Spend</Text>
        </View>
      </View>

      {/* Expanded details */}
      {expanded && (
        <View style={styles.expandedSection}>
          <View style={styles.detailRow}>
            <Feather name="mail" size={15} color={Colors.textMuted} />
            <Text style={styles.detailText}>{customer.email}</Text>
          </View>
          <View style={styles.detailRow}>
            <Feather name="phone" size={15} color={Colors.textMuted} />
            <Text style={styles.detailText}>{customer.phone || "No phone"}</Text>
          </View>
          <View style={styles.detailRow}>
            <Feather name="map-pin" size={15} color={Colors.textMuted} />
            <Text style={styles.detailText}>{customer.address || "No address"}</Text>
          </View>
          <View style={styles.detailRow}>
            <Feather name="calendar" size={15} color={Colors.textMuted} />
            <Text style={styles.detailText}>Joined {formatDate(customer.createdAt)}</Text>
          </View>

          {/* Actions */}
          <View style={styles.actionRow}>
            <Pressable
              style={({ pressed }) => [styles.actionBtn, styles.editBtn, pressed && { opacity: 0.8 }]}
              onPress={onEdit}
            >
              <Feather name="edit-2" size={15} color={Colors.primary} />
              <Text style={[styles.actionBtnText, { color: Colors.primary }]}>Edit</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.actionBtn, styles.pwdBtn, pressed && { opacity: 0.8 }]}
              onPress={onResetPwd}
            >
              <Feather name="key" size={15} color={Colors.accent} />
              <Text style={[styles.actionBtnText, { color: Colors.accent }]}>Reset pwd</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.actionBtn, styles.delBtn, pressed && { opacity: 0.8 }]}
              onPress={onDelete}
            >
              <Feather name="trash-2" size={15} color={Colors.error} />
              <Text style={[styles.actionBtnText, { color: Colors.error }]}>Delete</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────

export default function CustomersScreen() {
  const insets = useSafeAreaInsets();
  const { allCustomers, adminDeleteCustomer } = useAuth();
  const [search, setSearch] = useState("");
  const [formModal, setFormModal] = useState(false);
  const [editCustomer, setEditCustomer] = useState<AuthUser | null>(null);
  const [resetPwdCustomer, setResetPwdCustomer] = useState<AuthUser | null>(null);
  const [deleteCustomer, setDeleteCustomer] = useState<AuthUser | null>(null);

  const topPad = insets.top + 16;

  const filtered = allCustomers.filter(
    (c) =>
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.company.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      c.accountNumber.toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async () => {
    if (!deleteCustomer) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    await adminDeleteCustomer(deleteCustomer.id);
    setDeleteCustomer(null);
  };

  const openEdit = (c: AuthUser) => {
    setEditCustomer(c);
    setFormModal(true);
  };

  const openCreate = () => {
    setEditCustomer(null);
    setFormModal(true);
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, { paddingTop: topPad, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <CustomerCard
            customer={item}
            onEdit={() => openEdit(item)}
            onResetPwd={() => setResetPwdCustomer(item)}
            onDelete={() => setDeleteCustomer(item)}
          />
        )}
        ListHeaderComponent={
          <View>
            {/* Header */}
            <View style={styles.pageHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Customers</Text>
                <Text style={styles.subtitle}>{allCustomers.length} registered account{allCustomers.length !== 1 ? "s" : ""}</Text>
              </View>
              <Pressable
                style={({ pressed }) => [styles.createBtn, pressed && { opacity: 0.85 }]}
                onPress={openCreate}
              >
                <Feather name="user-plus" size={18} color={Colors.white} />
                <Text style={styles.createBtnText}>New account</Text>
              </Pressable>
            </View>

            {/* Search */}
            <View style={styles.searchBox}>
              <Feather name="search" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search by name, company, email, account..."
                placeholderTextColor={Colors.textMuted}
                value={search}
                onChangeText={setSearch}
              />
              {!!search && (
                <Pressable onPress={() => setSearch("")} hitSlop={12}>
                  <Feather name="x" size={18} color={Colors.textMuted} />
                </Pressable>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="users" size={40} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>No customers yet</Text>
            <Text style={styles.emptySubtitle}>Tap "New account" to create one</Text>
            <Pressable style={styles.emptyCreateBtn} onPress={openCreate}>
              <Feather name="user-plus" size={18} color={Colors.white} />
              <Text style={styles.createBtnText}>Create first account</Text>
            </Pressable>
          </View>
        }
      />

      {/* Floating Create Button */}
      <Pressable
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        onPress={openCreate}
      >
        <Feather name="user-plus" size={22} color={Colors.white} />
      </Pressable>

      {/* Modals */}
      <CustomerFormModal
        visible={formModal}
        customer={editCustomer}
        onClose={() => { setFormModal(false); setEditCustomer(null); }}
        onSaved={() => { setFormModal(false); setEditCustomer(null); }}
      />
      <ResetPasswordModal
        visible={!!resetPwdCustomer}
        customer={resetPwdCustomer}
        onClose={() => setResetPwdCustomer(null)}
      />
      <DeleteConfirmModal
        visible={!!deleteCustomer}
        customer={deleteCustomer}
        onClose={() => setDeleteCustomer(null)}
        onConfirm={handleDelete}
      />
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  list: { paddingHorizontal: 20 },

  pageHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 12, marginBottom: 16 },
  title: { fontSize: 28, fontFamily: Fonts.bold, color: Colors.text },
  subtitle: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  createBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.primary, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 10, minHeight: 48,
  },
  createBtnText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.white },

  searchBox: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.card,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 50,
    gap: 10, marginBottom: 16, ...Shadow.card,
  },
  searchInput: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },

  customerCard: {
    backgroundColor: Colors.card, borderRadius: 20, marginBottom: 12,
    ...Shadow.card,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, minHeight: 44 },
  avatarWrap: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: Colors.primaryTint, borderWidth: 1.5,
    borderColor: Colors.primary + "50", alignItems: "center", justifyContent: "center",
  },
  avatarText: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.primaryDark },
  cardInfo: { flex: 1 },
  customerName: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  customerCompany: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  badgeRow: { flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" },
  acctBadge: {
    backgroundColor: Colors.surface, borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 3,
    borderWidth: 1, borderColor: Colors.border,
  },
  acctBadgeText: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.textMuted },
  unpaidBadge: {
    backgroundColor: Colors.accent + "1F", borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 3,
  },
  unpaidBadgeText: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.accent },

  statsRow: {
    flexDirection: "row", borderTopWidth: 1, borderTopColor: Colors.divider,
    paddingVertical: 12, paddingHorizontal: 14,
  },
  statItem: { flex: 1, alignItems: "center" },
  statDivider: { width: 1, backgroundColor: Colors.divider },
  statVal: { fontSize: 18, fontFamily: Fonts.bold, color: Colors.text },
  statLbl: { fontSize: 13, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },

  expandedSection: { borderTopWidth: 1, borderTopColor: Colors.divider, padding: 16, backgroundColor: Colors.surface },
  detailRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  detailText: { fontSize: 15, color: Colors.text, fontFamily: Fonts.regular, flex: 1 },

  actionRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  actionBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    borderRadius: 12, paddingVertical: 10, paddingHorizontal: 6, minHeight: 44, borderWidth: 1.5,
    backgroundColor: Colors.card,
  },
  actionBtnText: { fontSize: 14, fontFamily: Fonts.semibold },
  editBtn: { borderColor: Colors.primary },
  pwdBtn: { borderColor: Colors.accent },
  delBtn: { borderColor: Colors.error },

  emptyState: { alignItems: "center", paddingVertical: 60, gap: 10 },
  emptyTitle: { fontSize: 18, fontFamily: Fonts.semibold, color: Colors.text },
  emptySubtitle: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  emptyCreateBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.primary, borderRadius: 14,
    paddingHorizontal: 20, paddingVertical: 12, minHeight: 50, marginTop: 8,
  },

  fab: {
    position: "absolute", bottom: 100, right: 20,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: "center", justifyContent: "center",
    shadowColor: Colors.ink, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2, shadowRadius: 10, elevation: 4,
  },

  // Modal shared
  overlay: { flex: 1, justifyContent: "flex-end" },
  overlayBg: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(18,18,18,0.45)" },
  sheet: {
    backgroundColor: Colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, maxHeight: "90%",
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: "center", marginBottom: 20 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 20 },
  sheetTitle: { fontSize: 22, fontFamily: Fonts.bold, color: Colors.text },
  sheetSubtitle: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  closeBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border, alignItems: "center", justifyContent: "center",
  },

  sectionDivider: {
    fontSize: 16, fontFamily: Fonts.bold, color: Colors.text,
    marginTop: 16, marginBottom: 12,
  },
  fieldGroup: { marginBottom: 14 },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 8 },
  inputWrap: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.card,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 50,
    gap: 10, borderWidth: 1, borderColor: Colors.border,
  },
  input: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },

  defaultPwdNote: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.accent + "1F", borderRadius: 14, padding: 14, marginBottom: 4,
    borderWidth: 1, borderColor: Colors.accent + "40",
  },
  defaultPwdText: { fontSize: 14, color: Colors.accent, fontFamily: Fonts.regular, flex: 1 },

  saveBtn: {
    backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 16, minHeight: 52,
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, marginTop: 16, marginBottom: 8,
  },
  saveBtnText: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.white },
  cancelBtn: { paddingVertical: 12, minHeight: 48, alignItems: "center", justifyContent: "center" },
  cancelBtnText: { fontSize: 16, color: Colors.textMuted, fontFamily: Fonts.medium },

  errorBanner: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.errorTint, borderRadius: 14, padding: 14, marginBottom: 12,
    borderWidth: 1, borderColor: Colors.error + "40",
  },
  errorText: { fontSize: 15, color: Colors.error, fontFamily: Fonts.medium, flex: 1 },
  successBanner: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.primaryTint, borderRadius: 14, padding: 16, marginVertical: 16,
  },
  successText: { fontSize: 15, color: Colors.primaryDark, fontFamily: Fonts.semibold, flexShrink: 1 },

  deleteIconWrap: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: Colors.errorTint, alignItems: "center", justifyContent: "center",
    alignSelf: "center", marginBottom: 14,
  },
  deleteWarning: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, textAlign: "center", marginTop: 6, marginBottom: 24, lineHeight: 22 },
  deleteBtn: {
    backgroundColor: Colors.error, borderRadius: 14, paddingVertical: 15, minHeight: 52,
    alignItems: "center", justifyContent: "center", marginBottom: 8,
  },
  deleteBtnText: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.white },
});
