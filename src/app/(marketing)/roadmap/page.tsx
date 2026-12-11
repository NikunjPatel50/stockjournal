import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketingPageShell } from "@/components/marketing/marketing-page-shell";
import { Section } from "@/components/marketing/kit";
import { CTABanner } from "@/components/marketing/kit/cta-banner";
import { RoadmapBoard } from "@/components/marketing/roadmap/roadmap-board";
import { getSeoMetadata } from "@/lib/seo-pages";

export const metadata: Metadata = getSeoMetadata("roadmap");

export default function RoadmapPage() {
  notFound();

  return (
    <MarketingPageShell breadcrumbs={[{ name: "Roadmap", path: "/roadmap" }]}>
      <Section>
        <RoadmapBoard />
      </Section>

      <Section className="pt-0">
        <CTABanner
          title="Have a feature in mind?"
          body="Send feedback from inside the app. It shapes what we build next."
          primaryCta={{ label: "Start free", href: "/login" }}
          secondaryCta={{ label: "See features", href: "/features" }}
        />
      </Section>
    </MarketingPageShell>
  );
}
