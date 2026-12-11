import { Feather } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

/** Time the "Order placed" moment stays up before moving on, in ms */
const SHOW_MS = 1700;

function StepCell({ delay, reduce }: { delay: number; reduce: boolean }) {
  const fill = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) fill.value = withDelay(delay, withTiming(1, { duration: 140 }));
  }, [delay, fill, reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));
  return (
    <View style={styles.cell}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.cellFill, style]} />
    </View>
  );
}

/**
 * Option 6A: the three order-step cells complete, then turn into a big green tick.
 * Covers the order form, then calls onDone so the app can open the new order.
 */
export function OrderPlaced({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const cells = useSharedValue(1);
  const circle = useSharedValue(reduce ? 1 : 0);
  const tick = useSharedValue(reduce ? 1 : 0);
  const text = useSharedValue(reduce ? 1 : 0);

  useEffect(() => {
    if (!reduce) {
      cells.value = withDelay(420, withTiming(0, { duration: 140 }));
      circle.value = withDelay(
        460,
        withSequence(
          withTiming(1.12, { duration: 220, easing: Easing.out(Easing.cubic) }),
          withTiming(1, { duration: 120 }),
        ),
      );
      tick.value = withDelay(640, withTiming(1, { duration: 200 }));
      text.value = withDelay(760, withTiming(1, { duration: 240 }));
    } else {
      cells.value = 0;
    }
    const t = setTimeout(onDone, reduce ? 900 : SHOW_MS);
    return () => clearTimeout(t);
  }, [cells, circle, onDone, reduce, text, tick]);

  const cellsStyle = useAnimatedStyle(() => ({
    opacity: cells.value,
    transform: [{ scale: 0.6 + 0.4 * cells.value }],
  }));
  const circleStyle = useAnimatedStyle(() => ({ transform: [{ scale: circle.value }] }));
  const tickStyle = useAnimatedStyle(() => ({ opacity: tick.value, transform: [{ scale: 0.5 + 0.5 * tick.value }] }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: text.value,
    transform: [{ translateY: (1 - text.value) * 10 }],
  }));

  return (
    <View style={styles.screen} accessibilityLiveRegion="assertive" accessibilityLabel="Order placed">
      <View style={styles.stage}>
        <Animated.View style={[styles.cells, cellsStyle]}>
          <StepCell delay={0} reduce={reduce} />
          <StepCell delay={130} reduce={reduce} />
          <StepCell delay={260} reduce={reduce} />
        </Animated.View>
        <Animated.View style={[styles.circle, circleStyle]}>
          <Animated.View style={tickStyle}>
            <Feather name="check" size={54} color={Colors.white} />
          </Animated.View>
        </Animated.View>
      </View>
      <Animated.View style={[styles.textBox, textStyle]}>
        <Text style={styles.title}>Order placed</Text>
        <Text style={styles.sub}>We will confirm it and assign a driver.</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 50,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
    padding: 24,
  },
  stage: { width: 130, height: 130, alignItems: "center", justifyContent: "center" },
  cells: { position: "absolute", flexDirection: "row", gap: 8, width: 132 },
  cell: {
    flex: 1,
    height: 12,
    borderRadius: 3,
    backgroundColor: Colors.border,
    overflow: "hidden",
    transform: [{ skewX: "-20deg" }],
  },
  cellFill: { backgroundColor: Colors.ink, transformOrigin: "left" },
  circle: {
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  textBox: { alignItems: "center", gap: 6 },
  title: { fontFamily: Fonts.bold, fontSize: 24, color: Colors.text },
  sub: { fontFamily: Fonts.regular, fontSize: 15, color: Colors.textMuted, textAlign: "center" },
});
