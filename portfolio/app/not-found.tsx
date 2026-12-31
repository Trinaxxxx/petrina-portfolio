import type { Metadata } from "next";
import Nav from "@/components/nav";
import LostPage from "@/components/LostPage";

export const metadata: Metadata = { title: "Page not found | Petrina Kinzel" };

/* Reached by unknown URLs and by notFound() in the case study route. */
export default function NotFound() {
  return (
    <>
      <Nav />
      <LostPage reason="missing" />
    </>
  );
}
