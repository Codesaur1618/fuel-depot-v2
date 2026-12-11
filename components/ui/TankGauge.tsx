import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

type Props = {
  litres: number;
  /** Full mark, the delivery unit size */
  capacity: number;
  color: string;
  tint: string;
  /** Marks drawn up the side, e.g. [100, 200, 300, 400] */
  marks: number[];
  height?: number;
};

/**
 * One delivery unit drawn as an upright tank that fills to the chosen amount,
 * in the grade's colour. Purely a picture of the number beside it.
 */
export function TankGauge({ litres, capacity, color, tint, marks, height = 168 }: Props) {
  const reduce = useReducedMotion();
  const level = Math.max(0, Math.min(1, litres / capacity));
  const fill = useSharedValue(level);

  useEffect(() => {
    fill.value = reduce ? level : withTiming(level, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [level, reduce, fill]);

  const inner = height - 14;
  const fillStyle = useAnimatedStyle(() => ({ height: fill.value * inner }));

  return (
    <View style={styles.row} accessible accessibilityLabel={`${litres} of ${capacity} litres`}>
      <View style={styles.tankCol}>
        <View style={[styles.cap, { backgroundColor: color }]} />
        <View style={[styles.tank, { height, backgroundColor: tint, borderColor: color }]}>
          <Animated.View style={[styles.fill, { backgroundColor: color }, fillStyle]}>
            <View style={styles.sheen} />
          </Animated.View>
          {marks.map((m) => (
            <View key={m} style={[styles.tick, { bottom: 7 + (m / capacity) * inner }]} />
          ))}
        </View>
      </View>
      <View style={[styles.scale, { height }]}>
        {marks.map((m) => (
          <Text
            key={m}
            style={[
              styles.mark,
              { bottom: 7 + (m / capacity) * inner - 8 },
              m <= litres && { color: Colors.text, fontFamily: Fonts.semibold },
            ]}
          >
            {m}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  tankCol: { alignItems: "center" },
  cap: { width: 26, height: 8, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  tank: {
    width: 78,
    borderRadius: 18,
    borderWidth: 3,
    padding: 4,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  fill: { width: "100%", borderRadius: 12, overflow: "hidden" },
  sheen: {
    position: "absolute",
    left: 8,
    top: 6,
    bottom: 6,
    width: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  tick: { position: "absolute", right: 0, width: 12, height: 2, backgroundColor: "rgba(18,18,18,0.35)" },
  scale: { width: 30 },
  mark: { position: "absolute", left: 0, fontSize: 12, fontFamily: Fonts.regular, color: Colors.textMuted },
});
