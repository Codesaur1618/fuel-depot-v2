import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

type Props = {
  /** Step names, in order */
  labels: string[];
  /** Index of the step happening now */
  current: number;
  /** Optional second line under each label, e.g. a time */
  notes?: (string | undefined)[];
  /** On the gold live card the current cell is ink, not gold */
  onGold?: boolean;
  /** Nothing is moving: draw the current step in ink instead of gold, and do not pulse */
  quiet?: boolean;
  /** Small cells with no labels, for the order steps */
  compact?: boolean;
};

function Cell({
  index,
  filled,
  color,
  todo,
  pulse,
  outlined,
  compact,
}: {
  index: number;
  filled: boolean;
  color: string;
  todo: string;
  pulse: boolean;
  outlined: boolean;
  compact?: boolean;
}) {
  const reduce = useReducedMotion();
  const fill = useSharedValue(reduce && filled ? 1 : 0);
  const glow = useSharedValue(1);

  // Option 2A: a cell sweeps in from the left when its step is reached
  useEffect(() => {
    const to = filled ? 1 : 0;
    fill.value = reduce
      ? to
      : withDelay(filled ? index * 90 : 0, withTiming(to, { duration: 320, easing: Easing.out(Easing.cubic) }));
  }, [filled, fill, index, reduce]);

  // ...and the step happening now pulses gently while the truck is moving
  useEffect(() => {
    if (pulse && !reduce) {
      glow.value = withRepeat(withSequence(withTiming(0.45, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
    } else {
      glow.value = withTiming(1, { duration: 150 });
    }
  }, [glow, pulse, reduce]);

  const fillStyle = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scaleX: fill.value }] }));

  return (
    <View style={[styles.cell, compact && styles.cellCompact, { backgroundColor: todo }, outlined && styles.cellNow]}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: color, transformOrigin: "left" }, fillStyle]}
      />
    </View>
  );
}

/**
 * Slanted progress cells, taken from the solar panel in the logo.
 * Ink = done, gold = happening now, grey = still to come.
 */
export function ProgressCells({ labels, current, notes, onGold, quiet, compact }: Props) {
  const inkNow = onGold || quiet;
  const todo = onGold ? "rgba(18,18,18,0.18)" : Colors.border;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${current + 1} of ${labels.length}: ${labels[current] ?? ""}`}
    >
      <View style={[styles.row, compact && styles.rowCompact]}>
        {labels.map((label, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <Cell
              key={label}
              index={i}
              filled={done || now}
              color={done || (now && inkNow) ? Colors.ink : Colors.gold}
              todo={todo}
              pulse={now && !quiet && !compact}
              outlined={now && !inkNow}
              compact={compact}
            />
          );
        })}
      </View>
      {compact ? null : (
        <View style={styles.row}>
          {labels.map((label, i) => (
            <View key={label} style={styles.labelBox}>
              <Text style={[styles.label, i === current && styles.labelNow]} numberOfLines={1}>
                {label}
              </Text>
              {notes?.[i] ? <Text style={styles.note}>{notes[i]}</Text> : null}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8, paddingHorizontal: 4 },
  rowCompact: { gap: 6, width: 96 },
  cell: { flex: 1, height: 12, borderRadius: 3, overflow: "hidden", transform: [{ skewX: "-20deg" }] },
  cellCompact: { height: 8, borderRadius: 2 },
  cellNow: { borderWidth: 2, borderColor: Colors.ink },
  labelBox: { flex: 1, marginTop: 8 },
  label: { fontFamily: Fonts.medium, fontSize: 13, color: Colors.text },
  labelNow: { fontFamily: Fonts.bold },
  note: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted, marginTop: 2 },
});
