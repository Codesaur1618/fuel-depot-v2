import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

type Props = {
  /** What happens, e.g. "Hold to confirm delivered" */
  label: string;
  /** Runs once the button has been held for the full time */
  onComplete: () => void;
  /** Fill colour while holding */
  color?: string;
  holdMs?: number;
  disabled?: boolean;
};

/**
 * Option 10A: a wide button that fills while it is held, so a bump or a pocket tap
 * cannot mark a delivery done. Letting go early resets it. Screen readers get a
 * normal "activate" action instead of having to hold.
 */
export function HoldButton({ label, onComplete, color = Colors.ink, holdMs = 1200, disabled }: Props) {
  const progress = useSharedValue(0);
  const [width, setWidth] = useState(0);
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const finish = () => {
    timer.current = null;
    setHolding(false);
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onComplete();
  };

  const start = () => {
    if (disabled) return;
    setHolding(true);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    progress.value = withTiming(1, { duration: holdMs, easing: Easing.linear });
    timer.current = setTimeout(finish, holdMs);
  };

  const cancel = () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
    progress.value = withTiming(0, { duration: 200 });
  };

  const fillStyle = useAnimatedStyle(() => ({ width: progress.value * width }));

  return (
    <Pressable
      onPressIn={start}
      onPressOut={cancel}
      disabled={disabled}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Press and hold until the bar is full"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityActions={[{ name: "activate" }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "activate" && !disabled) onComplete();
      }}
      style={[styles.button, { borderColor: color }, disabled && styles.disabled]}
    >
      <Text style={[styles.label, { color }]}>{holding ? "Keep holding" : label}</Text>
      <Animated.View style={[styles.fill, { backgroundColor: color }, fillStyle]}>
        <View style={[styles.fillInner, { width }]}>
          <Feather name="check-circle" size={20} color={Colors.white} />
          <Text style={[styles.label, { color: Colors.white }]}>{holding ? "Keep holding" : label}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 64,
    borderRadius: 16,
    borderWidth: 2,
    backgroundColor: Colors.card,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.45 },
  label: { fontFamily: Fonts.bold, fontSize: 17 },
  fill: { position: "absolute", left: 0, top: 0, bottom: 0, overflow: "hidden" },
  fillInner: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
});
