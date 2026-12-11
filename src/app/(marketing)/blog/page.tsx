import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { format, parseISO } from "date-fns";
import { ArrowDownRight, ArrowRight, BookOpen, Clock3 } from "lucide-react";
import { LandingFooter } from "@/components/landing/footer";
import { LandingNavbar } from "@/components/landing/navbar";
import { MarketingBreadcrumbs } from "@/components/marketing/marketing-breadcrumbs";
import { BLOG_POSTS, getBlogPost } from "@/lib/blog-posts";
import { getSeoMetadata } from "@/lib/seo-pages";

export const metadata: Metadata = getSeoMetadata("blog");

function ArticleMeta({ post }: { post: (typeof BLOG_POSTS)[number] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <time dateTime={post.publishedAt}>
        {format(parseISO(post.publishedAt), "MMM d, yyyy")}
      </time>
      <span aria-hidden="true" className="size-1 rounded-full bg-border" />
      <span className="inline-flex items-center gap-1.5">
        <Clock3 className="size-3.5" aria-hidden="true" />
        {post.readMinutes} min read
      </span>
    </div>
  );
}

export default function BlogPage() {
  const posts = [...BLOG_POSTS].sort(
    (a, b) => parseISO(b.publishedAt).getTime() - parseISO(a.publishedAt).getTime()
  );
  const featured = getBlogPost("how-to-trade-rsi-and-supertrend-together") ?? posts[0];
  const archive = posts.filter((post) => post.slug !== featured.slug);
  const topics = [...new Set(posts.flatMap((post) => post.tags))].slice(0, 8);

  return (
    <>
      <LandingNavbar />
      <MarketingBreadcrumbs items={[{ name: "Blog", path: "/blog" }]} />
      <main className="overflow-hidden">
        <section className="relative border-b border-border/70">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_oklab,var(--primary)_9%,transparent),transparent_67%)]"
          />
          <div className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16 lg:pb-20 lg:pt-20">
            <div className="grid items-end gap-8 lg:grid-cols-[1fr_17rem] lg:gap-16">
              <header className="max-w-3xl">
                <p className="inline-flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  The trading journal
                </p>
                <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-[-0.035em] text-foreground sm:text-5xl lg:text-6xl">
                  Better decisions
                  <br />
                  <span className="text-muted-foreground">start with a record.</span>
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                  Field notes for thoughtful traders. Practical strategies,
                  clearer risk plans, and honest reviews of what the numbers say.
                </p>
              </header>

              <div className="flex items-end justify-between gap-6 border-t border-border/70 pt-5 lg:justify-end lg:border-t-0 lg:pb-1 lg:pt-0">
                <div>
                  <p className="font-mono text-3xl font-medium tabular-nums text-foreground">
                    {String(posts.length).padStart(2, "0")}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    guides to explore
                  </p>
                </div>
                <Link
                  href="#latest"
                  className="group inline-flex items-center gap-2 pb-1 text-sm font-medium text-foreground transition-colors hover:text-emerald-600 dark:hover:text-emerald-400"
                >
                  Explore the journal
                  <ArrowDownRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
                </Link>
              </div>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-border/70 pt-5 sm:mt-12">
              <span className="mr-2 text-xs text-muted-foreground">Topics covered</span>
              {topics.map((topic) => (
                <span
                  key={topic}
                  className="rounded-md border border-border/80 bg-card/70 px-2.5 py-1 text-xs text-muted-foreground"
                >
                  {topic}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section id="latest" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Start here
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                The latest field note
              </h2>
            </div>
            <span className="hidden text-xs text-muted-foreground sm:block">
              01 / Featured
            </span>
          </div>

          <article className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-colors duration-150 hover:border-emerald-600/30 dark:hover:border-emerald-400/30">
            <div className="grid lg:grid-cols-[1.08fr_0.92fr]">
              <Link
                href={`/blog/${featured.slug}`}
                aria-label={`Read ${featured.title}`}
                className="relative block min-h-64 overflow-hidden bg-[#11161c] sm:min-h-80 lg:min-h-[400px]"
              >
                <Image
                  src={featured.coverImage.src}
                  alt={featured.coverImage.alt}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 55vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.015]"
                />
                <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-md border border-white/15 bg-[#11161c]/90 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
                  <BookOpen className="size-3.5 text-emerald-400" />
                  Editor&apos;s pick
                </span>
              </Link>

              <div className="flex flex-col justify-center p-5 sm:p-8 lg:p-10">
                <div className="flex flex-wrap gap-2">
                  {featured.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="mt-5">
                  <ArticleMeta post={featured} />
                </div>
                <h2 className="mt-4 text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-3xl lg:text-[2.1rem]">
                  <Link href={`/blog/${featured.slug}`} className="decoration-emerald-500/40 underline-offset-4 group-hover:underline">
                    {featured.title}
                  </Link>
                </h2>
                <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
                  {featured.description}
                </p>
                <Link
                  href={`/blog/${featured.slug}`}
                  className="mt-7 inline-flex w-fit items-center gap-2 text-sm font-medium text-emerald-600 dark:text-emerald-400"
                >
                  Read the guide
                  <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </article>
        </section>

        <section className="border-t border-border/70 bg-muted/20">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border/70 pb-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">The archive</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
                  More from the journal
                </h2>
              </div>
              <p className="text-sm text-muted-foreground">
                {archive.length} articles · strategy, process, risk
              </p>
            </div>

            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {archive.map((post, index) => (
                <li key={post.slug}>
                  <article className="group h-full overflow-hidden rounded-xl border border-border/80 bg-card transition-[border-color,background-color] duration-150 hover:border-emerald-600/30 hover:bg-card dark:hover:border-emerald-400/25">
                    <Link
                      href={`/blog/${post.slug}`}
                      aria-label={`Read ${post.title}`}
                      className="relative block aspect-[16/10] overflow-hidden bg-[#11161c]"
                    >
                      <Image
                        src={post.coverImage.src}
                        alt={post.coverImage.alt}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025]"
                      />
                      <span className="absolute left-3 top-3 rounded-md border border-white/15 bg-[#11161c]/85 px-2 py-1 font-mono text-[10px] tabular-nums text-white/85 backdrop-blur-sm">
                        {String(index + 2).padStart(2, "0")}
                      </span>
                    </Link>
                    <div className="flex min-h-64 flex-col p-5">
                      <div className="flex flex-wrap gap-1.5">
                        {post.tags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <ArticleMeta post={post} />
                      <h3 className="mt-3 text-base font-semibold leading-snug tracking-tight text-foreground">
                        <Link href={`/blog/${post.slug}`} className="decoration-emerald-500/40 underline-offset-4 group-hover:underline">
                          {post.title}
                        </Link>
                      </h3>
                      <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
                        {post.description}
                      </p>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-foreground transition-colors group-hover:text-emerald-600 dark:group-hover:text-emerald-400"
                      >
                        Read article
                        <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </Link>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Make the next trade count</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                Turn good intentions into a repeatable process.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                Record the plan, respect the risk, and learn from every close.
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 text-sm font-medium text-zinc-950 transition-colors hover:bg-emerald-400"
            >
              Start your journal
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </main>
      <LandingFooter />
    </>
  );
}
