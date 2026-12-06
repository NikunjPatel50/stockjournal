import { BrowserFrame } from "@/components/marketing/kit/browser-frame";
import { Container, Eyebrow } from "@/components/marketing/kit";
import { Reveal } from "@/components/marketing/kit/reveal";
import type { PreviewView } from "@/content/marketing/preview";

/** One preview screen: large framed screenshot + numbered callouts. */
export function PreviewViewBlock({
  view,
  index,
}: {
  view: PreviewView;
  index: number;
}) {
  const reversed = index % 2 === 1;

  return (
    <Container>
      <Reveal className="mx-auto max-w-2xl text-center">
        <Eyebrow>{view.eyebrow}</Eyebrow>
        <h2
          id={`preview-${view.id}`}
          className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
        >
          {view.title}
        </h2>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          {view.body}
        </p>
      </Reveal>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-5 lg:gap-12">
        <Reveal className={reversed ? "lg:order-2 lg:col-span-3" : "lg:col-span-3"}>
          <BrowserFrame image={view.screenshot} />
        </Reveal>

        <Reveal
          delay={80}
          className={reversed ? "lg:order-1 lg:col-span-2" : "lg:col-span-2"}
        >
          <ol className="space-y-4">
            {view.callouts.map((callout) => (
              <li key={callout.n} className="flex gap-4">
                <span
                  aria-hidden
                  className="flex size-7 shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/10 text-sm font-semibold tabular-nums text-emerald-400"
                >
                  {callout.n}
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {callout.title}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {callout.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </Container>
  );
}
