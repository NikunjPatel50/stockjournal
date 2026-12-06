import type { Metadata } from "next";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { LandingFooter } from "@/components/landing/footer";
import { LandingNavbar } from "@/components/landing/navbar";
import { MarketingBreadcrumbs } from "@/components/marketing/marketing-breadcrumbs";
import { Button } from "@/components/ui/button";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { getSeoMetadata } from "@/lib/seo-pages";

export const metadata: Metadata = getSeoMetadata("tradingGuides");

export default function TradingGuidesPage() {
  const posts = [...BLOG_POSTS].sort(
    (a, b) => parseISO(b.publishedAt).getTime() - parseISO(a.publishedAt).getTime()
  );

  return (
    <>
      <LandingNavbar />
      <MarketingBreadcrumbs
        items={[{ name: "Trading Guides", path: "/trading-guides" }]}
      />
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <p className="text-sm font-medium text-emerald-500">Trading guides</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Trading guides for swing and options traders
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
          Start with a free option trading journal or a stock swing log, then
          size risk and review the week. These guides match how SwingTradingLog
          is built: one position per strategy, active versus closed books, and
          CSV export when you want a spreadsheet.
        </p>

        <ul className="mt-10 space-y-4">
          {posts.map((post) => (
            <li key={post.slug}>
              <Link
                href={`/blog/${post.slug}`}
                className="block rounded-xl border border-border bg-card/60 p-4 transition-colors hover:border-emerald-500/40"
              >
                <p className="text-xs text-muted-foreground">
                  {format(parseISO(post.publishedAt), "MMM d, yyyy")} ·{" "}
                  {post.readMinutes} min
                </p>
                <h2 className="mt-1 text-base font-semibold text-foreground">
                  {post.title}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {post.description}
                </p>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/risk-calculator">
            <Button variant="outline">Position size calculator</Button>
          </Link>
          <Link href="/login">
            <Button className="bg-emerald-500 text-zinc-950 hover:bg-emerald-400">
              Start journaling free
            </Button>
          </Link>
        </div>
      </main>
      <LandingFooter />
    </>
  );
}
