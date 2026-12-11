import { AppPageHeader } from "@/components/app-page-header";
import { FeedbackFeaturePanel } from "@/components/feedback/feedback-feature-panel";
import { getCurrentUser } from "@/lib/supabase/server";
import { APP_PAGE_SHELL_CLASS } from "@/lib/app-shell";
import { cn } from "@/lib/utils";

export default async function FeedbackPage() {
  const user = await getCurrentUser();
  const email = user?.email ?? "";
  const name =
    (user?.profile as { name?: string | null } | undefined)?.name ?? "";

  return (
    <div className={cn(APP_PAGE_SHELL_CLASS, "gap-5 sm:min-h-full")}>
      <AppPageHeader title="Feedback" />

      <div className="grid w-full lg:flex-1 overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-[minmax(15rem,0.82fr)_minmax(0,1.7fr)]">
        <aside className="flex flex-col justify-between gap-6 bg-[#27594e] p-6 text-white sm:p-8 dark:bg-[#193f36]">
          <div>
            <h2 className="max-w-xs text-2xl font-semibold leading-tight tracking-tight">What would improve your journal?</h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/85">
              Tell us what you were trying to do, where you got stuck, and what would help.
            </p>
          </div>
          <blockquote className="border-l-2 border-emerald-200/60 pl-4 text-sm leading-relaxed text-emerald-50">
            <span className="mb-1 block text-xs font-semibold">Example</span>
            “When I review open trades on Friday, I’d like to see how much capital I’m carrying into the weekend.”
          </blockquote>
        </aside>
        <FeedbackFeaturePanel defaultEmail={email} defaultName={name} />
      </div>
    </div>
  );
}
