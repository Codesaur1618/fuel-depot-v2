import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { TruckArrives } from "@/components/motion/TruckArrives";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

type Props = {
  icon?: React.ComponentProps<typeof Feather>["name"];
  title: string;
  subtitle?: string;
  accent?: string;
  /** Show the small truck that drives in and parks, instead of the icon */
  truck?: boolean;
};

export function EmptyState({ icon = "inbox", title, subtitle, accent = Colors.textMuted, truck }: Props) {
  return (
    <View style={styles.wrap}>
      {truck ? <TruckArrives /> : <Feather name={icon} size={36} color={accent} />}
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center", paddingVertical: 48, paddingHorizontal: 24, gap: 10 },
  title: { fontSize: 17, fontFamily: Fonts.semibold, color: Colors.text, textAlign: "center" },
  subtitle: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.textMuted, textAlign: "center", lineHeight: 21 },
});
