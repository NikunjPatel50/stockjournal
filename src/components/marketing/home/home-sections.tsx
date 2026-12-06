import Link from "next/link";
import { BrowserFrame } from "@/components/marketing/kit/browser-frame";
import { Container, Eyebrow, Section, StatBadge } from "@/components/marketing/kit";
import { FAQAccordion } from "@/components/marketing/kit/faq-accordion";
import { Reveal } from "@/components/marketing/kit/reveal";
import {
  HOME_ANALYTICS,
  HOME_FAQ,
  HOME_SHARE,
  HOME_TRUST,
  HOME_WORKFLOW,
} from "@/content/marketing/home";

export function HomeTrustStrip() {
  return (
    <Container>
      <ul className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 border-y border-border/70 py-5 text-sm text-muted-foreground">
        {HOME_TRUST.map((item) => (
          <li key={item} className="flex items-center gap-2">
            <span aria-hidden className="size-1.5 rounded-full bg-emerald-400" />
            {item}
          </li>
        ))}
      </ul>
    </Container>
  );
}

export function HomeAnalytics() {
  return (
    <Section aria-labelledby="home-analytics">
      <Container>
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow>{HOME_ANALYTICS.eyebrow}</Eyebrow>
          <h2
            id="home-analytics"
            className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            {HOME_ANALYTICS.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {HOME_ANALYTICS.body}
          </p>
        </Reveal>
        <Reveal delay={80} className="mt-10 grid gap-4 sm:grid-cols-3">
          {HOME_ANALYTICS.stats.map((stat) => (
            <StatBadge
              key={stat.label}
              label={stat.label}
              value={stat.value}
              tone={stat.tone}
            />
          ))}
        </Reveal>
      </Container>
    </Section>
  );
}

export function HomeWorkflow() {
  return (
    <Section aria-labelledby="home-workflow" className="bg-muted/20">
      <Container>
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow>{HOME_WORKFLOW.eyebrow}</Eyebrow>
          <h2
            id="home-workflow"
            className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            {HOME_WORKFLOW.title}
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {HOME_WORKFLOW.steps.map((step, index) => (
            <Reveal key={step.step} delay={index * 80}>
              <div className="h-full rounded-2xl border border-border/80 bg-card/60 p-6">
                <div className="text-sm font-semibold tabular-nums text-emerald-400">
                  {step.step}
                </div>
                <h3 className="mt-3 text-lg font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {step.body}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </Section>
  );
}

export function HomeShareCards() {
  return (
    <Section aria-labelledby="home-share">
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <Eyebrow>{HOME_SHARE.eyebrow}</Eyebrow>
            <h2
              id="home-share"
              className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
            >
              {HOME_SHARE.title}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              {HOME_SHARE.body}
            </p>
          </Reveal>
          <Reveal delay={80}>
            <BrowserFrame image={HOME_SHARE.screenshot} />
          </Reveal>
        </div>
      </Container>
    </Section>
  );
}

export function HomeFaq() {
  return (
    <Section aria-labelledby="home-faq" className="bg-muted/20">
      <Container>
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow>FAQ</Eyebrow>
          <h2
            id="home-faq"
            className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Common questions
          </h2>
        </Reveal>
        <div className="mx-auto mt-10 max-w-3xl">
          <FAQAccordion items={HOME_FAQ} />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            More answers on the{" "}
            <Link
              href="/faq"
              className="font-medium text-emerald-400 underline-offset-2 hover:underline"
            >
              full FAQ
            </Link>
            .
          </p>
        </div>
      </Container>
    </Section>
  );
}
