import { Platform } from "react-native";

const ENABLED_KEY = "stl_biometric_enabled";
const EMAIL_KEY = "stl_biometric_email";
const PASSWORD_KEY = "stl_biometric_password";
const REFRESH_KEY = "stl_biometric_refresh";

export type BiometricKind = "face" | "fingerprint" | "iris" | "none";

type LocalAuthModule = typeof import("expo-local-authentication");
type SecureStoreModule = typeof import("expo-secure-store");

function optionalNative<T>(name: string): T | null {
  try {
    const { requireOptionalNativeModule } = require("expo-modules-core") as {
      requireOptionalNativeModule: (moduleName: string) => unknown;
    };
    return (requireOptionalNativeModule(name) as T | null) ?? null;
  } catch {
    return null;
  }
}

function localAuth(): LocalAuthModule | null {
  if (!optionalNative("ExpoLocalAuthentication")) return null;
  try {
    return require("expo-local-authentication") as LocalAuthModule;
  } catch {
    return null;
  }
}

function secureStore(): SecureStoreModule | null {
  if (!optionalNative("ExpoSecureStore")) return null;
  try {
    return require("expo-secure-store") as SecureStoreModule;
  } catch {
    return null;
  }
}

export async function getBiometricKind(): Promise<BiometricKind> {
  const LocalAuthentication = localAuth();
  if (!LocalAuthentication) return "none";
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return "face";
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return "fingerprint";
  if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) return "iris";
  return "none";
}

export function biometricLabel(kind: BiometricKind) {
  if (kind === "face") return Platform.OS === "ios" ? "Face ID" : "Face unlock";
  if (kind === "fingerprint") return Platform.OS === "ios" ? "Touch ID" : "Fingerprint";
  if (kind === "iris") return "Iris";
  return "Biometrics";
}

export async function canUseBiometrics() {
  const LocalAuthentication = localAuth();
  if (!LocalAuthentication) return false;
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  if (!hasHardware) return false;
  return LocalAuthentication.isEnrolledAsync();
}

export async function isBiometricLoginEnabled() {
  const store = secureStore();
  if (!store) return false;
  const value = await store.getItemAsync(ENABLED_KEY);
  return value === "1";
}

export async function getStoredBiometricEmail() {
  const store = secureStore();
  if (!store) return null;
  return store.getItemAsync(EMAIL_KEY);
}

/** Password is optional: Google accounts unlock with the saved session instead. */
export async function enableBiometricLogin(email: string, password?: string) {
  const store = secureStore();
  if (!store) return { error: "Secure storage is not available on this build." };
  const ready = await canUseBiometrics();
  if (!ready) return { error: "Biometrics are not set up on this device." };
  await store.setItemAsync(EMAIL_KEY, email.trim().toLowerCase());
  if (password) await store.setItemAsync(PASSWORD_KEY, password);
  else await store.deleteItemAsync(PASSWORD_KEY);
  await store.setItemAsync(ENABLED_KEY, "1");
  return {};
}

export async function disableBiometricLogin() {
  const store = secureStore();
  if (!store) return;
  await store.deleteItemAsync(ENABLED_KEY);
  await store.deleteItemAsync(EMAIL_KEY);
  await store.deleteItemAsync(PASSWORD_KEY);
  await store.deleteItemAsync(REFRESH_KEY);
}

export async function saveBiometricSession(refreshToken: string) {
  const store = secureStore();
  if (!store || !refreshToken) return;
  await store.setItemAsync(REFRESH_KEY, refreshToken);
}

export async function clearBiometricSession() {
  const store = secureStore();
  if (!store) return;
  await store.deleteItemAsync(REFRESH_KEY);
}

export async function authenticateWithBiometrics(promptMessage?: string) {
  const LocalAuthentication = localAuth();
  if (!LocalAuthentication) return { error: "Biometrics are not available in this build." };
  const kind = await getBiometricKind();
  let result: Awaited<ReturnType<LocalAuthModule["authenticateAsync"]>>;
  try {
    result = await Promise.race([
      LocalAuthentication.authenticateAsync({
        promptMessage: promptMessage ?? `Sign in with ${biometricLabel(kind)}`,
        cancelLabel: "Cancel",
        disableDeviceFallback: false,
        fallbackLabel: "Use passcode",
      }),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("timeout")), 25000);
      }),
    ]);
  } catch {
    return { cancelled: true as const };
  }
  if (!result.success) {
    if (result.error === "user_cancel" || result.error === "system_cancel" || result.error === "app_cancel") {
      return { cancelled: true as const };
    }
    return { error: result.error || "Biometric authentication failed." };
  }
  return { ok: true as const };
}

export async function getBiometricCredentials() {
  const store = secureStore();
  if (!store) return null;
  const enabled = await isBiometricLoginEnabled();
  if (!enabled) return null;
  const email = await store.getItemAsync(EMAIL_KEY);
  const password = await store.getItemAsync(PASSWORD_KEY);
  const refreshToken = await store.getItemAsync(REFRESH_KEY);
  if (!email || (!password && !refreshToken)) return null;
  return { email, password, refreshToken };
}
