import { useEffect } from "react";
import "react-native-gesture-handler";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Platform, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider } from "@/lib/auth-context";
import { AuthRedirect } from "@/components/auth/AuthRedirect";
import { BiometricLockScreen } from "@/components/auth/BiometricLockScreen";
import { GoogleAuthSheet } from "@/components/auth/GoogleAuthSheet";
import { BiometricLockProvider } from "@/lib/biometric-lock";
import { suppressDevMenu } from "@/lib/dev-menu";
import { ThemeProvider, useTheme } from "@/lib/theme-context";
import { RowMenuProvider } from "@/components/ui/row-menu";

function RootStack() {
  useEffect(() => {
    suppressDevMenu();
  }, []);

  const { colors, isDark } = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? "light" : "dark"} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: {
              flex: 1,
              width: "100%",
              backgroundColor: colors.background,
            },
            animation: Platform.OS === "android" ? "ios_from_right" : "default",
            animationDuration: 320,
            gestureEnabled: true,
            fullScreenGestureEnabled: true,
          }}
        />
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider>
        <AuthProvider>
          <BiometricLockProvider>
            <RowMenuProvider>
              <AuthRedirect />
              <RootStack />
              <GoogleAuthSheet />
              <BiometricLockScreen />
            </RowMenuProvider>
          </BiometricLockProvider>
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: "100%" },
});
