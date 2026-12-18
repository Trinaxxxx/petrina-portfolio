import { getCaseStudy, getAllSlugs } from "@/lib/case-studies";
import { notFound } from "next/navigation";
import CaseStudyPage from "@/components/CaseStudyPage";
import { getAlphaPlanesModelUrls } from "@/lib/alpha-planes-models";
import PolyMindPage from "@/components/PolyMindPage";
import { polymind } from "@/lib/polymind";
import type { Metadata } from "next";

const POLYMIND_SLUG = "polymind";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (slug === POLYMIND_SLUG) {
    return {
      title: `${polymind.title} · ${polymind.subtitle} | Petrina Kinzel`,
      description: polymind.lede,
      alternates: { canonical: `/case-study/${slug}` },
    };
  }
  const study = getCaseStudy(slug);
  if (!study) return {};
  return {
    title: `${study.title} · ${study.subtitle} | Petrina Kinzel`,
    description: study.summary,
    alternates: { canonical: `/case-study/${slug}` },
  };
}

export function generateStaticParams() {
  return [...getAllSlugs(), POLYMIND_SLUG].map((slug) => ({ slug }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug === POLYMIND_SLUG) return <PolyMindPage />;
  const study = getCaseStudy(slug);
  if (!study) notFound();
  return <CaseStudyPage study={study} viewerModels={study.glance ? getAlphaPlanesModelUrls() : undefined} />;
}
