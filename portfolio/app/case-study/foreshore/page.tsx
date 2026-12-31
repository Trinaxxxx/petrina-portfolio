import type { Metadata } from "next";
import Nav from "@/components/nav";
import ForeshoreViewer from "@/components/ForeshoreViewer";
import ForeshoreCaseStudy from "@/components/ForeshoreCaseStudy";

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
