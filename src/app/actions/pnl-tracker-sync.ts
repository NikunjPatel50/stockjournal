"use server";

import { getCurrentUser } from "@/lib/session";
import {
  getUserSettingsByUserId,
  updateUserSettingsById,
} from "@/lib/db/user-settings";
import {
  dedupePnlTrades,
  type MarketHoliday,
  type PnlCategory,
  type PnlTrade,
  type PnlTrackerState,
} from "@/lib/pnl-tracker";

const DISPLAY_KEY = "pnl_tracker";

function asDisplay(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return { ...(value as Record<string, unknown>) };
}

function isCategory(value: unknown): value is PnlCategory {
  return value === "options" || value === "equity";
}

function parseState(raw: unknown): PnlTrackerState {
  const record = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const holidays = Array.isArray(record.holidays)
    ? record.holidays.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const holiday = item as Record<string, unknown>;
        if (typeof holiday.date !== "string" || typeof holiday.name !== "string") return [];
        return [{ date: holiday.date, name: holiday.name } satisfies MarketHoliday];
      })
    : [];
  const trades = Array.isArray(record.trades)
    ? record.trades.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const trade = item as Record<string, unknown>;
        if (
          typeof trade.id !== "string" ||
          typeof trade.date !== "string" ||
          !isCategory(trade.category) ||
          typeof trade.instrument !== "string" ||
          typeof trade.pnl !== "number" ||
          !Number.isFinite(trade.pnl)
        ) {
          return [];
        }
        return [
          {
            id: trade.id,
            date: trade.date,
            category: trade.category,
            instrument: trade.instrument,
            pnl: trade.pnl,
            note: typeof trade.note === "string" ? trade.note : "",
            capital:
              typeof trade.capital === "number" && Number.isFinite(trade.capital) && trade.capital > 0
                ? Math.round(trade.capital * 100) / 100
                : null,
            quantity:
              typeof trade.quantity === "number" && Number.isFinite(trade.quantity) && trade.quantity > 0
                ? Math.round(trade.quantity * 100) / 100
                : null,
            entryPrice:
              typeof trade.entryPrice === "number" &&
              Number.isFinite(trade.entryPrice) &&
              trade.entryPrice > 0
                ? Math.round(trade.entryPrice * 100) / 100
                : null,
            exitPrice:
              typeof trade.exitPrice === "number" &&
              Number.isFinite(trade.exitPrice) &&
              trade.exitPrice >= 0
                ? Math.round(trade.exitPrice * 100) / 100
                : null,
            exitDate:
              typeof trade.exitDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(trade.exitDate)
                ? trade.exitDate
                : null,
          } satisfies PnlTrade,
        ];
      })
    : [];
  return { holidays, trades: dedupePnlTrades(trades) };
}

export async function fetchCloudPnlTracker(): Promise<
  { ok: true; state: PnlTrackerState } | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Not signed in" };

  const data = await getUserSettingsByUserId(user.id);
  if (!data) return { ok: true, state: parseState(undefined) };

  const display = asDisplay(data.display);
  return { ok: true, state: parseState(display[DISPLAY_KEY]) };
}

export async function saveCloudPnlTracker(
  state: PnlTrackerState
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Not signed in" };

  const data = await getUserSettingsByUserId(user.id);
  if (!data?.id) return { ok: false, error: "No settings row" };

  const display = asDisplay(data.display);
  await updateUserSettingsById(data.id, {
    display: {
      ...display,
      [DISPLAY_KEY]: parseState(state),
    },
  });

  return { ok: true };
}