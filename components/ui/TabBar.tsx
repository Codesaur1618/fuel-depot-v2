import { Feather } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

type FeatherName = React.ComponentProps<typeof Feather>["name"];
type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>>[0];

const PILL_W = 56;
const PILL_H = 30;

/** True inside SlidingTabBar, which draws one moving pill instead of a pill per icon */
const SlidingPill = createContext(false);

/**
 * Tab icon with a tinted pill behind it when selected, so the current tab
 * is clear without relying on colour alone. Staff roles pass their own accent.
 */
export function TabIcon({
  name,
  focused,
  accent = Colors.primaryDark,
  tint = Colors.primaryTint,
}: {
  name: FeatherName;
  focused: boolean;
  accent?: string;
  tint?: string;
}) {
  const sliding = useContext(SlidingPill);
  return (
    <View style={[styles.pill, focused && !sliding && { backgroundColor: tint }]}>
      <Feather name={name} size={22} color={focused ? accent : Colors.textMuted} />
    </View>
  );
}

/** Shared light tab bar look for every role: spread into <Tabs screenOptions> */
export const TAB_BAR_OPTIONS = {
  headerShown: false,
  tabBarActiveTintColor: Colors.text,
  tabBarInactiveTintColor: Colors.textMuted,
  tabBarLabelStyle: { fontFamily: Fonts.semibold, fontSize: 12, marginTop: 2 },
  tabBarStyle: {
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    elevation: 0,
    ...(Platform.OS === "web" ? { height: 84, paddingTop: 8 } : { paddingTop: 6 }),
  },
} as const;

/**
 * Option 7A: the tinted pill slides from the old tab to the new one.
 * Use as <Tabs tabBar={(props) => <SlidingTabBar {...props} tint={...} />}>.
 */
export function SlidingTabBar({
  state,
  descriptors,
  navigation,
  tint = Colors.primaryTint,
}: TabBarProps & { tint?: string }) {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  const tabW = state.routes.length ? width / state.routes.length : 0;

  useEffect(() => {
    if (!width) return;
    const to = state.index * tabW + (tabW - PILL_W) / 2;
    x.value = reduce ? to : withTiming(to, { duration: 280, easing: Easing.out(Easing.cubic) });
  }, [reduce, state.index, tabW, width, x]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const tight = width > 0 && width / state.routes.length < 60;

  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, Platform.OS === "web" ? 18 : 8) }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="tablist"
    >
      {width > 0 ? <Animated.View style={[styles.slidePill, { backgroundColor: tint }, pillStyle]} /> : null}
      <SlidingPill.Provider value={true}>
        {/* six tabs on a 320-wide phone leave about 53 px each: shrink the labels so "Overview" fits */}
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : (options.title ?? route.name);

          const onPress = () => {
            const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              // The bar is shared by every role, so the route names are not known statically here
              (navigation as unknown as { navigate: (name: string, params?: object) => void }).navigate(
                route.name,
                route.params,
              );
            }
          };
          const onLongPress = () => navigation.emit({ type: "tabLongPress", target: route.key });

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              style={styles.tab}
            >
              {options.tabBarIcon?.({ focused, color: focused ? Colors.text : Colors.textMuted, size: 22 })}
              <Text style={[styles.tabLabel, focused && styles.tabLabelOn, tight && styles.tabLabelTight]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </SlidingPill.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { width: PILL_W, height: PILL_H, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  bar: {
    flexDirection: "row",
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 8,
  },
  slidePill: { position: "absolute", top: 8, left: 0, width: PILL_W, height: PILL_H, borderRadius: 999 },
  tab: { flex: 1, alignItems: "center", gap: 3, minHeight: 50 },
  tabLabel: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.textMuted },
  tabLabelOn: { fontFamily: Fonts.bold, color: Colors.text },
  tabLabelTight: { fontSize: 10.5, letterSpacing: -0.2 },
});
