import { NextResponse } from "next/server";
import { fetchNseOptionQuotes, type OptionChainQuery } from "@/lib/nse-option-chain";
import { getCurrentUser } from "@/lib/supabase/server";

export const maxDuration = 20;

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

  const queries = (body as { queries?: OptionChainQuery[] }).queries;
  if (!Array.isArray(queries) || queries.length === 0) {
    return NextResponse.json({ quotes: [] });
  }
  if (queries.length > 80) {
    return NextResponse.json({ error: "Too many legs" }, { status: 400 });
  }

  try {
    const snapshot = await fetchNseOptionQuotes(
      queries.filter(
        (query) =>
          query &&
          typeof query.symbol === "string" &&
          typeof query.expiry === "string" &&
          typeof query.strike === "number" &&
          (query.optionType === "Call" || query.optionType === "Put")
      )
    );
    return NextResponse.json(snapshot);
  } catch {
    return NextResponse.json({ quotes: [] });
  }
}
