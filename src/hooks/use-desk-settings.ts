"use client";

import { useInstrumentMode } from "@/components/instrument-mode-provider";
import { useSettings } from "@/components/settings/settings-provider";
import {
  deskSettingsForMode,
  type OptionsDeskSettings,
  type StocksDeskSettings,
} from "@/lib/settings";

export function useStocksDeskSettings(): StocksDeskSettings {
  const { settings } = useSettings();
  return settings.stocks;
}

export function useOptionsDeskSettings(): OptionsDeskSettings {
  const { settings } = useSettings();
  return settings.options;
}

export function useActiveDeskSettings():
  | StocksDeskSettings
  | OptionsDeskSettings {
  const { settings } = useSettings();
  const { mode } = useInstrumentMode();
  return deskSettingsForMode(settings, mode);
}
