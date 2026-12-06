import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { BrandBullLogo } from "@/components/brand/BrandBullLogo";
import { useTheme } from "@/lib/theme-context";

const LOGO_W = 118;
const LOGO_H = Math.round(LOGO_W * (412 / 704));
/** Outer green edge stays put; larger disc thins the ring from the inside. */
const RING_INNER = 204;
const DISC = 172;
const DASH_PAD = 14;
const RING = RING_INNER + DASH_PAD * 2;
const GLOW = RING + 40;

export function SplashHero() {
  const { colors, isDark } = useTheme();
  const glowPulse = useSharedValue(0);
  const spin = useSharedValue(0);

  useEffect(() => {
    glowPulse.value = withRepeat(
      withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    spin.value = withRepeat(
      withTiming(360, { duration: 18000, easing: Easing.linear }),
      -1,
      false
    );
  }, [glowPulse, spin]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(glowPulse.value, [0, 1], [0.32, 0.55]),
    transform: [{ scale: interpolate(glowPulse.value, [0, 1], [0.98, 1.03]) }],
  }));

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.glow, glowStyle]} pointerEvents="none">
        <LinearGradient
          colors={[colors.glow, "transparent"]}
          style={StyleSheet.absoluteFill}
          start={{ x: 0.5, y: 0.3 }}
          end={{ x: 0.5, y: 1 }}
        />
      </Animated.View>

      {/* Nested rings stay concentric — no absolute sibling layers */}
      <View style={styles.stack}>
        <Animated.View
          style={[
            styles.ringDash,
            ringStyle,
            { borderColor: isDark ? "rgba(52,211,153,0.28)" : "rgba(16,185,129,0.32)" },
          ]}
          pointerEvents="none"
        />
        <View style={styles.ringInner}>
          <LinearGradient
            colors={
              isDark
                ? ["rgba(52,211,153,0.7)", "rgba(52,211,153,0.28)"]
                : ["rgba(16,185,129,0.55)", "rgba(16,185,129,0.18)"]
            }
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
          <View
            style={[
              styles.logoDisc,
              {
                backgroundColor: "#0f1419",
                borderColor: isDark ? colors.border : "rgba(15,20,25,0.12)",
              },
            ]}
          >
            <BrandBullLogo style={styles.logo} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: GLOW,
    height: GLOW,
    alignItems: "center",
    justifyContent: "center",
  },
  glow: {
    position: "absolute",
    width: GLOW,
    height: GLOW,
    borderRadius: GLOW / 2,
    overflow: "hidden",
  },
  stack: {
    width: RING,
    height: RING,
    alignItems: "center",
    justifyContent: "center",
  },
  ringDash: {
    position: "absolute",
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 1.5,
    borderStyle: "dashed",
  },
  ringInner: {
    width: RING_INNER,
    height: RING_INNER,
    borderRadius: RING_INNER / 2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoDisc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logo: {
    width: LOGO_W,
    height: LOGO_H,
  },
});
