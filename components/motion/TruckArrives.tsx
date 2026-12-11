import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  type SharedValue,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Colors from "@/constants/colors";

function Wheel({ spin }: { spin: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  return (
    <Animated.View style={[styles.wheel, style]}>
      <View style={styles.hub} />
      <View style={styles.spoke} />
    </Animated.View>
  );
}

/**
 * Option 9B: a small fuel truck drives in and parks, once, when an empty list appears.
 * Built from plain views so it looks the same on Android, iPhone and the web.
 */
export function TruckArrives() {
  const reduce = useReducedMotion();
  const x = useSharedValue(reduce ? 0 : -170);
  const bounce = useSharedValue(0);
  const spin = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    x.value = withTiming(0, { duration: 750, easing: Easing.out(Easing.cubic) });
    spin.value = withTiming(720, { duration: 750, easing: Easing.out(Easing.cubic) });
    bounce.value = withDelay(700, withSequence(withTiming(-3, { duration: 110 }), withTiming(0, { duration: 150 })));
  }, [bounce, reduce, spin, x]);

  const truckStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bounce.value }] }));

  return (
    <View style={styles.stage} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={styles.road} />
      <Animated.View style={[styles.truck, truckStyle]}>
        <Animated.View style={[styles.body, bodyStyle]}>
          <View style={styles.tank}>
            <View style={styles.stripe} />
          </View>
          <View style={styles.cab}>
            <View style={styles.window} />
          </View>
        </Animated.View>
        <View style={styles.wheels}>
          <Wheel spin={spin} />
          <Wheel spin={spin} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: 240, height: 92, overflow: "hidden", alignItems: "center", justifyContent: "flex-end" },
  road: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 4,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  truck: { width: 132, height: 80, marginBottom: 7 },
  body: { flexDirection: "row", alignItems: "flex-end", height: 60 },
  tank: {
    width: 84,
    height: 50,
    borderRadius: 8,
    backgroundColor: Colors.gold,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  stripe: { height: 8, width: 40, borderRadius: 4, backgroundColor: Colors.ink },
  cab: {
    width: 44,
    height: 38,
    marginLeft: 4,
    borderTopRightRadius: 14,
    borderTopLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: Colors.ink,
    padding: 6,
    alignItems: "flex-end",
  },
  window: { width: 20, height: 12, borderRadius: 3, backgroundColor: "#B9D7E2" },
  wheels: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  wheel: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  hub: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.white },
  spoke: { position: "absolute", top: 3, width: 2.5, height: 6, borderRadius: 1, backgroundColor: Colors.white },
});
