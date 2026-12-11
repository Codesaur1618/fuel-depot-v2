import { Feather } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

const DASH = 10;
const GAP = 8;
const DASHES = Array.from({ length: 40 });

function Ring({ delay }: { delay: number }) {
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!reduce)
      t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2000, easing: Easing.out(Easing.quad) }), -1));
  }, [delay, reduce, t]);
  const style = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - t.value), transform: [{ scale: 1 + t.value * 1.6 }] }));
  if (reduce) return null;
  return <Animated.View style={[styles.ring, style]} />;
}

/**
 * Option 4B: shows that the truck is on the road without claiming an exact position.
 * The truck sits as a beacon, and the route ahead flows toward the customer's pin.
 * The app does not track the driver's GPS yet, so nothing here pretends to.
 */
export function RouteBeacon({ to }: { to: string }) {
  const reduce = useReducedMotion();
  const flow = useSharedValue(0);

  useEffect(() => {
    if (!reduce) flow.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.linear }), -1);
  }, [flow, reduce]);

  const flowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -(DASH + GAP) + flow.value * (DASH + GAP) }],
  }));

  return (
    <View style={styles.card} accessible accessibilityLabel={`The truck is on the road from The Fuel Depot to ${to}`}>
      <Text style={styles.title}>On the road</Text>
      <View style={styles.track}>
        <View style={styles.startDot} />
        <View style={styles.done} />
        <View style={styles.beacon}>
          <Ring delay={0} />
          <Ring delay={1000} />
          <View style={styles.truck}>
            <Feather name="truck" size={18} color={Colors.ink} />
          </View>
        </View>
        <View style={styles.ahead}>
          <Animated.View style={[styles.dashRow, flowStyle]}>
            {DASHES.map((_, i) => (
              <View key={i} style={styles.dash} />
            ))}
          </Animated.View>
        </View>
        <Feather name="map-pin" size={26} color={Colors.primary} />
      </View>
      <View style={styles.labels}>
        <Text style={styles.label}>The Fuel Depot</Text>
        <Text style={[styles.label, styles.labelEnd]} numberOfLines={1}>
          {to}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 12,
  },
  title: { fontFamily: Fonts.semibold, fontSize: 16, color: Colors.text },
  track: { flexDirection: "row", alignItems: "center", height: 44 },
  startDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: Colors.ink },
  done: { flex: 2, height: 4, backgroundColor: Colors.ink },
  beacon: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  ring: {
    position: "absolute",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(253,185,19,0.55)",
  },
  truck: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.gold,
    borderWidth: 3,
    borderColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  ahead: { flex: 3, height: 4, overflow: "hidden", marginRight: 4 },
  dashRow: { flexDirection: "row", gap: GAP },
  dash: { width: DASH, height: 4, borderRadius: 2, backgroundColor: Colors.ink },
  labels: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  label: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted },
  labelEnd: { textAlign: "right", flexShrink: 1 },
});
