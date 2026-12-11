import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from "react-native";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

type Props = {
  label: string;
  onPress: () => void;
  icon?: React.ComponentProps<typeof Feather>["name"];
  /** Fill colour (solid) or edge and text colour (outline) */
  color?: string;
  /** solid: filled button. outline: white button with a coloured edge */
  variant?: "solid" | "outline";
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Outdoor / glove-friendly height */
  large?: boolean;
};

export function PrimaryButton({
  label,
  onPress,
  icon,
  color = Colors.primary,
  variant = "solid",
  disabled,
  loading,
  style,
  large,
}: Props) {
  const solid = variant === "solid";
  // Gold is the only light fill; everything else carries white text
  const fg = solid ? (color === Colors.gold ? Colors.ink : Colors.onPrimary) : color;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.btn,
        large && styles.btnLarge,
        solid ? { backgroundColor: color } : [styles.outline, { borderColor: color }],
        (disabled || loading) && styles.disabled,
        pressed && !disabled && { opacity: 0.85 },
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || loading) }}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Feather name={icon} size={large ? 20 : 18} color={fg} /> : null}
          <Text style={[styles.label, large && styles.labelLarge, { color: fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  btnLarge: { minHeight: 56, paddingVertical: 16 },
  outline: { backgroundColor: Colors.card, borderWidth: 1.5 },
  disabled: { opacity: 0.45 },
  label: { fontSize: 16, fontFamily: Fonts.semibold },
  labelLarge: { fontSize: 18, fontFamily: Fonts.bold },
});
