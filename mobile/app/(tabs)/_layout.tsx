import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { BookOpen, CalendarDays, LayoutDashboard, LineChart, Settings } from "lucide-react-native";
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth-context";
import { useBiometricLock } from "@/lib/biometric-lock";
import { InstrumentModeProvider } from "@/lib/instrument-mode";
import { useTheme } from "@/lib/theme-context";
import { cardLift } from "@/lib/theme";

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>>[0];

const SELECTED_SCALE = 1.1;

function TabItem({
  active,
  label,
  labelColor,
  icon,
  onPress,
  onLongPress,
  selectedScale,
}: {
  active: boolean;
  label: string;
  labelColor: string;
  icon: ReactNode;
  onPress: () => void;
  onLongPress: () => void;
  selectedScale: number;
}) {
  const scale = useSharedValue(active ? selectedScale : 1);

  useEffect(() => {
    scale.value = withSpring(active ? selectedScale : 1, { damping: 16, stiffness: 240, mass: 0.5 });
  }, [active, scale, selectedScale]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.item, active && styles.itemActive]}
    >
      <Reanimated.View style={[styles.itemBody, bodyStyle]}>
        {icon}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[styles.label, { color: labelColor }]}
        >
          {label}
        </Text>
      </Reanimated.View>
    </Pressable>
  );
}

function DeskTabBar({ state, descriptors, navigation }: TabBarProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [barWidth, setBarWidth] = useState(0);
  const activeIndex = useSharedValue(state.index);
  const count = state.routes.length;
  const slot = count > 0 ? barWidth / count : 0;
  const selectedScale = slot > 0 && slot < 72 ? 1.06 : SELECTED_SCALE;
  const wide = windowWidth >= 768;

  useEffect(() => {
    activeIndex.value = withSpring(state.index, { damping: 20, stiffness: 230, mass: 0.6 });
  }, [activeIndex, state.index]);

  const pillStyle = useAnimatedStyle(
    () => ({
      transform: [{ translateX: activeIndex.value * slot }],
    }),
    [slot]
  );

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.bar,
        {
          paddingBottom: Math.max(insets.bottom - 20, 6),
        },
      ]}
    >
      <View
        style={[
          styles.dock,
          cardLift(isDark),
          {
            backgroundColor: isDark ? "#16191e" : "#ffffff",
            borderColor: colors.border,
            maxWidth: wide ? 520 : "100%",
          },
        ]}
      >
        <View onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)} style={styles.barRow}>
          {slot > 0 ? (
            <Reanimated.View
              pointerEvents="none"
              style={[
                styles.card,
                pillStyle,
                {
                  width: Math.max(0, slot - 8),
                  backgroundColor: colors.glow,
                },
              ]}
            />
          ) : null}
          {state.routes.map((route, index) => {
            const active = state.index === index;
            const { options } = descriptors[route.key];
            const label = options.title ?? route.name;
            const color = active ? colors.primary : colors.muted;
            const labelColor = active ? colors.primary : colors.muted;

            function onPress() {
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!active && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            }

            return (
              <TabItem
                key={route.key}
                active={active}
                label={label}
                labelColor={labelColor}
                icon={options.tabBarIcon?.({ focused: active, color, size: slot > 0 && slot < 72 ? 16 : 18 })}
                onPress={onPress}
                onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}
                selectedScale={selectedScale}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { session, loading } = useAuth();
  const { locked, ready } = useBiometricLock();
  const { colors } = useTheme();

  if (loading || !ready) return null;
  if (!session) return <Redirect href="/login" />;
  if (locked) return null;

  return (
    <InstrumentModeProvider>
    <Tabs
      detachInactiveScreens={false}
      tabBar={(props) => <DeskTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: false,
        freezeOnBlur: false,
        animation: "none",
        tabBarStyle: {
          position: "absolute",
          backgroundColor: "transparent",
          borderTopWidth: 0,
          elevation: 0,
        },
        sceneStyle: {
          flex: 1,
          width: "100%",
          backgroundColor: colors.background,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="pnl"
        options={{
          title: "P/L",
          tabBarIcon: ({ color, size }) => <LineChart color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="journal"
        options={{
          title: "Journal",
          tabBarIcon: ({ color, size }) => (
            <BookOpen color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: "Calendar",
          tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} strokeWidth={1.75} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => (
            <Settings color={color} size={size} />
          ),
        }}
      />
    </Tabs>
    </InstrumentModeProvider>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "transparent",
    paddingTop: 0,
    paddingHorizontal: 8,
    overflow: "visible",
    alignItems: "center",
  },
  dock: {
    width: "100%",
    borderRadius: 34,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  barRow: {
    width: "100%",
    flexDirection: "row",
    overflow: "hidden",
    borderRadius: 30,
  },
  card: {
    position: "absolute",
    left: 4,
    top: 2,
    height: 52,
    borderRadius: 22,
    zIndex: 0,
  },
  item: {
    flex: 1,
    height: 56,
    zIndex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  itemActive: {
    zIndex: 2,
  },
  itemBody: {
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    maxWidth: "72%",
    paddingHorizontal: 2,
  },
  label: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.3,
    textTransform: "uppercase",
    textAlign: "center",
  },
});