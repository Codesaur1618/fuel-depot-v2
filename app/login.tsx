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
import { PumpBoard } from "@/components/ui/PumpBoard";
import Colors, { DayWash, FuelColors, Radius, Shadow, dayPart } from "@/constants/colors";
import { useApp } from "@/context/AppContext";
import { COMPANY_TAGLINE } from "@/constants/jamaica";
import { Fonts } from "@/constants/type";
import { useAuth } from "@/context/AuthContext";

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
    else if (role === "operator") router.replace("/(operator)");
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
        {/* Logo on the time-of-day wash */}
        <LinearGradient colors={DayWash[dayPart()]} style={[styles.logoSection, { paddingTop: topPad }]}>
          <BrandLogo width={220} variant="wordmark" />
          <Text style={styles.brandTagline}>{COMPANY_TAGLINE}</Text>
          <View style={styles.stripe} accessible={false}>
            {(["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"] as const).map((f) => FuelColors[f].solid).map((c) => (
              <View key={c} style={[styles.stripeBit, { backgroundColor: c }]} />
            ))}
          </View>
        </LinearGradient>

        <View style={styles.content}>
        {/* Card */}
        <View style={[styles.card, Shadow.lifted]}>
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
            {loading ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <>
                <Text style={styles.loginBtnText}>Sign in</Text>
                <Feather name="arrow-right" size={20} color={Colors.white} />
              </>
            )}
          </Pressable>

          <Pressable
            style={styles.registerRow}
            onPress={() => router.push("/register")}
          >
            <Feather name="user-plus" size={18} color={Colors.primary} />
            <Text style={styles.registerText}>
              New customer?{" "}
              <Text style={styles.registerLink}>Create an account</Text>
            </Text>
          </Pressable>
        </View>

        <View style={styles.pricesSection}>
          <PumpBoard prices={fuelPrices} />
          <Text style={styles.pricesNote}>Prices before delivery fee and 15% GCT. Delivery Monday to Friday.</Text>
        </View>

        {SHOW_DEMO_ROLES ? (
          <View style={styles.demoSection}>
            <Text style={styles.demoTitle}>Demo walkthrough</Text>
            <View style={styles.demoGrid}>
              <Pressable style={({ pressed }) => [styles.demoBtn, pressed && styles.demoBtnPressed]} onPress={() => enterAs("admin@fueldepot.com", "admin123")}>
                <View style={[styles.demoBtnIcon, { backgroundColor: Colors.admin + "1F" }]}>
                  <Feather name="settings" size={20} color={Colors.admin} />
                </View>
                <View style={styles.demoBtnBody}>
                  <Text style={styles.demoBtnLabel}>Admin</Text>
                  <Text style={styles.demoBtnSub}>Devon Wright</Text>
                </View>
              </Pressable>
              <Pressable style={({ pressed }) => [styles.demoBtn, pressed && styles.demoBtnPressed]} onPress={() => enterAs("ops@fueldepot.com", "password123")}>
                <View style={[styles.demoBtnIcon, { backgroundColor: Colors.operator + "1F" }]}>
                  <Feather name="briefcase" size={20} color={Colors.operator} />
                </View>
                <View style={styles.demoBtnBody}>
                  <Text style={styles.demoBtnLabel}>Operator</Text>
                  <Text style={styles.demoBtnSub}>Sarah Clarke</Text>
                </View>
              </Pressable>
              <Pressable style={({ pressed }) => [styles.demoBtn, pressed && styles.demoBtnPressed]} onPress={() => enterAs("reid@fueldepot.com", "password123")}>
                <View style={[styles.demoBtnIcon, { backgroundColor: Colors.driver + "1F" }]}>
                  <Feather name="truck" size={20} color={Colors.driver} />
                </View>
                <View style={styles.demoBtnBody}>
                  <Text style={styles.demoBtnLabel}>Driver</Text>
                  <Text style={styles.demoBtnSub}>Reid Thompson</Text>
                </View>
              </Pressable>
              <Pressable style={({ pressed }) => [styles.demoBtn, pressed && styles.demoBtnPressed]} onPress={() => enterAs("john@agic.com", "password123")}>
                <View style={[styles.demoBtnIcon, { backgroundColor: Colors.customer + "1F" }]}>
                  <Feather name="user" size={20} color={Colors.customer} />
                </View>
                <View style={styles.demoBtnBody}>
                  <Text style={styles.demoBtnLabel}>Customer</Text>
                  <Text style={styles.demoBtnSub}>John Smith</Text>
                </View>
              </Pressable>
            </View>
            <Text style={styles.demoHint}>
              Demo only. Orders stay in this browser. Place one as a customer, then open Operator, Admin or Driver to work it.
            </Text>
          </View>
        ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingHorizontal: 20,
  },
  logoSection: {
    alignItems: "center",
    gap: 10,
    paddingBottom: 44,
    paddingHorizontal: 20,
  },
  stripe: { flexDirection: "row", gap: 4, marginTop: 8 },
  stripeBit: { width: 28, height: 6, borderRadius: 3 },
  pricesSection: { marginBottom: 28, gap: 8 },
  pricesNote: { fontSize: 13, lineHeight: 18, color: Colors.textMuted, fontFamily: Fonts.regular, paddingHorizontal: 4 },
  brandTagline: {
    fontSize: 15,
    color: Colors.textMuted,
    fontFamily: Fonts.medium,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.xl,
    padding: 20,
    marginTop: -24,
    marginBottom: 24,
  },
  cardTitle: {
    fontSize: 24,
    fontFamily: Fonts.bold,
    color: Colors.text,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 15,
    lineHeight: 21,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
    marginBottom: 20,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.errorTint,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.error + "40",
  },
  errorText: {
    fontSize: 15,
    color: Colors.error,
    fontFamily: Fonts.medium,
    flex: 1,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 15,
    fontFamily: Fonts.semibold,
    color: Colors.text,
    marginBottom: 8,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    minHeight: 52,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: Colors.text,
    fontFamily: Fonts.regular,
    fontSize: 16,
    paddingVertical: 14,
  },
  loginBtn: {
    alignSelf: "stretch",
    backgroundColor: Colors.ink,
    borderRadius: Radius.md,
    minHeight: 56,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 8,
    marginBottom: 16,
  },
  loginBtnText: {
    fontSize: 18,
    fontFamily: Fonts.bold,
    color: Colors.white,
  },
  registerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.divider,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  registerText: {
    fontSize: 15,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
    flex: 1,
  },
  registerLink: {
    color: Colors.primary,
    fontFamily: Fonts.semibold,
  },
  demoSection: {
    marginBottom: 20,
  },
  demoTitle: {
    fontSize: 16,
    fontFamily: Fonts.semibold,
    color: Colors.text,
    marginBottom: 12,
  },
  demoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  demoBtn: {
    flexGrow: 1,
    flexBasis: "45%",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 64,
    ...Shadow.card,
  },
  demoBtnPressed: {
    backgroundColor: Colors.surface,
  },
  demoBtnIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  demoBtnBody: {
    alignSelf: "stretch",
  },
  demoBtnLabel: {
    fontSize: 16,
    fontFamily: Fonts.semibold,
    color: Colors.text,
  },
  demoBtnSub: {
    fontSize: 14,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
    marginTop: 1,
  },
  demoHint: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textMuted,
    fontFamily: Fonts.regular,
  },
});
