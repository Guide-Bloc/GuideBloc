import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const disallow = ["/api/", "/admin/", "/dashboard/"];

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "anthropic-ai",
          "Google-Extended",
          "PerplexityBot",
        ],
        allow: "/",
        disallow,
      },
    ],
    sitemap: "https://guidebloc.com/sitemap.xml",
    host: "https://guidebloc.com",
  };
}
