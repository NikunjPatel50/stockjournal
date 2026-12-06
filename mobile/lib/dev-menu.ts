import { NativeModules } from "react-native";

type DevMenuModule = {
  setIsShakeToShowDevMenuEnabled?: (enabled: boolean) => void;
  closeMenu?: () => void;
  hideMenu?: () => void;
};

/** Stop the simulator keyboard from opening the Expo developer menu. */
export function suppressDevMenu() {
  const settings = NativeModules.DevSettings as DevMenuModule | undefined;
  settings?.setIsShakeToShowDevMenuEnabled?.(false);

  try {
    const { requireOptionalNativeModule } = require("expo-modules-core") as {
      requireOptionalNativeModule: <T>(name: string) => T | null;
    };
    const menu = requireOptionalNativeModule<DevMenuModule>("ExpoDevMenu");
    menu?.setIsShakeToShowDevMenuEnabled?.(false);
    menu?.closeMenu?.();
    menu?.hideMenu?.();
  } catch {
    // Expo Go builds differ. The DevSettings call above is the fallback.
  }
}
