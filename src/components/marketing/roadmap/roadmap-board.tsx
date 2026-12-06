import { Container, Eyebrow } from "@/components/marketing/kit";
import { Reveal } from "@/components/marketing/kit/reveal";
import {
  ROADMAP_COLUMNS,
  ROADMAP_HERO,
  ROADMAP_STATUS_LABEL,
  type RoadmapStatus,
} from "@/content/marketing/roadmap";
import { cn } from "@/lib/utils";

const STATUS_BADGE: Record<RoadmapStatus, string> = {
  live: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  "in-progress": "border-amber-500/30 bg-amber-500/10 text-amber-400",
  planned: "border-border bg-muted/40 text-muted-foreground",
};

const STATUS_DOT: Record<RoadmapStatus, string> = {
  live: "bg-emerald-400",
  "in-progress": "bg-amber-400",
  planned: "bg-muted-foreground/50",
};

function StatusBadge({ status }: { status: RoadmapStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
        STATUS_BADGE[status]
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", STATUS_DOT[status])} />
      {ROADMAP_STATUS_LABEL[status]}
    </span>
  );
}

export function RoadmapBoard() {
  return (
    <Container>
      <Reveal className="max-w-2xl">
        <Eyebrow>{ROADMAP_HERO.eyebrow}</Eyebrow>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {ROADMAP_HERO.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          {ROADMAP_HERO.subhead}
        </p>
      </Reveal>

      <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {ROADMAP_COLUMNS.map((column, index) => (
          <Reveal key={column.id} delay={index * 80} className="h-full">
            <div className="flex h-full flex-col rounded-2xl border border-border/80 bg-card/50 p-5">
              <div className="flex items-baseline justify-between border-b border-border/70 pb-3">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    {column.label}
                  </h2>
                  <p className="text-xs text-muted-foreground">{column.caption}</p>
                </div>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {column.items.length}
                </span>
              </div>

              <ul className="mt-4 space-y-3">
                {column.items.map((item) => (
                  <li
                    key={item.title}
                    className="rounded-xl border border-border/70 bg-background/40 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-medium leading-snug text-foreground">
                        {item.title}
                      </h3>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>
    </Container>
  );
}
