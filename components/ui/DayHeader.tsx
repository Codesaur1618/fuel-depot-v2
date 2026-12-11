import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandLogo } from "@/components/BrandLogo";
import Colors, { DayWash, dayPart } from "@/constants/colors";
import { Fonts } from "@/constants/type";

const GREETING = { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening" } as const;

/**
 * The top of a home screen: a wash that follows the time of day in Jamaica,
 * the wordmark, a greeting and one line of context. Runs under the status bar.
 */
export function DayHeader({
  name,
  line,
  right,
}: {
  name?: string;
  /** One line under the greeting, e.g. the company or today's date */
  line?: string;
  right?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const part = dayPart();
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Jamaica",
  });

  return (
    <LinearGradient colors={DayWash[part]} style={[styles.wrap, { paddingTop: insets.top + 14 }]}>
      <View style={styles.top}>
        <BrandLogo variant="wordmark" width={118} />
        {right}
      </View>
      <Text style={styles.date}>{today}</Text>
      <Text style={styles.hello} accessibilityRole="header">
        {GREETING[part]}
        {name ? `, ${name}` : ""}
      </Text>
      {line ? <Text style={styles.line}>{line}</Text> : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 26 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  date: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.textMuted, textTransform: "uppercase", letterSpacing: 0.8 },
  hello: { fontSize: 30, lineHeight: 36, fontFamily: Fonts.bold, color: Colors.ink, marginTop: 4 },
  line: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.textMuted, marginTop: 2 },
});
