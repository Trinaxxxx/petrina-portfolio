import type { Metadata } from "next";
import Nav from "@/components/nav";
import AiToolsPage from "@/components/AiToolsPage";

export const metadata: Metadata = {
  alternates: { canonical: "/ai-tools" },
  title: "AI-Assisted Tooling · Petrina Kinzel",
  description:
    "PolyMind checks whether a Revit (IFC), SketchUp or other 3D model is ready for web or VR, and shows what to fix.",
};

export default function Page() {
  return (
    <>
      <Nav />
      <main style={{ paddingTop: "60px" }}>
        <AiToolsPage />
      </main>
    </>
  );
}
