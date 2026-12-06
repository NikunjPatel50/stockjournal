import {
  absoluteUrl,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/site";
import { JsonLd, serializeJsonLd } from "@/components/seo/json-ld";

export function buildSiteJsonLdSchema() {
  const url = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${url}/#organization`,
        name: SITE_NAME,
        url,
        logo: absoluteUrl("/icon-512.png"),
        sameAs: [],
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: "nicksofficialindia@gmail.com",
          availableLanguage: ["English"],
        },
      },
      {
        "@type": "WebSite",
        "@id": `${url}/#website`,
        name: SITE_NAME,
        url,
        alternateName: [
          "Swing Trading Log",
          "swingtradinglog",
          "swingtradinglog.com",
        ],
        description:
          "Free swing trading journal for stocks and options with dashboard P&L and overnight gap risk tracking.",
        publisher: { "@id": `${url}/#organization` },
        inLanguage: "en-US",
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${url}/#app`,
        name: SITE_NAME,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web browser",
        url: absoluteUrl("/"),
        description:
          "Free swing trading journal and option trading journal for stocks, calls, puts, and spreads. Dashboard P&L, overnight gap risk, CSV export, and JSON backup.",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        isPartOf: { "@id": `${url}/#website` },
      },
    ],
  };
}

/** Brand + site graph for search engines (homepage and marketing). */
export function SiteJsonLd() {
  return <JsonLd id="site-json-ld" data={buildSiteJsonLdSchema()} />;
}

export function siteJsonLdScriptHtml() {
  return serializeJsonLd(buildSiteJsonLdSchema());
}
