import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.swingtradinglog.com" }],
        destination: "https://swingtradinglog.com/:path*",
        permanent: true,
      },
    ];
  },
  experimental: {
    // Chart screenshots travel with the journal on each cloud save.
    serverActions: {
      bodySizeLimit: "20mb",
    },
    // Clarity replays fetch stylesheets later. Hashed CSS files from an
    // older deploy 404, so recordings render as unstyled HTML. Inlining
    // puts the CSS in the DOM snapshot Clarity already stores.
    inlineCss: true,
    // Keep RSC fresh after deploys. A 60s client cache was serving the
    // previous build's chunks and blanked /pnl after each restart.
    staleTimes: {
      dynamic: 0,
      static: 30,
    },
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "date-fns",
      "framer-motion",
      "@radix-ui/react-icons",
      "@tanstack/react-table",
      "react-day-picker",
    ],
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
