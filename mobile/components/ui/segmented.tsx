import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useTheme } from "@/lib/theme-context";

const PAD = 4;
const SPRING = { damping: 22, stiffness: 260, mass: 0.55 };

type Variant = "solid" | "underline";

export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  style,
  variant = "solid",
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  style?: StyleProp<ViewStyle>;
  variant?: Variant;
}) {
  const { colors, isDark } = useTheme();
  const [width, setWidth] = useState(0);
  const count = items.length;
  const underline = variant === "underline";
  const inset = underline ? 0 : PAD;
  const slot = count > 0 && width > 0 ? (width - inset * 2) / count : 0;
  const selected = Math.max(0, items.findIndex((item) => item.id === value));
  const index = useSharedValue(selected);

  useEffect(() => {
    index.value = withSpring(selected, SPRING);
  }, [index, selected]);

  const indicator = useAnimatedStyle(() => ({
    transform: [{ translateX: index.value * slot }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[
        underline
          ? [styles.underlineTrack, { borderBottomColor: colors.border }]
          : [
              styles.solidTrack,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ],
        style,
      ]}
    >
      {slot > 0 ? (
        underline ? (
          <Animated.View pointerEvents="none" style={[styles.barSlot, indicator, { width: slot }]}>
            <View style={[styles.bar, { backgroundColor: colors.primary }]} />
          </Animated.View>
        ) : (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.chip,
              indicator,
              {
                width: slot,
                backgroundColor: isDark ? colors.surface : colors.surface,
                borderColor: colors.primary,
                shadowOpacity: isDark ? 0.28 : 0.1,
              },
            ]}
          />
        )
      ) : null}
      {items.map((item) => {
        const active = item.id === value;
        const color = underline
          ? active
            ? colors.foreground
            : colors.muted
          : active
            ? colors.primary
            : colors.muted;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(item.id)}
            style={underline ? styles.underlineItem : styles.solidItem}
          >
            <Text style={[styles.label, { color, fontWeight: active ? "700" : "500" }]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  solidTrack: {
    alignSelf: "stretch",
    flexDirection: "row",
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    padding: PAD,
  },
  chip: {
    position: "absolute",
    left: PAD,
    top: PAD,
    bottom: PAD,
    borderRadius: 999,
    borderWidth: 1.5,
    shadowColor: "#0c1218",
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  solidItem: {
    flex: 1,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  underlineTrack: {
    alignSelf: "stretch",
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  barSlot: {
    position: "absolute",
    left: 0,
    bottom: -StyleSheet.hairlineWidth,
    alignItems: "center",
  },
  bar: {
    width: "56%",
    height: 2.5,
    borderRadius: 2,
  },
  underlineItem: {
    flex: 1,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 13,
    letterSpacing: 0.15,
  },
});
