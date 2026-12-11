import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Colors from "@/constants/colors";

/**
 * Option 3A, part 1: a slow band of light that crosses the gold "on the way" card
 * every few seconds. Put it first inside a card that has overflow: "hidden".
 */
export function Shine() {
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const x = useSharedValue(-160);

  useEffect(() => {
    if (reduce) return;
    x.value = withRepeat(
      withSequence(
        withTiming(width + 40, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
        withDelay(2400, withTiming(-160, { duration: 0 })),
      ),
      -1,
    );
  }, [reduce, width, x]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { skewX: "-20deg" }] }));
  if (reduce) return null;
  return (
    <Animated.View style={[{ pointerEvents: "none" }, styles.band, style]}>
      <LinearGradient
        colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.45)", "rgba(255,255,255,0)"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

/** Option 3A, part 2: the "on the way" dot sends out a ripple, so the card reads as live. */
export function PulseDot({ color = Colors.ink, size = 8 }: { color?: string; size?: number }) {
  const reduce = useReducedMotion();
  const ring = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    ring.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1);
  }, [reduce, ring]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.7 * (1 - ring.value),
    transform: [{ scale: 1 + ring.value * 2.2 }],
  }));

  return (
    <View style={{ width: size, height: size }}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: size, backgroundColor: color }]} />
      {reduce ? null : (
        <Animated.View
          style={[StyleSheet.absoluteFill, { borderRadius: size, borderWidth: 2, borderColor: color }, ringStyle]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: "absolute", top: -40, bottom: -40, left: 0, width: 90 },
});
