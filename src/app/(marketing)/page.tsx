import type { Metadata } from "next";
import { LandingFooter } from "@/components/landing/footer";
import { LandingNavbar } from "@/components/landing/navbar";
import { Section } from "@/components/marketing/kit";
import { CTABanner } from "@/components/marketing/kit/cta-banner";
import { FeatureBlock } from "@/components/marketing/kit/feature-block";
import { HomeHero } from "@/components/marketing/home/home-hero";
import {
  HomeAnalytics,
  HomeFaq,
  HomeShareCards,
  HomeTrustStrip,
  HomeWorkflow,
} from "@/components/marketing/home/home-sections";
import { SiteJsonLd } from "@/components/seo/site-json-ld";
import { HOME_CTA, HOME_FEATURES } from "@/content/marketing/home";
import { getSeoMetadata } from "@/lib/seo-pages";

export const metadata: Metadata = getSeoMetadata("home");

export default function LandingPage() {
  return (
    <>
      <SiteJsonLd />
      <LandingNavbar />
      <main>
        <HomeHero />

        <div className="mt-16 sm:mt-24">
          <HomeTrustStrip />
        </div>

        <Section className="space-y-20 sm:space-y-28">
          {HOME_FEATURES.map((feature, index) => (
            <FeatureBlock
              key={feature.id}
              eyebrow={feature.eyebrow}
              title={feature.title}
              body={feature.body}
              bullets={feature.bullets}
              image={feature.screenshot}
              reversed={index % 2 === 1}
            />
          ))}
        </Section>

        <HomeAnalytics />
        <HomeWorkflow />
        <HomeShareCards />
        <HomeFaq />

        <Section>
          <CTABanner
            title={HOME_CTA.title}
            body={HOME_CTA.body}
            primaryCta={HOME_CTA.primaryCta}
            secondaryCta={HOME_CTA.secondaryCta}
          />
        </Section>
      </main>
      <LandingFooter />
    </>
  );
}
