import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import { createSessionFromUrl, MOBILE_AUTH_DEEP_LINK } from "@/lib/google-auth";
import { useTheme } from "@/lib/theme-context";

export default function AuthCallbackScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<Record<string, string>>();

  useEffect(() => {
    async function finishAuth() {
      const url = await Linking.getInitialURL();
      const query = new URLSearchParams(
        Object.entries(params).flatMap(([key, value]) =>
          value != null ? [[key, String(value)]] : []
        )
      ).toString();

      const callbackUrl =
        url ??
        (query.length > 0
          ? `${MOBILE_AUTH_DEEP_LINK}?${query}`
          : null);

      if (!callbackUrl) {
        router.replace("/login");
        return;
      }

      const result = await createSessionFromUrl(callbackUrl);
      if (result.error) {
        router.replace("/login");
        return;
      }
      router.replace("/(tabs)/dashboard");
    }

    finishAuth();
  }, [params]);

  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
