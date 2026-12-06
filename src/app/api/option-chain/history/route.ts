import { NextResponse } from "next/server";
import {
  fetchNseOptionDailyCloses,
  type OptionChainQuery,
} from "@/lib/nse-option-chain";
import { getCurrentUser } from "@/lib/supabase/server";

export const maxDuration = 20;

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 400;

function daySpan(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return Math.round((end - start) / 86_400_000);
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const payload = body as { queries?: OptionChainQuery[]; from?: string; to?: string };
  const from = payload.from ?? "";
  const to = payload.to ?? "";
  if (!YMD.test(from) || !YMD.test(to) || from > to) {
    return NextResponse.json({ error: "Invalid date range" }, { status: 400 });
  }
  const span = daySpan(from, to);
  if (span == null || span > MAX_DAYS) {
    return NextResponse.json({ error: "Date range is too long" }, { status: 400 });
  }

  const queries = payload.queries;
  if (!Array.isArray(queries) || queries.length === 0) {
    return NextResponse.json({ series: [] });
  }
  if (queries.length > 80) {
    return NextResponse.json({ error: "Too many legs" }, { status: 400 });
  }

  try {
    const series = await fetchNseOptionDailyCloses(
      queries.filter(
        (query) =>
          query &&
          typeof query.symbol === "string" &&
          typeof query.expiry === "string" &&
          typeof query.strike === "number" &&
          (query.optionType === "Call" || query.optionType === "Put")
      ),
      from,
      to
    );
    return NextResponse.json({ series });
  } catch {
    return NextResponse.json({ series: [] });
  }
}
