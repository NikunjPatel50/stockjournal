"use client";

import type { DeskInstrument } from "@/components/settings/instrument-desk-switch";
import { DeskJournalSettings } from "@/components/settings/customization-settings";
import {
  OptionsRiskSettings,
  StocksRiskSettings,
} from "@/components/settings/risk-settings";

export function DeskSettingsPanel({ desk }: { desk: DeskInstrument }) {
  return (
    <div className="space-y-6">
      {desk === "stocks" ? <StocksRiskSettings /> : <OptionsRiskSettings />}
      <DeskJournalSettings desk={desk} />
    </div>
  );
}
