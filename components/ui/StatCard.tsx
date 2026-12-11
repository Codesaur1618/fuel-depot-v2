import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

type Props = {
  label: string;
  value: string;
  icon?: React.ComponentProps<typeof Feather>["name"];
  color?: string;
  sub?: string;
};

export function StatCard({ label, value, icon = "activity", color = Colors.primary, sub }: Props) {
  return (
    <View style={styles.card}>
      <View style={[styles.iconWrap, { backgroundColor: color + "1F" }]}>
        <Feather name={icon} size={18} color={color} />
      </View>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
      {sub ? <Text style={[styles.sub, { color }]}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 90,
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  value: { fontSize: 24, fontFamily: Fonts.bold, color: Colors.text },
  label: { fontSize: 14, color: Colors.textMuted, fontFamily: Fonts.medium },
  sub: { fontSize: 13, fontFamily: Fonts.semibold },
});
