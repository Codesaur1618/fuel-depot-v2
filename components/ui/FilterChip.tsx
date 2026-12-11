import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

type Props = {
  label: string;
  active: boolean;
  onPress: () => void;
  /** Fill colour when selected (defaults to ink) */
  accent?: string;
  /** Larger hit target for outdoor use */
  large?: boolean;
};

export function FilterChip({ label, active, onPress, accent = Colors.ink, large }: Props) {
  const fg = accent === Colors.gold ? Colors.ink : Colors.white;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.chip,
        large && styles.chipLarge,
        active && { backgroundColor: accent, borderColor: accent },
        pressed && { opacity: 0.85 },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
    >
      <Text style={[styles.text, large && styles.textLarge, active && { color: fg, fontFamily: Fonts.semibold }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    justifyContent: "center",
  },
  chipLarge: { minHeight: 50, paddingHorizontal: 20 },
  text: { fontSize: 15, color: Colors.text, fontFamily: Fonts.medium },
  textLarge: { fontSize: 16 },
});
