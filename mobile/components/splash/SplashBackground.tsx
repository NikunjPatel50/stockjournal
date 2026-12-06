import { StyleSheet, View } from "react-native";
import { useTheme } from "@/lib/theme-context";

const DOTS = 48;

export function SplashBackground() {
  const { isDark } = useTheme();
  const dotColor = isDark ? "rgba(52,211,153,0.08)" : "rgba(16,185,129,0.12)";

  return (
    <View style={styles.wrap} pointerEvents="none">
      {Array.from({ length: DOTS }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            {
              backgroundColor: dotColor,
              left: `${(i % 8) * 14 + 4}%`,
              top: `${Math.floor(i / 8) * 16 + 8}%`,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
  },
  dot: {
    position: "absolute",
    width: 3,
    height: 3,
    borderRadius: 2,
  },
});
