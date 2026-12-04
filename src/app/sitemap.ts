import type { MetadataRoute } from "next";
import { PAGES } from "@/lib/agent-text";
import { SITE_URL } from "@/lib/site-data";

// The sitemap is built at deploy time, so this is the date of the last deploy.
// shortcut: every page gets that date; give pages their own dates if they start changing on different days.
const lastModified = new Date();

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: p.path === "/" ? SITE_URL : SITE_URL + p.path, lastModified, changeFrequency: "monthly", priority: p.path === "/" ? 1 : 0.5 }));
}
