import type { Metadata } from "next";
import Nav from "@/components/nav";
import BellsAerialTest from "@/components/BellsAerialTest";

// Test page. Remove it once the aerial view is part of the main viewer.
export const metadata: Metadata = {
  title: "Bells Beach aerial test | Petrina Kinzel",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <Nav />
      <main style={{ paddingTop: "60px" }}>
        <h1 className="sr-only">Bells Beach aerial test</h1>
        <BellsAerialTest />
      </main>
    </>
  );
}
