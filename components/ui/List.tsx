import React from "react";
import { Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors, { Radius } from "@/constants/colors";
import { Fonts } from "@/constants/type";

/**
 * Plain grouped lists, the way phone settings screens look:
 * a grey section title, then white rows split by hairlines.
 */

/** White bar at the top of a tab screen: a title on the left, an optional action on the right */
export function TopBar({ title, right }: { title: string; right?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[list.bar, { paddingTop: insets.top + 10 }]}>
      <Text style={list.barTitle} accessibilityRole="header">
        {title}
      </Text>
      {right}
    </View>
  );
}

/** A titled group of rows. Give the first row `first` so it has no line above it. */
export function Section({
  title,
  footnote,
  children,
  style,
}: {
  title?: string;
  footnote?: string;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View style={style}>
      {title ? <Text style={list.sectionTitle}>{title}</Text> : null}
      <View style={list.group}>{children}</View>
      {footnote ? <Text style={list.footnote}>{footnote}</Text> : null}
    </View>
  );
}

export function ListRow({
  children,
  onPress,
  first,
  label,
  dense,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  first?: boolean;
  label?: string;
  /** Shorter row for plain label/value lines */
  dense?: boolean;
}) {
  const body = <View style={[list.row, dense && list.rowDense, !first && list.rowLine]}>{children}</View>;
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => pressed && { backgroundColor: Colors.surface }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {body}
    </Pressable>
  );
}

/** A label on the left and its value on the right; long text drops below its label */
export function InfoRow({ label, value, first, bold }: { label: string; value: string; first?: boolean; bold?: boolean }) {
  if (value.length > 34) {
    return (
      <ListRow first={first} dense>
        <View style={list.rowBody}>
          <Text style={list.infoLabel}>{label}</Text>
          <Text style={[list.rowTitle, { marginTop: 2 }]}>{value}</Text>
        </View>
      </ListRow>
    );
  }
  return (
    <ListRow first={first} dense>
      <Text style={list.infoLabel}>{label}</Text>
      <Text style={[list.infoValue, bold && { fontFamily: Fonts.bold }]}>{value}</Text>
    </ListRow>
  );
}

/** A plain two-to-four way switch, like the phone's own */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={list.segment} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[list.segmentBtn, on && list.segmentOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[list.segmentText, on && { fontFamily: Fonts.semibold }]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const list = StyleSheet.create({
  segment: { flexDirection: "row", backgroundColor: Colors.divider, borderRadius: Radius.sm, padding: 3 },
  segmentBtn: { flex: 1, height: 36, borderRadius: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  segmentOn: {
    backgroundColor: Colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  segmentText: { fontSize: 14, fontFamily: Fonts.medium, color: Colors.text },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 10,
    minHeight: 52,
    backgroundColor: Colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  barTitle: { fontSize: 20, fontFamily: Fonts.semibold, color: Colors.text },
  sectionTitle: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.textMuted, marginTop: 28, marginBottom: 8, marginLeft: 4 },
  group: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10 },
  /** Row of a long FlatList drawn as one group: add itemFirst / itemLast at the ends */
  item: {
    backgroundColor: Colors.card,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  itemFirst: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: Radius.md, borderTopRightRadius: Radius.md },
  itemLast: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomLeftRadius: Radius.md, borderBottomRightRadius: Radius.md },
  rowDense: { minHeight: 46, paddingVertical: 8 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  rowIcon: { width: 36, textAlign: "center" },
  rowBody: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  rowSub: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.textMuted, marginTop: 2 },
  amount: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text, fontVariant: ["tabular-nums"] },
  infoLabel: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.textMuted },
  infoValue: {
    flex: 1,
    fontSize: 15,
    fontFamily: Fonts.medium,
    color: Colors.text,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  footnote: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.textMuted, marginTop: 8, marginLeft: 4, lineHeight: 18 },
  pillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: Colors.primaryTint,
  },
  pillText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.primary },
  wideBtn: {
    height: 52,
    borderRadius: Radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  wideBtnText: { fontSize: 17, fontFamily: Fonts.semibold },
});
