import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Moon, Sun } from "lucide-react-native";
import { useTheme } from "@/lib/theme-context";

const TRACK_W = 72;
const TRACK_H = 32;
const THUMB = 26;
const PAD = 3;
const TRAVEL = TRACK_W - THUMB - PAD * 2;

export function ThemeToggle() {
  const { scheme, colors, isDark, setScheme } = useTheme();
  const slide = useSharedValue(scheme === "light" ? 1 : 0);

  useEffect(() => {
    slide.value = withTiming(scheme === "light" ? 1 : 0, { duration: 180 });
  }, [scheme, slide]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: PAD + slide.value * TRAVEL }],
  }));

  return (
    <View
      style={[styles.track, { backgroundColor: colors.background, borderColor: colors.border }]}
      accessibilityRole="tablist"
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.thumb,
          thumbStyle,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
          },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dark mode"
        accessibilityState={{ selected: isDark }}
        hitSlop={6}
        onPress={() => setScheme("dark")}
        style={styles.slot}
      >
        <Moon color={isDark ? colors.foreground : colors.muted} size={14} strokeWidth={2} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Light mode"
        accessibilityState={{ selected: !isDark }}
        hitSlop={6}
        onPress={() => setScheme("light")}
        style={styles.slot}
      >
        <Sun color={!isDark ? colors.foreground : colors.muted} size={14} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_W,
    height: TRACK_H,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: TRACK_H / 2,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  thumb: {
    position: "absolute",
    top: PAD,
    left: 0,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  slot: {
    flex: 1,
    height: TRACK_H,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
    backgroundColor: "rgba(52,211,153,0.14)",
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 2,
  },
  pressed: {
    opacity: 0.85,
  },
});
