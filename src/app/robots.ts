import type { MetadataRoute } from "next";
import { siteUrl } from "@/data/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: ["*", "OAI-SearchBot", "ChatGPT-User"], allow: "/", disallow: "/api/" },
    sitemap: siteUrl + "/sitemap.xml",
  };
}
