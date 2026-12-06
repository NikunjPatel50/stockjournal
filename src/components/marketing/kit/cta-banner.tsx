import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/marketing/kit";
import { Button } from "@/components/ui/button";

export function CTABanner({
  title,
  body,
  primaryCta,
  secondaryCta,
}: {
  title: string;
  body: string;
  primaryCta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
}) {
  return (
    <Container>
      <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-muted via-card to-emerald-500/10 px-6 py-14 text-center sm:px-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(52,211,153,0.2),_transparent_50%)]"
        />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h2>
          <p className="mx-auto mt-4 text-sm text-muted-foreground sm:text-base">
            {body}
          </p>
          <div className="mt-8 flex w-full max-w-md flex-col items-stretch gap-3 sm:mx-auto sm:max-w-none sm:flex-row sm:items-center sm:justify-center">
            <Link href={primaryCta.href} className="w-full sm:w-auto">
              <Button
                size="lg"
                className="h-11 w-full bg-emerald-500 px-5 text-zinc-950 hover:bg-emerald-400 sm:w-auto"
              >
                {primaryCta.label}
                <ArrowRight data-icon="inline-end" />
              </Button>
            </Link>
            {secondaryCta ? (
              <Link href={secondaryCta.href} className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 w-full border-border bg-card/80 px-5 text-foreground hover:bg-muted sm:w-auto"
                >
                  {secondaryCta.label}
                </Button>
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </Container>
  );
}
