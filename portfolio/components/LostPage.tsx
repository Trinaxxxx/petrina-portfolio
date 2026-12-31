"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Home = "up" | "down" | "checking";

type Props = {
  /** "missing" for an unknown address, "crashed" when a page breaks. */
  reason: "missing" | "crashed";
  /** Error id that matches the server log. */
  reference?: string;
};

/** Asks the server for the home page, without downloading it. */
async function homeLoads() {
  try {
    const response = await fetch("/", {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Shown for unknown addresses and crashed pages. Only offers home if it loads. */
export default function LostPage({ reason, reference }: Props) {
  // Starts hopeful, so the way home also shows without JavaScript.
  const [home, setHome] = useState<Home>("up");
  const [offline, setOffline] = useState(false);

  const check = useCallback(async () => {
    // If home itself crashed, sending the visitor there would loop.
    const homeCrashed = reason === "crashed" && window.location.pathname === "/";
    const loads = !homeCrashed && (await homeLoads());
    setOffline(!navigator.onLine);
    setHome(loads ? "up" : "down");
  }, [reason]);

  useEffect(() => {
    const first = setTimeout(check);
    window.addEventListener("online", check);
    return () => {
      clearTimeout(first);
      window.removeEventListener("online", check);
    };
  }, [check]);

  const crashed = reason === "crashed";

  // Next.js can swap in the site's default title here, so hold on to ours and
  // hand the other one back when the visitor leaves.
  useEffect(() => {
    const title = `${crashed ? "Page error" : "Page not found"} | Petrina Kinzel`;
    let replaced = "";
    const hold = () => {
      if (document.title === title) return;
      replaced = document.title;
      document.title = title;
    };
    hold();
    const observer = new MutationObserver(hold);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (replaced && document.title === title) document.title = replaced;
    };
  }, [crashed]);

  const stuck = home !== "up";
  const inHole = crashed || stuck;

  let text = "This page has moved or never existed. Here's your way back home.";
  if (stuck && offline) text = "You seem to be offline. Reconnect, then check again.";
  else if (crashed && stuck) text = "Something on this page broke. Give it a moment, then try again.";
  else if (crashed) text = "Something on this page broke. Try again, or take the way back home.";
  else if (stuck) text = "The home page isn't loading right now either. Give it a moment, then check again.";

  return (
    <main className="lp-root">
      <style>{`
        .lp-root {
          position: relative; min-height: 100svh; overflow: hidden;
          display: flex; align-items: center;
          max-width: 1200px; margin: 0 auto;
          padding: 7rem clamp(1.5rem, 5vw, 3rem) 4rem;
        }
        .lp-text { position: relative; max-width: 30rem; }
        .lp-map { position: absolute; right: -1rem; top: 50%; width: min(62%, 720px); transform: translateY(-50%); }
        .lp-trail { stroke-dasharray: 1; animation: lp-walk 2.4s var(--ease-out-quart) both; }
        @keyframes lp-walk { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
        .lp-button {
          display: inline-flex; align-items: center; min-height: 44px; padding: 0 1.5rem;
          border: 1px solid var(--pk-copper); border-radius: 2px; cursor: pointer;
          font: inherit; font-size: 14px; font-weight: 500; text-decoration: none;
          background: transparent; color: var(--pk-copper);
        }
        .lp-main { background: var(--pk-copper); color: var(--pk-bg); }
        .lp-button:focus-visible { outline: 2px solid var(--pk-accent); outline-offset: 3px; }
        .lp-button:disabled { cursor: progress; opacity: 0.7; }
        @media (max-width: 760px) {
          .lp-root { align-items: flex-end; }
          .lp-map { top: 4rem; right: 50%; width: 118%; max-width: 560px; transform: translateX(50%); }
        }
        @media (prefers-reduced-motion: reduce) { .lp-trail { animation: none; } }
      `}</style>

      <SitePlan inHole={inHole} />

      <div className="lp-text">
        <div aria-live="polite">
          <p style={{ color: "var(--pk-accent)", fontSize: "var(--text-meta)", marginBottom: "1rem" }}>
            {crashed ? "Page error" : "Error 404"}
          </p>
          <h1 style={{ fontSize: "clamp(2.25rem, 5vw, 3.5rem)", fontWeight: 300, lineHeight: 1.1, letterSpacing: "-0.02em", textWrap: "balance" }}>
            {inHole ? "Oops, fell into a rabbit hole" : "Oops, a bit lost"}
          </h1>
          <p style={{ marginTop: "1.25rem", fontSize: "var(--text-body)", lineHeight: "var(--leading-body)" }}>{text}</p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "2rem" }}>
          {crashed && (
            <button type="button" className="lp-button lp-main" onClick={() => window.location.reload()}>
              Try again
            </button>
          )}
          {!stuck && !crashed && (
            <>
              <Link href="/" className="lp-button lp-main">Take me home</Link>
              <Link href="/#work" className="lp-button">See the work</Link>
            </>
          )}
          {/* Full page loads after a crash, so nothing broken is carried over. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          {!stuck && crashed && <a href="/" className="lp-button">Take me home</a>}
          {stuck && !crashed && (
            <button
              type="button"
              className="lp-button lp-main"
              disabled={home === "checking"}
              onClick={() => {
                setHome("checking");
                check();
              }}
            >
              {home === "checking" ? "Checking…" : "Check again"}
            </button>
          )}
          {stuck && (
            <a href="mailto:Petrina.kinzel@gmail.com" className="lp-button">Email Petrina</a>
          )}
        </div>

        {reference && (
          <p style={{ marginTop: "1.5rem", color: "var(--pk-muted)", fontSize: "var(--text-meta)" }}>
            Reference: {reference}
          </p>
        )}
      </div>
    </main>
  );
}

/** One contour line: an ellipse with a slow wobble, like a surveyed landform. */
function contour(level: number) {
  const size = 1 - level / 10;
  const points = Array.from({ length: 120 }, (_, i) => {
    const angle = (i / 120) * Math.PI * 2;
    const wobble = 1 + size * (0.09 * Math.sin(angle * 3 + level * 0.25) + 0.05 * Math.sin(angle * 5 + 1));
    const x = 330 + level * 6 + Math.cos(angle) * 270 * size * wobble;
    const y = 250 + level * 9 + Math.sin(angle) * 190 * size * wobble;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}
const CONTOURS = Array.from({ length: 9 }, (_, level) => contour(level));

/** A site plan with the visitor's trail: around the hill to home, or down the hole. */
function SitePlan({ inHole }: { inHole: boolean }) {
  const trail = inHole
    ? "M40 430C120 380 90 270 190 280S250 420 350 400 480 290 400 270 340 310 384 330"
    : "M40 430C120 380 60 250 170 240S230 400 310 370 260 180 380 170 470 270 548 96";
  const [endX, endY] = inHole ? [384, 330] : [548, 96];
  return (
    <svg className="lp-map" viewBox="0 0 640 480" fill="none" aria-hidden="true">
      {CONTOURS.map((d, level) => (
        <path key={level} d={d} stroke="var(--pk-accent)" strokeOpacity={inHole ? 0.12 + level * 0.06 : 0.3 - level * 0.015} />
      ))}
      {inHole && <ellipse cx="384" cy="331" rx="30" ry="21" fill="#05070b" stroke="var(--pk-accent)" strokeOpacity="0.7" />}
      <path key={trail} className="lp-trail" d={trail} pathLength={1} stroke="var(--pk-copper)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="40" cy="430" r="5" fill="var(--pk-copper)" />
      {!inHole && (
        <g transform={`translate(${endX} ${endY})`}>
          <circle r="22" fill="var(--pk-copper)" />
          <path d="M-9 0 0-8 9 0M-6-2V8H6V-2" stroke="var(--pk-bg)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}
