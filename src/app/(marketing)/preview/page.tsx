import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MarketingPageShell } from "@/components/marketing/marketing-page-shell";
import { Container, Eyebrow, Section } from "@/components/marketing/kit";
import { CTABanner } from "@/components/marketing/kit/cta-banner";
import { PreviewViewBlock } from "@/components/marketing/preview/preview-view";
import { Button } from "@/components/ui/button";
import { PREVIEW_HERO, PREVIEW_VIEWS } from "@/content/marketing/preview";
import { getSeoMetadata } from "@/lib/seo-pages";

export const metadata: Metadata = getSeoMetadata("preview");

export default function PreviewPage() {
  return (
    <MarketingPageShell breadcrumbs={[{ name: "Analytics", path: "/preview" }]}>
      <Section className="pt-6 pb-8 sm:pt-8 sm:pb-10">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>{PREVIEW_HERO.eyebrow}</Eyebrow>
            <h1 className="mt-4 text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {PREVIEW_HERO.title}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              {PREVIEW_HERO.subhead}
            </p>
            <div className="mt-8 flex w-full max-w-md flex-col items-stretch gap-3 sm:mx-auto sm:max-w-none sm:flex-row sm:items-center sm:justify-center">
              <Link href={PREVIEW_HERO.primaryCta.href} className="w-full sm:w-auto">
                <Button
                  size="lg"
                  className="h-11 w-full bg-emerald-500 px-5 text-zinc-950 hover:bg-emerald-400 sm:w-auto"
                >
                  {PREVIEW_HERO.primaryCta.label}
                  <ArrowRight data-icon="inline-end" />
                </Button>
              </Link>
              <Link href={PREVIEW_HERO.secondaryCta.href} className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 w-full border-border bg-card/80 px-5 text-foreground hover:bg-muted sm:w-auto"
                >
                  {PREVIEW_HERO.secondaryCta.label}
                </Button>
              </Link>
            </div>
          </div>
        </Container>
      </Section>

      <Section className="space-y-16 pt-0 pb-16 sm:space-y-20 sm:pb-24">
        {PREVIEW_VIEWS.map((view, index) => (
          <PreviewViewBlock key={view.id} view={view} index={index} />
        ))}
      </Section>

      <Section>
        <CTABanner
          title="Start your free journal"
          body="Create an account and log your next stock or options trade in minutes."
          primaryCta={{ label: "Start free", href: "/login" }}
          secondaryCta={{ label: "See pricing", href: "/pricing" }}
        />
      </Section>
    </MarketingPageShell>
  );
}
