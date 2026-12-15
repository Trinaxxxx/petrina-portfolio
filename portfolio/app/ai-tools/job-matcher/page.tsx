import type { Metadata } from "next";
import Nav from "@/components/nav";
import JobMatcherCaseStudy from "@/components/JobMatcherCaseStudy";

export const metadata: Metadata = {
  alternates: { canonical: "/ai-tools/job-matcher" },
  title: "Job Matcher · AI job-shortlisting · Petrina Kinzel",
  description:
    "Case study: Job Matcher, an AI job-shortlisting app. A cost-aware, explainable, two-stage scoring engine that ranks the roles that actually fit and tells you why.",
  robots: { index: false },
};

export default function Page() {
  return (
    <>
      <Nav />
      <main style={{ paddingTop: "60px" }}>
        <JobMatcherCaseStudy />
      </main>
    </>
  );
}
