import { JsonLd } from "@/components/seo/json-ld";
import { absoluteUrl } from "@/lib/site";
import type { BlogFaqItem, BlogPost } from "@/lib/blog-posts";

export function BlogPostingJsonLd({ post }: { post: BlogPost }) {
  const url = absoluteUrl(`/blog/${post.slug}`);
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.seo?.metaTitle ?? post.title,
    description: post.seo?.metaDescription ?? post.description,
    datePublished: post.publishedAt,
    dateModified: post.publishedAt,
    image: [absoluteUrl(post.coverImage.src)],
    keywords: post.seo?.keywords?.join(", "),
    articleSection: post.tags[0] ?? "Trading",
    inLanguage: "en-US",
    author: {
      "@type": "Organization",
      name: "SwingTradingLog",
      url: absoluteUrl("/"),
    },
    publisher: {
      "@type": "Organization",
      name: "SwingTradingLog",
      url: absoluteUrl("/"),
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/icon-512.png"),
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
  };

  return <JsonLd id={`blog-article-json-ld-${post.slug}`} data={schema} />;
}

export function BlogFaqJsonLd({
  faqs,
  slug,
}: {
  faqs: BlogFaqItem[];
  slug: string;
}) {
  if (faqs.length === 0) return null;

  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return <JsonLd id={`blog-faq-json-ld-${slug}`} data={schema} />;
}
