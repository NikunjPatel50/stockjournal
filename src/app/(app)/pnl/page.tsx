import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";
import { PnlTrackerClient } from "./pnl-tracker-client";

export const dynamic = "force-dynamic";

export default async function PnlTrackerPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/pnl");
  return <PnlTrackerClient userId={user.id} />;
}
