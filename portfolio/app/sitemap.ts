import type { MetadataRoute } from "next";
import { getAllSlugs } from "@/lib/case-studies";

const SITE = "https://petrina-portfolio.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const caseStudies = [...getAllSlugs(), "polymind", "foreshore"].map((slug) => `/case-study/${slug}`);
  return ["/", "/technical-breakdowns", "/ai-tools", ...caseStudies].map((path) => ({
    url: `${SITE}${path}`,
  }));
}
