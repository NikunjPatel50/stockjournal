import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrowserFrame } from "@/components/marketing/kit/browser-frame";
import { Container, Eyebrow } from "@/components/marketing/kit";
import { Button } from "@/components/ui/button";
import { HOME_HERO } from "@/content/marketing/home";

export function HomeHero() {
  return (
    <section className="relative overflow-hidden pt-16 sm:pt-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_at_top,_rgba(52,211,153,0.16),_transparent_55%)]"
      />
      <Container className="relative">
        <div className="mx-auto max-w-3xl text-center">
          <Eyebrow>{HOME_HERO.eyebrow}</Eyebrow>
          <h1 className="mt-4 text-balance text-[2rem] font-semibold leading-tight tracking-tight text-foreground sm:text-5xl sm:leading-[1.08]">
            {HOME_HERO.title}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {HOME_HERO.subhead}
          </p>
          <div className="mt-8 flex w-full max-w-md flex-col items-stretch gap-3 sm:mx-auto sm:max-w-none sm:flex-row sm:items-center sm:justify-center">
            <Link href={HOME_HERO.primaryCta.href} className="w-full sm:w-auto">
              <Button
                size="lg"
                className="h-11 w-full bg-emerald-500 px-5 text-zinc-950 hover:bg-emerald-400 sm:w-auto"
              >
                {HOME_HERO.primaryCta.label}
                <ArrowRight data-icon="inline-end" />
              </Button>
            </Link>
            <Link href={HOME_HERO.secondaryCta.href} className="w-full sm:w-auto">
              <Button
                size="lg"
                variant="outline"
                className="h-11 w-full border-border bg-card/80 px-5 text-foreground hover:bg-muted sm:w-auto"
              >
                {HOME_HERO.secondaryCta.label}
              </Button>
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-14 max-w-5xl">
          <BrowserFrame
            image={HOME_HERO.screenshot}
            priority
            sizes="(max-width: 1024px) 100vw, 1024px"
          />
        </div>
      </Container>
    </section>
  );
}
