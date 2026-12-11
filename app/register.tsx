import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { BrandLogo } from "@/components/BrandLogo";
import Colors, { DayWash, Radius, Shadow, dayPart } from "@/constants/colors";
import { Fonts } from "@/constants/type";
import { useAuth } from "@/context/AuthContext";

function Field({
  label,
  value,
  onChange,
  placeholder,
  icon,
  keyboardType,
  secure,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  icon: string;
  keyboardType?: any;
  secure?: boolean;
}) {
  const [showPwd, setShowPwd] = useState(false);
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <Feather name={icon as any} size={18} color={Colors.textMuted} />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder || label}
          placeholderTextColor={Colors.textMuted}
          keyboardType={keyboardType}
          secureTextEntry={secure && !showPwd}
          autoCapitalize={keyboardType === "email-address" ? "none" : "words"}
          autoCorrect={false}
        />
        {secure && (
          <Pressable onPress={() => setShowPwd(!showPwd)} hitSlop={10} accessibilityRole="button" accessibilityLabel={showPwd ? "Hide password" : "Show password"}>
            <Feather name={showPwd ? "eye-off" : "eye"} size={18} color={Colors.textMuted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const topPad = insets.top + 16;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom + 20;

  const handleRegister = async () => {
    if (!name || !email || !password) {
      setError("Please fill in all required fields");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setError("");
    setLoading(true);
    const result = await register({ name, company, phone, email, address, password });
    setLoading(false);
    if (result.success) {
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } else {
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(result.error || "Registration failed");
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPad }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient colors={DayWash[dayPart()]} style={[styles.header, { paddingTop: topPad }]}>
          <View style={styles.headTop}>
            <Pressable
              style={styles.backBtn}
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/login"))}
              accessibilityRole="button"
              accessibilityLabel="Back to sign in"
            >
              <Feather name="arrow-left" size={22} color={Colors.text} />
            </Pressable>
            <BrandLogo width={118} variant="wordmark" />
          </View>
          <Text style={styles.title} accessibilityRole="header">Open a fuel account</Text>
          <Text style={styles.subtitle}>For businesses, farms and sites that take bulk diesel or petrol.</Text>
          <View style={styles.perks}>
            {[
              { icon: "droplet", text: "100 to 400 litres a drop" },
              { icon: "clock", text: "Morning or afternoon, Monday to Friday" },
              { icon: "file-text", text: "Billed with GCT, pay by transfer or cheque" },
            ].map((p) => (
              <View key={p.text} style={styles.perk}>
                <Feather name={p.icon as any} size={16} color={Colors.ink} />
                <Text style={styles.perkText}>{p.text}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        <View style={styles.content}>
        {/* Form */}
        <View style={[styles.card, Shadow.lifted]}>
          {error ? (
            <View style={styles.errorBanner}>
              <Feather name="alert-circle" size={18} color={Colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Text style={styles.sectionHeader}>About you</Text>
          <Field label="Full name *" value={name} onChange={setName} icon="user" placeholder="John Smith" />
          <Field label="Company or business" value={company} onChange={setCompany} icon="briefcase" placeholder="AGIC Ocho Rios" />
          <Field label="Phone number" value={phone} onChange={setPhone} icon="phone" placeholder="+1 876 555 0000" keyboardType="phone-pad" />

          <View style={styles.divider} />
          <Text style={styles.sectionHeader}>Delivery</Text>
          <Field label="Delivery address" value={address} onChange={setAddress} icon="map-pin" placeholder="Kingston, Jamaica" />

          <View style={styles.divider} />
          <Text style={styles.sectionHeader}>Sign-in details</Text>
          <Field label="Email address *" value={email} onChange={(t) => { setEmail(t); setError(""); }} icon="mail" placeholder="you@example.com" keyboardType="email-address" />
          <Field label="Password * (at least 6 characters)" value={password} onChange={setPassword} icon="lock" secure />
          <Field label="Confirm password *" value={confirmPassword} onChange={setConfirmPassword} icon="lock" secure />

          <Pressable
            style={({ pressed }) => [
              styles.submitBtn,
              pressed && { opacity: 0.85 },
              loading && { opacity: 0.7 },
            ]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <>
                <Text style={styles.submitBtnText}>Create account</Text>
                <Feather name="arrow-right" size={20} color={Colors.white} />
              </>
            )}
          </Pressable>
        </View>

        <View style={styles.loginRow}>
          <Text style={styles.loginText}>Already have an account? </Text>
          <Pressable onPress={() => router.replace("/login")}>
            <Text style={styles.loginLink}>Sign in</Text>
          </Pressable>
        </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20 },
  backBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.card,
    alignItems: "center", justifyContent: "center",
  },
  header: { paddingHorizontal: 20, paddingBottom: 44 },
  headTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  title: { fontSize: 28, lineHeight: 34, fontFamily: Fonts.bold, color: Colors.ink, marginBottom: 4 },
  subtitle: { fontSize: 15, lineHeight: 21, color: Colors.textMuted, fontFamily: Fonts.regular },
  perks: { gap: 8, marginTop: 14 },
  perk: { flexDirection: "row", alignItems: "center", gap: 10 },
  perkText: { flex: 1, fontSize: 15, fontFamily: Fonts.medium, color: Colors.text },
  card: {
    backgroundColor: Colors.card, borderRadius: Radius.xl, padding: 20,
    marginTop: -24, marginBottom: 20,
  },
  errorBanner: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.errorTint, borderRadius: 12, padding: 12,
    marginBottom: 16, borderWidth: 1, borderColor: Colors.error + "40",
  },
  errorText: { fontSize: 15, color: Colors.error, fontFamily: Fonts.medium, flex: 1 },
  sectionHeader: {
    fontSize: 17, fontFamily: Fonts.bold, color: Colors.text, marginBottom: 12,
  },
  divider: { height: 1, backgroundColor: Colors.divider, marginVertical: 18 },
  fieldGroup: { marginBottom: 14 },
  fieldLabel: {
    fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 8,
  },
  inputWrap: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: Colors.background, borderRadius: Radius.md,
    paddingHorizontal: 14, minHeight: 52,
    gap: 10, borderWidth: 1, borderColor: Colors.border,
  },
  input: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16, paddingVertical: 14 },
  submitBtn: {
    backgroundColor: Colors.ink, borderRadius: Radius.md, minHeight: 56,
    paddingVertical: 16, flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 10, marginTop: 10,
  },
  submitBtnText: { fontSize: 18, fontFamily: Fonts.bold, color: Colors.white },
  loginRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginBottom: 20 },
  loginText: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  loginLink: { fontSize: 15, color: Colors.primary, fontFamily: Fonts.semibold, paddingVertical: 8 },
});
