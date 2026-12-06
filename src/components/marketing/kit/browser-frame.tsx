import Image from "next/image";
import { cn } from "@/lib/utils";

export type FramedImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

/** Wraps a product screenshot in a lightweight browser chrome. */
export function BrowserFrame({
  image,
  className,
  priority = false,
  sizes = "(max-width: 768px) 100vw, 900px",
}: {
  image: FramedImage;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  return (
    <figure
      className={cn(
        "overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xl shadow-black/20",
        className
      )}
    >
      <div className="flex items-center gap-1.5 border-b border-border/70 bg-muted/40 px-4 py-2.5">
        <span aria-hidden className="size-2.5 rounded-full bg-rose-400/70" />
        <span aria-hidden className="size-2.5 rounded-full bg-amber-400/70" />
        <span aria-hidden className="size-2.5 rounded-full bg-emerald-400/70" />
      </div>
      <Image
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        sizes={sizes}
        priority={priority}
        className="h-auto w-full bg-background"
      />
    </figure>
  );
}
