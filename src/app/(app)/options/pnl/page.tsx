import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";
import { PnlTrackerClient } from "@/app/(app)/pnl/pnl-tracker-client";

export const dynamic = "force-dynamic";

export default async function OptionsPnlTrackerPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/options/pnl");
  return <PnlTrackerClient userId={user.id} />;
}