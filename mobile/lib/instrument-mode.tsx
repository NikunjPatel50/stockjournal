import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SegmentedControl } from "@/components/ui/segmented";

export type InstrumentMode = "stocks" | "options";
export type Desk = "summary" | InstrumentMode;

const STORAGE_KEY = "instrument-mode";

const InstrumentModeContext = createContext<{
  mode: InstrumentMode;
  setMode: (mode: InstrumentMode) => void;
}>({
  mode: "stocks",
  setMode: () => {},
});

export function InstrumentModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<InstrumentMode>("stocks");

  useEffect(() => {
    void AsyncStorage.getItem(STORAGE_KEY).then((value) => {
      if (value === "stocks" || value === "options") setModeState(value);
    });
  }, []);

  function setMode(next: InstrumentMode) {
    setModeState(next);
    void AsyncStorage.setItem(STORAGE_KEY, next);
  }

  return (
    <InstrumentModeContext.Provider value={{ mode, setMode }}>
      {children}
    </InstrumentModeContext.Provider>
  );
}

export function useInstrumentMode() {
  return useContext(InstrumentModeContext);
}

export function isOptionsKind(value: string) {
  return value.trim().toLowerCase() === "options";
}

export function matchesInstrument(mode: InstrumentMode, value: string) {
  return mode === "options" ? isOptionsKind(value) : !isOptionsKind(value);
}

const DESK_LABEL: Record<Desk | "pnl", string> = {
  summary: "Summary",
  stocks: "Stocks",
  options: "Options",
  pnl: "P/L",
};

export type SwitchValue = Desk | "pnl";

export function InstrumentSwitch({
  includeSummary = false,
  includePnl = false,
  value,
  onChange,
}: {
  includeSummary?: boolean;
  includePnl?: boolean;
  value?: SwitchValue;
  onChange?: (value: SwitchValue) => void;
}) {
  const { mode, setMode } = useInstrumentMode();
  const selected = value ?? mode;
  const items: SwitchValue[] = [
    ...(includeSummary ? (["summary"] as const) : []),
    "stocks",
    "options",
    ...(includePnl ? (["pnl"] as const) : []),
  ];

  return (
    <SegmentedControl
      items={items.map((item) => ({ id: item, label: DESK_LABEL[item] }))}
      value={selected}
      onChange={(next) => {
        onChange?.(next);
        if (next === "stocks" || next === "options") setMode(next);
      }}
      style={{ marginTop: 12 }}
    />
  );
}
