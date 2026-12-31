import type { Metadata } from "next";
import Nav from "@/components/nav";
import ForeshoreViewer from "@/components/ForeshoreViewer";
import ForeshoreCaseStudy from "@/components/ForeshoreCaseStudy";

// Draft: reachable by URL only. When the case study is approved, remove
// `robots`, add the page to app/sitemap.ts and link it from the home page.
const title = "Beach Stairs, Before and After | Petrina Kinzel";
const description = "See a coastal site before and after new timber stairs, in 3D in a web browser. A self-initiated concept inspired by Bells Beach, Victoria.";
const image = {
  url: "/projects/foreshore-stairs-v3-cover.jpg",
  width: 1600,
  height: 900,
  alt: "A surf beach from the clifftop, split between a rocky slope with no path and the same slope with timber stairs",
};

export const metadata: Metadata = {
  alternates: { canonical: "/case-study/foreshore" },
  title,
  description,
  openGraph: { title, description, type: "article", url: "/case-study/foreshore", images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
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
