import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const base = env.siteUrl.replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private areas and the photo endpoint are never worth crawling.
      disallow: ["/api/", "/uploads/", "/de/dashboard", "/en/dashboard", "/de/catchbook", "/en/catchbook"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
