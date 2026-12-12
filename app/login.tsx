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
import { BrandLogo } from "@/components/BrandLogo";
import { FuelChip } from "@/components/ui/FuelTag";
import { ListRow, Section, list } from "@/components/ui/List";
import Colors, { Radius } from "@/constants/colors";
import { useApp } from "@/context/AppContext";
import { COMPANY_TAGLINE } from "@/constants/jamaica";
import { Fonts, money } from "@/constants/type";
import type { FuelType } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

const FUELS: FuelType[] = ["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"];

const DEMO = [
  { label: "Admin", who: "Devon Wright", icon: "settings", email: "admin@fueldepot.com", password: "admin123" },
  { label: "Driver", who: "Reid Thompson", icon: "truck", email: "reid@fueldepot.com", password: "password123" },
  { label: "Customer", who: "John Smith", icon: "user", email: "john@agic.com", password: "password123" },
] as const;

/** Demo role tiles only in dev, or when EXPO_PUBLIC_DEMO_ROLES=1 */
const SHOW_DEMO_ROLES =
  (typeof __DEV__ !== "undefined" && __DEV__) ||
  process.env.EXPO_PUBLIC_DEMO_ROLES === "1";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const { fuelPrices } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const topPad = insets.top + 28;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom + 20;

  const routeForRole = (role?: string) => {
    if (role === "admin") router.replace("/(admin)");
    else if (role === "delivery") router.replace("/(delivery)");
    else router.replace("/(tabs)");
  };

  const signIn = async (nextEmail: string, nextPassword: string) => {
    if (!nextEmail.trim() || !nextPassword) {
      setError("Please enter your email and password");
      return;
    }
    setError("");
    setLoading(true);
    const result = await login(nextEmail.trim(), nextPassword);
    setLoading(false);
    if (result.success) {
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      routeForRole(result.role);
    } else {
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      setError(result.error || "Login failed");
    }
  };

  const handleLogin = () => signIn(email, password);

  const enterAs = (e: string, p: string) => {
    setEmail(e);
    setPassword(p);
    signIn(e, p);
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
        <View style={[styles.logoSection, { paddingTop: topPad }]}>
          <BrandLogo width={200} variant="wordmark" />
          <Text style={styles.brandTagline}>{COMPANY_TAGLINE}</Text>
        </View>

        <View style={styles.content}>
        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sign in</Text>
          <Text style={styles.cardSubtitle}>
            Enter your email and password to continue
          </Text>

          {error ? (
            <View style={styles.errorBanner}>
              <Feather name="alert-circle" size={18} color={Colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* Email */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Email address</Text>
            <View style={styles.inputWrap}>
              <Feather name="mail" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={(t) => { setEmail(t); setError(""); }}
                placeholder="you@example.com"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                autoCorrect={false}
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Password</Text>
            <View style={styles.inputWrap}>
              <Feather name="lock" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={(t) => { setPassword(t); setError(""); }}
                placeholder="Enter password"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry={!showPassword}
              />
              <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={10} accessibilityRole="button" accessibilityLabel={showPassword ? "Hide password" : "Show password"}>
                <Feather
                  name={showPassword ? "eye-off" : "eye"}
                  size={18}
                  color={Colors.textMuted}
                />
              </Pressable>
            </View>
          </View>

          {/* Sign in button */}
          <Pressable
            style={({ pressed }) => [
              styles.loginBtn,
              pressed && { opacity: 0.85 },
              loading && { opacity: 0.7 },
            ]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color={Colors.white} /> : <Text style={styles.loginBtnText}>Sign in</Text>}
          </Pressable>

          <Pressable
            style={styles.registerRow}
            onPress={() => router.push("/register")}
            accessibilityRole="link"
          >
            <Text style={styles.registerText}>
              New customer? <Text style={styles.registerLink}>Open an account</Text>
            </Text>
          </Pressable>
        </View>

        <Section
          title="Today's prices, JMD per litre"
          footnote="Prices before delivery fee and 15% GCT. Delivery Monday to Friday."
          style={{ marginBottom: 8 }}
        >
          {FUELS.map((f, i) => (
            <ListRow key={f} first={i === 0} dense>
              <FuelChip fuel={f} size={28} />
              <Text style={[list.rowTitle, { flex: 1 }]}>{f === "Diesel" ? "Diesel (ADO)" : f}</Text>
              <Text style={list.amount}>{fuelPrices[f] > 0 ? money(fuelPrices[f]) : "Call us"}</Text>
            </ListRow>
          ))}
        </Section>

        {SHOW_DEMO_ROLES ? (
          <Section
            title="Demo walkthrough"
            footnote="Demo only. Orders stay in this browser. Place one as a customer, then open Admin or Driver to work it."
            style={{ marginBottom: 20 }}
          >
            {DEMO.map((d, i) => (
              <ListRow key={d.label} first={i === 0} onPress={() => enterAs(d.email, d.password)} label={`Try the app as ${d.label}`}>
                <Feather name={d.icon} size={20} color={Colors.textMuted} style={list.rowIcon} />
                <View style={list.rowBody}>
                  <Text style={list.rowTitle}>{d.label}</Text>
                  <Text style={list.rowSub}>{d.who}</Text>
                </View>
                <Feather name="chevron-right" size={18} color={Colors.textMuted} />
              </ListRow>
            ))}
          </Section>
        ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16 },
  logoSection: { alignItems: "center", gap: 8, paddingBottom: 24, paddingHorizontal: 20 },
  brandTagline: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    padding: 20,
  },
  cardTitle: { fontSize: 22, fontFamily: Fonts.semibold, color: Colors.text, marginBottom: 4 },
  cardSubtitle: { fontSize: 15, lineHeight: 21, color: Colors.textMuted, fontFamily: Fonts.regular, marginBottom: 18 },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.errorTint,
    borderRadius: Radius.sm,
    padding: 12,
    marginBottom: 16,
  },
  errorText: { fontSize: 15, color: Colors.error, fontFamily: Fonts.medium, flex: 1 },
  fieldGroup: { marginBottom: 14 },
  fieldLabel: { fontSize: 15, fontFamily: Fonts.medium, color: Colors.text, marginBottom: 6 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  input: { flex: 1, minWidth: 0, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16, paddingVertical: 12 },
  loginBtn: {
    alignSelf: "stretch",
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  loginBtnText: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.white },
  registerRow: { alignItems: "center", justifyContent: "center", minHeight: 44, marginTop: 10 },
  registerText: { fontSize: 15, color: Colors.textMuted, fontFamily: Fonts.regular, textAlign: "center" },
  registerLink: { color: Colors.primary, fontFamily: Fonts.semibold },
});
