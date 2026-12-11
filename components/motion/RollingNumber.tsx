import React, { useEffect } from "react";
import { StyleSheet, Text, TextStyle, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

type Props = {
  /** The formatted number to show, e.g. "2,500" or "522,975.00" */
  value: string;
  /** Font settings for the digits (family, size, colour) */
  textStyle: TextStyle;
  /** Height of one digit row; use the font's line height */
  lineHeight: number;
};

function Digit({ digit, textStyle, lineHeight }: { digit: number; textStyle: TextStyle; lineHeight: number }) {
  const reduce = useReducedMotion();
  const y = useSharedValue(-digit * lineHeight);

  useEffect(() => {
    const to = -digit * lineHeight;
    y.value = reduce ? to : withTiming(to, { duration: 280, easing: Easing.out(Easing.cubic) });
  }, [digit, lineHeight, reduce, y]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <View style={[styles.column, { height: lineHeight }]}>
      <Animated.View style={style}>
        {DIGITS.map((d) => (
          <Text key={d} style={[textStyle, styles.tabular, { height: lineHeight, lineHeight }]}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/**
 * Option 5A: each digit rolls to its new value like a fuel pump counter.
 * Digits are keyed from the right, so the ones stay the ones when the number grows.
 */
export function RollingNumber({ value, textStyle, lineHeight }: Props) {
  const chars = value.split("");
  return (
    <View style={styles.row} accessible accessibilityRole="text" accessibilityLabel={value}>
      {chars.map((ch, i) => {
        const key = `p${chars.length - i}`;
        return /\d/.test(ch) ? (
          <Digit key={key} digit={Number(ch)} textStyle={textStyle} lineHeight={lineHeight} />
        ) : (
          <Text key={key} style={[textStyle, { height: lineHeight, lineHeight }]}>
            {ch}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start" },
  // Extra room either side so the italic slant is not clipped by the rolling window
  column: { overflow: "hidden", paddingHorizontal: 3, marginHorizontal: -3 },
  tabular: { fontVariant: ["tabular-nums"] },
});
