import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Colors, { FuelColors } from "@/constants/colors";
import { Fonts } from "@/constants/type";

const LOGO = require("@/assets/images/logo-wordmark.png");
const LOGO_W = 250;
const LOGO_H = Math.round((LOGO_W * 312) / 1080);
/** Total time on screen before the app shows through, in ms */
const TOTAL_MS = 1900;

function LoadCell({ delay, reduce, color }: { delay: number; reduce: boolean; color: string }) {
  const fill = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) fill.value = withDelay(delay, withTiming(1, { duration: 220 }));
  }, [delay, fill, reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));
  return (
    <View style={styles.cell}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.cellFill, { backgroundColor: color }, style]} />
    </View>
  );
}

/**
 * Launch animation (option 1B): the real logo is revealed by a slanted wipe,
 * a shine passes over it, and three progress cells fill while the app gets ready.
 * Shown once per app start, on top of everything, then fades away.
 */
export function AnimatedSplash({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const wipe = useSharedValue(reduce ? 1 : 0);
  const glint = useSharedValue(0);
  const tagline = useSharedValue(reduce ? 1 : 0);
  const fade = useSharedValue(1);

  useEffect(() => {
    if (!reduce) {
      wipe.value = withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) });
      glint.value = withDelay(620, withTiming(1, { duration: 560, easing: Easing.inOut(Easing.quad) }));
      tagline.value = withDelay(950, withTiming(1, { duration: 300 }));
    }
    const total = reduce ? 600 : TOTAL_MS;
    fade.value = withDelay(total - 280, withTiming(0, { duration: 280 }));
    const t = setTimeout(onDone, total);
    return () => clearTimeout(t);
  }, [fade, glint, onDone, reduce, tagline, wipe]);

  const coverStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: wipe.value * LOGO_W * 1.45 }, { skewX: "-20deg" }],
  }));
  const glintStyle = useAnimatedStyle(() => ({
    opacity: glint.value > 0 && glint.value < 1 ? 1 : 0,
    transform: [{ translateX: -90 + glint.value * (LOGO_W + 120) }],
  }));
  const taglineStyle = useAnimatedStyle(() => ({
    opacity: tagline.value,
    transform: [{ translateY: (1 - tagline.value) * 8 }],
  }));
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  return (
    <Animated.View
      style={[styles.screen, fadeStyle, { pointerEvents: "none" }]}
      accessibilityLabel="The Fuel Depot is starting"
    >
      <View style={styles.logoBox}>
        <Image source={LOGO} style={styles.logo} resizeMode="contain" />
        <Animated.View style={[styles.cover, coverStyle]} />
        <Animated.View style={[styles.glint, glintStyle]}>
          <LinearGradient
            colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.85)", "rgba(255,255,255,0)"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
      <View style={styles.cells}>
        {(["Diesel", "ULSD", "Petrol 87", "Petrol 90", "Petrol 93"] as const).map((f, i) => (
          <LoadCell key={f} delay={450 + i * 130} reduce={reduce} color={FuelColors[f].solid} />
        ))}
      </View>
      <Animated.Text style={[styles.tagline, taglineStyle]}>Better power, better performance</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
    gap: 22,
  },
  logoBox: { width: LOGO_W, height: LOGO_H, overflow: "hidden" },
  logo: { width: LOGO_W, height: LOGO_H },
  cover: {
    position: "absolute",
    top: -12,
    left: -LOGO_W * 0.2,
    width: LOGO_W * 1.6,
    height: LOGO_H + 24,
    backgroundColor: Colors.white,
  },
  glint: { position: "absolute", top: 0, left: 0, width: 70, height: LOGO_H },
  cells: { flexDirection: "row", gap: 5, width: 150 },
  cell: {
    flex: 1,
    height: 8,
    borderRadius: 2,
    backgroundColor: Colors.border,
    overflow: "hidden",
    transform: [{ skewX: "-20deg" }],
  },
  cellFill: { backgroundColor: Colors.ink, transformOrigin: "left" },
  tagline: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.textMuted },
});
