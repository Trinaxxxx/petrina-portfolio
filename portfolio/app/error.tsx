"use client";

import { useEffect } from "react";
import LostPage from "@/components/LostPage";

/* Shown when a page crashes. Leaves out the nav, in case the nav is what broke. */
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <LostPage reason="crashed" reference={error.digest} />;
}
