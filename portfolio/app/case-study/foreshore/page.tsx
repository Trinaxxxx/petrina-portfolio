import type { Metadata } from "next";
import Nav from "@/components/nav";
import ForeshoreViewer from "@/components/ForeshoreViewer";
import ForeshoreCaseStudy from "@/components/ForeshoreCaseStudy";

// Draft: reachable by URL only. When the case study is approved, remove
// `robots`, add the page to app/sitemap.ts and link it from the home page.
export const metadata: Metadata = {
  alternates: { canonical: "/case-study/foreshore" },
  title: "Beach Stairs, Before and After | Petrina Kinzel",
  description: "Compare a rocky headland above a surf beach with a proposed set of timber stairs, in 3D in a web browser. Inspired by Bells Beach, Victoria.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <Nav />
      <main style={{ paddingTop: "60px" }}>
        <ForeshoreViewer />
        <ForeshoreCaseStudy />
      </main>
    </>
  );
}
