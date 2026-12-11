import { Feather } from "@expo/vector-icons";
import React, { useEffect, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path, Polygon } from "react-native-svg";
import Colors from "@/constants/colors";
import { DEPOT_LOCATION, JAMAICA_COAST, LatLng, distanceKm } from "@/constants/jamaica";
import { Fonts } from "@/constants/type";

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Map frame: 1000 wide, fixed aspect, so the card always has the same shape */
const W = 1000;
const H = 440;
/** A degree of longitude is shorter than a degree of latitude this far north */
const LNG_SCALE = Math.cos((18.1 * Math.PI) / 180);
const DASH = 18;
const GAP = 16;

type Bounds = { minLng: number; maxLng: number; minLat: number; maxLat: number };

const ISLAND: Bounds = { minLng: -78.45, maxLng: -76.1, minLat: 17.66, maxLat: 18.58 };

/** The whole island for long trips; a closer view around both points for short ones */
function frame(a: LatLng, b: LatLng): Bounds {
  if (distanceKm(a, b) > 35) return fit(ISLAND);
  const midLng = (a.lng + b.lng) / 2;
  const midLat = (a.lat + b.lat) / 2;
  const span = Math.max(0.16, Math.abs(a.lng - b.lng) * 2.2, (Math.abs(a.lat - b.lat) * 2.2 * W) / H / LNG_SCALE);
  return fit({ minLng: midLng - span / 2, maxLng: midLng + span / 2, minLat: midLat - 0.04, maxLat: midLat + 0.04 });
}

/** Grow the bounds on one axis so they match the W:H frame without stretching the island */
function fit(b: Bounds): Bounds {
  const lngSpan = (b.maxLng - b.minLng) * LNG_SCALE;
  const latSpan = b.maxLat - b.minLat;
  const want = W / H;
  if (lngSpan / latSpan > want) {
    const grow = (lngSpan / want - latSpan) / 2;
    return { ...b, minLat: b.minLat - grow, maxLat: b.maxLat + grow };
  }
  const grow = ((latSpan * want) / LNG_SCALE - (b.maxLng - b.minLng)) / 2;
  return { ...b, minLng: b.minLng - grow, maxLng: b.maxLng + grow };
}

function project(b: Bounds, lng: number, lat: number) {
  return {
    x: ((lng - b.minLng) / (b.maxLng - b.minLng)) * W,
    y: ((b.maxLat - lat) / (b.maxLat - b.minLat)) * H,
  };
}

type Props = {
  to: LatLng;
  /** Town or customer name under the destination pin */
  toLabel: string;
  /** The truck is on the road: the route flows and the pin pulses */
  moving?: boolean;
  /** Line under the map, e.g. "About 95 km · 2 hr 5 min by road" */
  caption?: string;
};

/**
 * Jamaica, the depot in Kingston and the delivery point, joined by a gentle curve.
 * The curve is not the real road and the truck is not placed on it: the app has no live
 * GPS yet, so the map shows where the fuel is going, never where the truck is.
 */
export function RouteMap({ to, toLabel, moving = false, caption }: Props) {
  const reduce = useReducedMotion();
  const flow = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!moving || reduce) return;
    flow.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1);
    pulse.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1);
  }, [moving, reduce, flow, pulse]);

  const { coast, route, depot, dest } = useMemo(() => {
    const b = frame(DEPOT_LOCATION, to);
    const coast = JAMAICA_COAST.map(([lng, lat]) => {
      const p = project(b, lng, lat);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(" ");
    const depot = project(b, DEPOT_LOCATION.lng, DEPOT_LOCATION.lat);
    const dest = project(b, to.lng, to.lat);
    // Bend the line up and away from the straight chord so it reads as a road, not a ruler
    const mx = (depot.x + dest.x) / 2;
    const my = (depot.y + dest.y) / 2;
    const dx = dest.x - depot.x;
    const dy = dest.y - depot.y;
    const bend = 0.18;
    const cx = mx + dy * bend;
    const cy = my - Math.abs(dx) * bend;
    return { coast, route: `M${depot.x},${depot.y} Q${cx},${cy} ${dest.x},${dest.y}`, depot, dest };
  }, [to]);

  const flowProps = useAnimatedProps(() => ({ strokeDashoffset: -flow.value * (DASH + GAP) }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.6 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 1.8 }],
  }));

  const pct = (v: number, of: number) => `${(v / of) * 100}%` as const;
  const close = Math.abs(dest.x - depot.x) < 320 && Math.abs(dest.y - depot.y) < 150;

  return (
    <View style={styles.wrap} accessible accessibilityLabel={`Map: from the depot in Kingston to ${toLabel}. ${caption ?? ""}`}>
      <View style={styles.map}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
          <Polygon points={coast} fill="#DDE9CF" stroke="#B9CDA5" strokeWidth={4} strokeLinejoin="round" />
          <Path d={route} stroke="rgba(18,18,18,0.14)" strokeWidth={16} fill="none" strokeLinecap="round" />
          <AnimatedPath
            d={route}
            stroke={Colors.ink}
            strokeWidth={7}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${DASH} ${GAP}`}
            animatedProps={flowProps}
          />
        </Svg>

        <View style={[styles.pinWrap, { left: pct(depot.x, W), top: pct(depot.y, H) }]}>
          <View style={styles.depotPin}>
            <Feather name="home" size={11} color={Colors.gold} />
          </View>
          <View style={[styles.labelBox, close || depot.y < H * 0.2 ? styles.labelBelow : styles.labelAbove]}>
            <Text style={styles.pinLabel} numberOfLines={1}>
              Depot
            </Text>
          </View>
        </View>

        <View style={[styles.pinWrap, { left: pct(dest.x, W), top: pct(dest.y, H) }]}>
          {moving ? <Animated.View style={[styles.ring, ringStyle]} /> : null}
          <View style={styles.destPin}>
            <Feather name="droplet" size={12} color={Colors.white} />
          </View>
          <View style={[styles.labelBox, dest.y < H * 0.2 ? styles.labelBelow : styles.labelAbove]}>
            <Text style={[styles.pinLabel, styles.destLabel]} numberOfLines={1}>
              {toLabel}
            </Text>
          </View>
        </View>
      </View>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

const PIN = 26;
const styles = StyleSheet.create({
  wrap: { gap: 8 },
  map: {
    width: "100%",
    aspectRatio: W / H,
    borderRadius: 18,
    backgroundColor: "#CFE4EE",
    overflow: "hidden",
  },
  pinWrap: {
    position: "absolute",
    width: PIN,
    height: PIN,
    marginLeft: -PIN / 2,
    marginTop: -PIN / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  depotPin: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: Colors.white,
  },
  destPin: {
    width: PIN,
    height: PIN,
    borderRadius: PIN / 2,
    backgroundColor: Colors.primary,
    borderWidth: 3,
    borderColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: PIN,
    height: PIN,
    borderRadius: PIN / 2,
    backgroundColor: Colors.primary,
  },
  labelBox: { position: "absolute", width: 150, left: (PIN - 150) / 2, alignItems: "center" },
  pinLabel: {
    textAlign: "center",
    paddingHorizontal: 6,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.8)",
    fontSize: 12,
    fontFamily: Fonts.semibold,
    color: Colors.ink,
  },
  labelAbove: { bottom: PIN + 2 },
  labelBelow: { top: PIN + 2 },
  destLabel: { fontFamily: Fonts.bold },
  caption: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.textMuted, paddingHorizontal: 2 },
});
