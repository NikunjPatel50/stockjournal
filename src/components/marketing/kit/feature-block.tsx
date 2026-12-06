import { Check } from "lucide-react";
import { BrowserFrame, type FramedImage } from "@/components/marketing/kit/browser-frame";
import { Container, Eyebrow } from "@/components/marketing/kit";
import { Reveal } from "@/components/marketing/kit/reveal";
import { cn } from "@/lib/utils";

/** Text + alternating screenshot. Reversed places the screenshot on the left. */
export function FeatureBlock({
  eyebrow,
  title,
  body,
  bullets,
  image,
  reversed = false,
}: {
  eyebrow: string;
  title: string;
  body: string;
  bullets?: readonly string[];
  image: FramedImage;
  reversed?: boolean;
}) {
  return (
    <Container>
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <Reveal className={cn(reversed && "lg:order-2")}>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h3 className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h3>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {body}
          </p>
          {bullets && bullets.length > 0 ? (
            <ul className="mt-6 space-y-3">
              {bullets.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-foreground">
                  <Check
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-emerald-400"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </Reveal>

        <Reveal delay={80} className={cn(reversed && "lg:order-1")}>
          <BrowserFrame image={image} />
        </Reveal>
      </div>
    </Container>
  );
}
