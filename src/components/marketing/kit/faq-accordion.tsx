import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type FaqEntry = { question: string; answer: string };

/** Native <details> accordion — keyboard accessible, no client JS. */
export function FAQAccordion({ items }: { items: readonly FaqEntry[] }) {
  return (
    <div className="divide-y divide-border rounded-2xl border border-border bg-card">
      {items.map((item) => (
        <details key={item.question} className="group px-4 sm:px-5">
          <summary
            className={cn(
              "flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-left text-sm font-medium text-foreground",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              "[&::-webkit-details-marker]:hidden"
            )}
          >
            <span>{item.question}</span>
            <ChevronDown
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="pb-4 text-sm leading-relaxed text-muted-foreground">
            {item.answer}
          </div>
        </details>
      ))}
    </div>
  );
}
