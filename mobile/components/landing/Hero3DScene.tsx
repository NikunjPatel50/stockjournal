import { useEffect } from "react";
import {
  Dimensions,
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { colors, radii } from "@/lib/theme";

const { width } = Dimensions.get("window");

const BAR_HEIGHTS = [0.45, 0.72, 0.38, 0.88, 0.55, 0.68, 0.42];

function FloatingBar({
  heightRatio,
  index,
  phase,
}: {
  heightRatio: number;
  index: number;
  phase: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const sway = Math.sin(phase.value + index * 0.7) * 8;
    const lift = interpolate(
      Math.sin(phase.value * 1.2 + index),
      [-1, 1],
      [0, 10]
    );
    return {
      transform: [
        { perspective: 800 },
        { rotateX: "58deg" },
        { rotateZ: "-12deg" },
        { translateX: sway },
        { translateY: -lift },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.bar,
        { height: 72 * heightRatio, marginLeft: index === 0 ? 0 : 8 },
        style,
      ]}
    />
  );
}

export function Hero3DScene() {
  const phase = useSharedValue(0);
  const cardTilt = useSharedValue(0);

  useEffect(() => {
    phase.value = withRepeat(
      withTiming(Math.PI * 2, { duration: 9000, easing: Easing.linear }),
      -1,
      false
    );
    cardTilt.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
        withTiming(-1, { duration: 3200, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [cardTilt, phase]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1000 },
      { rotateX: `${interpolate(cardTilt.value, [-1, 1], [8, 14])}deg` },
      { rotateY: `${interpolate(cardTilt.value, [-1, 1], [-10, 10])}deg` },
      { translateY: interpolate(cardTilt.value, [-1, 1], [4, -6]) },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(cardTilt.value, [-1, 1], [0.35, 0.65]),
    transform: [{ scale: interpolate(cardTilt.value, [-1, 1], [0.96, 1.04]) }],
  }));

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.glow, glowStyle]}>
        <LinearGradient
          colors={["rgba(52,211,153,0.35)", "rgba(52,211,153,0)"]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <Animated.View style={[styles.card, cardStyle]}>
        <LinearGradient
          colors={["#1a222b", "#121820"]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.cardHeader}>
          <Image source={require("@/assets/bull.png")} style={styles.logo} />
          <View>
            <Text style={styles.cardTitle}>SwingTradingLog</Text>
            <Text style={styles.cardSubtitle}>Live journal preview</Text>
          </View>
          <View style={styles.pnlPill}>
            <Text style={styles.pnlText}>+₹12.4k</Text>
          </View>
        </View>

        <View style={styles.chartRow}>
          {BAR_HEIGHTS.map((h, i) => (
            <FloatingBar key={i} heightRatio={h} index={i} phase={phase} />
          ))}
        </View>

        <View style={styles.statsRow}>
          <Stat label="Win rate" value="62%" positive />
          <Stat label="Avg R" value="1.8R" positive />
          <Stat label="Gap risk" value="3 open" />
        </View>
      </Animated.View>

      <View style={styles.gridFloor} pointerEvents="none">
        {Array.from({ length: 8 }).map((_, row) => (
          <View key={row} style={styles.gridLineRow}>
            {Array.from({ length: 12 }).map((__, col) => (
              <View key={col} style={styles.gridDot} />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

function Stat({
  label,
  value,
  positive,
}: {
  label: string;
  value: string;
  positive?: boolean;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text
        style={[
          styles.statValue,
          positive && { color: colors.profit },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 320,
    alignItems: "center",
    justifyContent: "center",
  },
  glow: {
    position: "absolute",
    width: width * 0.82,
    height: 220,
    borderRadius: radii.xl,
    top: 48,
  },
  card: {
    width: width * 0.82,
    minHeight: 220,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    padding: 16,
    shadowColor: "#34d399",
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    width: 34,
    height: 34,
    resizeMode: "contain",
  },
  cardTitle: {
    color: colors.foreground,
    fontSize: 14,
    fontWeight: "700",
  },
  cardSubtitle: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 1,
  },
  pnlPill: {
    marginLeft: "auto",
    backgroundColor: "rgba(52,211,153,0.14)",
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pnlText: {
    color: colors.profit,
    fontSize: 12,
    fontWeight: "700",
  },
  chartRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginTop: 22,
    height: 72,
    paddingHorizontal: 4,
  },
  bar: {
    width: 16,
    borderRadius: 6,
    backgroundColor: colors.primary,
    opacity: 0.85,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 18,
  },
  stat: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: radii.sm,
    padding: 8,
  },
  statLabel: {
    color: colors.muted,
    fontSize: 10,
  },
  statValue: {
    color: colors.foreground,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 2,
  },
  gridFloor: {
    position: "absolute",
    bottom: 0,
    width: width,
    opacity: 0.25,
    transform: [{ perspective: 500 }, { rotateX: "68deg" }, { scale: 1.2 }],
  },
  gridLineRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
    paddingHorizontal: 24,
  },
  gridDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primary,
    opacity: 0.35,
  },
});
