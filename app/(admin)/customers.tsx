import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  FlatList,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardSafeModal } from "@/components/KeyboardSafeModal";
import { EmptyState } from "@/components/ui/EmptyState";
import { InfoRow, ListRow, TopBar, list } from "@/components/ui/List";
import Colors, { Radius } from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { useApp } from "@/context/AppContext";
import { useAuth, AuthUser, CustomerFormData } from "@/context/AuthContext";

// ── Shared helpers ─────────────────────────────────────────────────────────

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
                {isEdit ? "Edit account" : "New client account"}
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
                <Feather name="info" size={16} color={Colors.textMuted} />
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
            <Feather name="trash-2" size={26} color={Colors.error} />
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

// ── Client row ─────────────────────────────────────────────────────────────

function ClientRow({
  customer,
  first,
  last,
  onEdit,
  onResetPwd,
  onDelete,
}: {
  customer: AuthUser;
  first: boolean;
  last: boolean;
  onEdit: () => void;
  onResetPwd: () => void;
  onDelete: () => void;
}) {
  const { allOrders, allInvoices } = useApp();
  const [expanded, setExpanded] = useState(false);

  const orders = allOrders.filter((o) => o.customerId === customer.id);
  const delivered = orders.filter((o) => o.status === "delivered");
  const totalSpend = delivered.reduce((s, o) => s + o.totalAmount, 0);
  const unpaid = allInvoices.filter(
    (i) => i.customerId === customer.id && (i.status === "unpaid" || i.status === "overdue"),
  ).length;

  return (
    <View style={[list.item, first && list.itemFirst, last && list.itemLast]}>
      <ListRow
        first={first}
        onPress={() => setExpanded(!expanded)}
        label={`${expanded ? "Hide" : "Show"} ${customer.name}`}
      >
        <View style={list.rowBody}>
          <Text style={list.rowTitle} numberOfLines={1}>
            {customer.company || customer.name}
          </Text>
          <Text style={list.rowSub} numberOfLines={1}>
            {customer.company ? `${customer.name} · ` : ""}
            {customer.accountNumber}
          </Text>
          {unpaid > 0 ? (
            <Text style={[list.rowSub, { color: Colors.accent }]}>
              {unpaid} {unpaid === 1 ? "bill" : "bills"} to pay
            </Text>
          ) : null}
        </View>
        <Feather name={expanded ? "chevron-up" : "chevron-down"} size={20} color={Colors.textMuted} />
      </ListRow>

      {expanded && (
        <View style={{ backgroundColor: Colors.surface }}>
          <InfoRow label="Email" value={customer.email} />
          <InfoRow label="Phone" value={customer.phone || "None"} />
          <InfoRow label="Address" value={customer.address || "None"} />
          <InfoRow label="Joined" value={formatDate(customer.createdAt)} />
          <InfoRow label="Orders" value={`${orders.length} · ${delivered.length} delivered`} />
          <InfoRow label="Spent" value={totalSpend > 0 ? formatCurrency(totalSpend) : "Nothing yet"} />
          {customer.phone ? (
            <ListRow dense onPress={() => Linking.openURL(`tel:${customer.phone.replace(/[^\d+]/g, "")}`)} label={`Call ${customer.name}`}>
              <Text style={[list.rowTitle, { color: Colors.primary, flex: 1 }]}>Call</Text>
              <Feather name="phone" size={18} color={Colors.primary} />
            </ListRow>
          ) : null}
          <ListRow dense onPress={onEdit} label={`Edit ${customer.name}`}>
            <Text style={[list.rowTitle, { color: Colors.primary, flex: 1 }]}>Edit details</Text>
            <Feather name="edit-2" size={18} color={Colors.primary} />
          </ListRow>
          <ListRow dense onPress={onResetPwd} label={`Reset password for ${customer.name}`}>
            <Text style={[list.rowTitle, { color: Colors.primary, flex: 1 }]}>Reset password</Text>
            <Feather name="key" size={18} color={Colors.primary} />
          </ListRow>
          <ListRow dense onPress={onDelete} label={`Delete ${customer.name}`}>
            <Text style={[list.rowTitle, { color: Colors.error, flex: 1 }]}>Delete account</Text>
            <Feather name="trash-2" size={18} color={Colors.error} />
          </ListRow>
        </View>
      )}
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────

export default function CustomersScreen() {
  const { allCustomers, adminDeleteCustomer } = useAuth();
  const [search, setSearch] = useState("");
  const [formModal, setFormModal] = useState(false);
  const [editCustomer, setEditCustomer] = useState<AuthUser | null>(null);
  const [resetPwdCustomer, setResetPwdCustomer] = useState<AuthUser | null>(null);
  const [deleteCustomer, setDeleteCustomer] = useState<AuthUser | null>(null);

  const q = search.trim().toLowerCase();
  const filtered = allCustomers
    .filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.accountNumber.toLowerCase().includes(q),
    )
    .sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name));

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
      <TopBar
        title="Clients"
        right={
          <Pressable
            style={({ pressed }) => [list.pillBtn, pressed && { opacity: 0.7 }]}
            onPress={openCreate}
            accessibilityRole="button"
            accessibilityLabel="New client account"
          >
            <Feather name="plus" size={16} color={Colors.primary} />
            <Text style={list.pillText}>New</Text>
          </Pressable>
        }
      />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => (
          <ClientRow
            customer={item}
            first={index === 0}
            last={index === filtered.length - 1}
            onEdit={() => openEdit(item)}
            onResetPwd={() => setResetPwdCustomer(item)}
            onDelete={() => setDeleteCustomer(item)}
          />
        )}
        ListHeaderComponent={
          <View style={{ marginBottom: 16 }}>
            <View style={styles.searchBox}>
              <Feather name="search" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search name, company, email, account"
                placeholderTextColor={Colors.textMuted}
                value={search}
                onChangeText={setSearch}
                accessibilityLabel="Search clients"
              />
              {!!search && (
                <Pressable onPress={() => setSearch("")} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
                  <Feather name="x" size={18} color={Colors.text} />
                </Pressable>
              )}
            </View>
            <Text style={[list.footnote, { marginTop: 10 }]}>
              {allCustomers.length} {allCustomers.length === 1 ? "account" : "accounts"}. Tap one for details.
            </Text>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="users"
            title={q ? "No clients match" : "No clients yet"}
            subtitle={q ? "Try a different word." : "Tap New to make a client account."}
          />
        }
      />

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
  list: { padding: 16, paddingBottom: 120 },

  searchBox: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.card,
    borderRadius: Radius.sm, paddingHorizontal: 12, minHeight: 44, gap: 8,
    borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border,
  },
  searchInput: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16, paddingVertical: 10 },

  // Sheets
  overlay: { flex: 1, justifyContent: "flex-end" },
  overlayBg: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(18,18,18,0.45)" },
  sheet: {
    backgroundColor: Colors.card, borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg,
    padding: 20, maxHeight: "90%",
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: "center", marginBottom: 16 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 },
  sheetTitle: { fontSize: 20, fontFamily: Fonts.semibold, color: Colors.text },
  sheetSubtitle: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, marginTop: 2 },
  closeBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },

  sectionDivider: {
    fontSize: 15, fontFamily: Fonts.semibold, color: Colors.textMuted,
    marginTop: 16, marginBottom: 10,
  },
  fieldGroup: { marginBottom: 12 },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.medium, color: Colors.text, marginBottom: 6 },
  inputWrap: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.card,
    borderRadius: Radius.sm, paddingHorizontal: 12, minHeight: 46,
    gap: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border,
  },
  input: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16, paddingVertical: 10 },

  defaultPwdNote: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  defaultPwdText: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.regular, flex: 1 },

  saveBtn: {
    backgroundColor: Colors.primary, borderRadius: Radius.md, minHeight: 52,
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, marginTop: 16, marginBottom: 8,
  },
  saveBtnText: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.white },
  cancelBtn: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  cancelBtnText: { fontSize: 16, color: Colors.textMuted, fontFamily: Fonts.medium },

  errorBanner: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.errorTint, borderRadius: Radius.sm, padding: 12, marginBottom: 12,
  },
  errorText: { fontSize: 15, color: Colors.error, fontFamily: Fonts.medium, flex: 1 },
  successBanner: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.primaryTint, borderRadius: Radius.sm, padding: 14, marginVertical: 16,
  },
  successText: { fontSize: 15, color: Colors.primaryDark, fontFamily: Fonts.semibold, flexShrink: 1 },

  deleteIconWrap: { alignSelf: "center", marginBottom: 10 },
  deleteWarning: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, textAlign: "center", marginTop: 6, marginBottom: 20, lineHeight: 22 },
  deleteBtn: {
    backgroundColor: Colors.error, borderRadius: Radius.md, minHeight: 52,
    alignItems: "center", justifyContent: "center", marginBottom: 8,
  },
  deleteBtnText: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.white },
});
