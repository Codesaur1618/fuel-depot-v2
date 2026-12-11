import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";

const WIDTHS: [number, number, number][] = [
  [55, 82, 36],
  [48, 76, 30],
  [60, 70, 40],
  [44, 80, 34],
];

/**
 * Option 8B: grey placeholder cards with a slanted shine sweeping across,
 * shown while orders or bills are still loading. It shows the shape of what is coming.
 */
export function SkeletonList({ count = 3 }: { count?: number }) {
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const x = useSharedValue(-180);

  useEffect(() => {
    if (!reduce) x.value = withRepeat(withTiming(width + 60, { duration: 1400, easing: Easing.linear }), -1);
  }, [reduce, width, x]);

  const shineStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { skewX: "-20deg" }] }));

  return (
    <View style={styles.list} accessible accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: count }).map((_, i) => {
        const [a, b, c] = WIDTHS[i % WIDTHS.length];
        return (
          <View key={i} style={styles.card}>
            <View style={[styles.bar, styles.barBig, { width: `${a}%` }]} />
            <View style={[styles.bar, { width: `${b}%` }]} />
            <View style={[styles.bar, { width: `${c}%` }]} />
          </View>
        );
      })}
      {reduce ? null : (
        <Animated.View style={[{ pointerEvents: "none" }, styles.shine, shineStyle]}>
          <LinearGradient
            colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.75)", "rgba(255,255,255,0)"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

/** A whole loading screen: safe-area padding plus placeholder cards */
export function SkeletonScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24 }]}>
      <View style={[styles.bar, styles.title]} />
      <SkeletonList count={4} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: 16, gap: 20 },
  title: { width: "45%", height: 24, borderRadius: 8, marginLeft: 4 },
  list: { gap: 10, overflow: "hidden" },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 10,
  },
  bar: { height: 10, borderRadius: 6, backgroundColor: "#E6E9E0" },
  barBig: { height: 14 },
  shine: { position: "absolute", top: -20, bottom: -20, left: 0, width: 110 },
});
