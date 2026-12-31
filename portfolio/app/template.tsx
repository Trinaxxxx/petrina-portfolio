"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { duration, easing } from "@/lib/motion";

let lastPath: string | null = null;

/* Moving between pages fades the new page in under the nav bar, instead of a
   hard cut. The first load is left alone so it paints straight away.
   View transitions were tried here and dropped: capturing pages this tall froze
   the site for about a second on every click. */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const moved = lastPath !== null && lastPath !== pathname;
    lastPath = pathname;
    if (!moved || !ref.current) return;
    for (const el of ref.current.children) {
      if (el.tagName === "NAV") continue;
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duration("--dur-mid"), easing: easing("--ease-out-quart") });
    }
  }, [pathname]);

  return <div ref={ref} style={{ display: "contents" }}>{children}</div>;
}
