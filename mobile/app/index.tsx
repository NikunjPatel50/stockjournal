import { useEffect } from "react";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { SplashBackground } from "@/components/splash/SplashBackground";
import { SplashHero } from "@/components/splash/SplashHero";
import { Button } from "@/components/ui/primitives";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { spacing } from "@/lib/theme";

const CAPABILITIES = [
  { title: "Journal", detail: "Full trade record" },
  { title: "P/L", detail: "Capital and return" },
  { title: "Calendar", detail: "Day by day book" },
] as const;

export default function SplashScreen() {
  const { colors, isDark } = useTheme();
  const { session } = useAuth();
  const { height } = useWindowDimensions();
  const compact = height < 740;
  const hero = useSharedValue(0);
  const copy = useSharedValue(0);
  const rail = useSharedValue(0);
  const footer = useSharedValue(0);

  useEffect(() => {
    hero.value = withDelay(60, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
    copy.value = withDelay(180, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
    rail.value = withDelay(320, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
    footer.value = withDelay(420, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, [copy, footer, hero, rail]);

  const heroStyle = useAnimatedStyle(() => ({
    opacity: hero.value,
    transform: [{ translateY: (1 - hero.value) * 12 }, { scale: 0.98 + hero.value * 0.02 }],
  }));

  const copyStyle = useAnimatedStyle(() => ({
    opacity: copy.value,
    transform: [{ translateY: (1 - copy.value) * 10 }],
  }));

  const railStyle = useAnimatedStyle(() => ({
    opacity: rail.value,
    transform: [{ translateY: (1 - rail.value) * 8 }],
  }));

  const footerStyle = useAnimatedStyle(() => ({
    opacity: footer.value,
    transform: [{ translateY: (1 - footer.value) * 8 }],
  }));

  async function continueIn() {
    if (session) {
      router.replace("/(tabs)/dashboard");
      return;
    }
    router.replace(session ? "/(tabs)/dashboard" : "/login");
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={
          isDark
            ? ["#12161c", colors.background, "#171b21"]
            : [colors.gradientStart, colors.background, "#eef2f6"]
        }
        locations={[0, 0.42, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SplashBackground />

      <SafeAreaView style={styles.fill}>
        <View style={styles.topBar}>
          <View
            style={[
              styles.trust,
              {
                borderColor: colors.border,
                backgroundColor: isDark ? "rgba(38,43,51,0.72)" : "rgba(255,255,255,0.7)",
              },
            ]}
          >
            <View style={[styles.trustDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.trustText, { color: colors.muted }]}>Synced with the web desk</Text>
          </View>
          <ThemeToggle />
        </View>

        <View style={[styles.body, compact && styles.bodyCompact]}>
          <Animated.View style={[styles.heroBlock, heroStyle]}>
            <SplashHero />
          </Animated.View>

          <Animated.View style={[styles.copyBlock, copyStyle]}>
            <Text style={[styles.brand, { color: colors.foreground }]}>SwingTradingLog</Text>
            <View style={[styles.rule, { backgroundColor: colors.primary }]} />
            <Text style={[styles.lede, { color: colors.muted }]}>
              A private desk for stocks and options. The same book as the website, on this phone.
            </Text>
          </Animated.View>

          <Animated.View style={[styles.railWrap, railStyle]}>
            <View
              style={[
                styles.rail,
                {
                  borderColor: colors.border,
                  backgroundColor: isDark ? "rgba(38,43,51,0.78)" : "rgba(255,255,255,0.82)",
                },
              ]}
            >
              {CAPABILITIES.map((item, index) => (
                <View key={item.title} style={styles.railItem}>
                  {index > 0 ? (
                    <View style={[styles.railDivider, { backgroundColor: colors.border }]} />
                  ) : null}
                  <View style={styles.railCopy}>
                    <Text style={[styles.railTitle, { color: colors.foreground }]}>{item.title}</Text>
                    <Text style={[styles.railDetail, { color: colors.muted }]}>{item.detail}</Text>
                  </View>
                </View>
              ))}
            </View>
          </Animated.View>
        </View>

        <Animated.View style={[styles.footer, footerStyle]}>
          <Button label="Get started" onPress={() => void continueIn()} />
          <View style={styles.signInRow}>
            <Text style={[styles.signInMuted, { color: colors.muted }]}>Already have an account?</Text>
            <Pressable hitSlop={8} onPress={() => void continueIn()}>
              <Text style={[styles.signInLink, { color: colors.primary }]}>Sign in</Text>
            </Pressable>
          </View>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, width: "100%" },
  topBar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    gap: spacing.sm,
  },
  trust: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  trustDot: { width: 6, height: 6, borderRadius: 3 },
  trustText: { fontSize: 11, fontWeight: "600", letterSpacing: 0.2 },
  body: {
    flex: 1,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    justifyContent: "center",
    gap: spacing.xl,
  },
  bodyCompact: { gap: spacing.lg },
  heroBlock: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  copyBlock: {
    width: "100%",
    alignItems: "center",
    gap: spacing.sm,
  },
  brand: {
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -0.9,
    textAlign: "center",
  },
  rule: {
    width: 36,
    height: 2,
    borderRadius: 1,
    marginVertical: 2,
  },
  lede: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 320,
  },
  railWrap: { width: "100%" },
  rail: {
    flexDirection: "row",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    overflow: "hidden",
  },
  railItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "stretch",
    minHeight: 72,
  },
  railDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
  },
  railCopy: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 14,
    gap: 3,
  },
  railTitle: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  railDetail: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: "center",
  },
  footer: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  signInRow: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 6 },
  signInMuted: { fontSize: 14 },
  signInLink: { fontSize: 14, fontWeight: "700" },
});
