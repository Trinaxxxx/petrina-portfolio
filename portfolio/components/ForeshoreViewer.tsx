"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { ForeshoreScene } from "@/lib/foreshore/scene";

type Phase = "idle" | "loading" | "live" | "error";

const CREDITS = [
  {
    title: "Alexander palm",
    href: "https://sketchfab.com/3d-models/realistic-hd-alexander-palm-1630-99f418931b1c4d8582a11e5854692e02",
    author: "PlantCatalog",
  },
  {
    title: "Cabbage tree 16/50",
    href: "https://sketchfab.com/3d-models/realistic-hd-cabbage-tree-1650-0cb76343d2ab4c32ad2b3a8e466b3bf4",
    author: "PlantCatalog",
  },
  {
    title: "Cabbage tree 47/50",
    href: "https://sketchfab.com/3d-models/realistic-hd-cabbage-tree-4750-2e641d5c51d84a558a6b3a995786fdc2",
    author: "PlantCatalog",
  },
  {
    title: "Low Poly Shrub",
    href: "https://sketchfab.com/3d-models/low-poly-shrub-small-texture-6e16ec47d7c246a69efffb9e857165ed",
    author: "Natural_Disbuster",
  },
];

// Share of the width that shows the existing site.
const VIEWS = [
  { label: "Existing", split: 1 },
  { label: "Compare", split: 0.5 },
  { label: "Proposed", split: 0 },
];

const chip: React.CSSProperties = {
  background: "rgba(16,20,30,0.78)",
  padding: "0.5rem 0.8rem",
  borderRadius: "2px",
};
const linkStyle: React.CSSProperties = { color: "var(--pk-copper)", textUnderlineOffset: "3px" };

// 3D viewer that fills the screen below the 60px nav, less a strip that shows the page continues. The page
// opens on a still image; Three.js and the models are only downloaded when the visitor asks for them.
// A plain scroll or vertical swipe always moves the page, so the viewer never traps the visitor.
export default function ForeshoreViewer() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [attempt, setAttempt] = useState(0);
  const [split, setSplit] = useState(0.5);
  const sceneRef = useRef<ForeshoreScene | null>(null);
  const slideRef = useRef(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!attempt || !host) return;
    let cancelled = false;
    let scene: ForeshoreScene | undefined;

    const fail = (error?: unknown) => {
      if (cancelled) return;
      if (error) console.error(error);
      scene?.dispose();
      setPhase("error");
    };

    (async () => {
      const { createForeshoreScene } = await import("@/lib/foreshore/scene");
      if (cancelled) return;
      scene = createForeshoreScene(host, { split: 0.5, onContextLost: () => fail() });
      await scene.ready;
      if (cancelled) return;
      sceneRef.current = scene;
      setSplit(0.5);
      setPhase("live");
      host.focus({ preventScroll: true });
    })().catch(fail);

    return () => {
      cancelled = true;
      cancelAnimationFrame(slideRef.current);
      sceneRef.current = null;
      scene?.dispose();
    };
  }, [attempt]);

  const start = () => {
    setPhase("loading");
    setAttempt((n) => n + 1);
  };
  const live = phase === "live";

  const moveTo = (value: number) => {
    const next = Math.max(0, Math.min(1, value));
    sceneRef.current?.setSplit(next);
    setSplit(next);
  };
  const jumpTo = (value: number) => {
    cancelAnimationFrame(slideRef.current);
    moveTo(value);
  };
  // Buttons slide the divider across, so the change is easy to follow.
  const slideTo = (target: number) => {
    cancelAnimationFrame(slideRef.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return moveTo(target);
    const from = split;
    let began = 0;
    const step = (now: number) => {
      began ||= now;
      const t = Math.min(1, (now - began) / 900);
      moveTo(from + (target - from) * (1 - (1 - t) ** 4));
      if (t < 1) slideRef.current = requestAnimationFrame(step);
    };
    slideRef.current = requestAnimationFrame(step);
  };
  const dragDivider = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = hostRef.current!.getBoundingClientRect();
    jumpTo((e.clientX - box.left) / box.width);
  };
  const DIVIDER_KEYS: Record<string, number> = {
    ArrowLeft: split - 0.05,
    ArrowRight: split + 0.05,
    Home: 0,
    End: 1,
  };

  return (
    <section className="fv-root" style={{ position: "relative", overflow: "hidden", background: "var(--pk-bg)" }}>
      <style>{`
        .fv-root { height: calc(100vh - 60px - 4.5rem); height: calc(100svh - 60px - 4.5rem); min-height: 420px; }
        .fv-stage { cursor: grab; touch-action: pan-y; }
        .fv-stage:active { cursor: grabbing; }
        .fv-stage:focus-visible { outline: 2px solid var(--pk-accent); outline-offset: -4px; }
        .fv-cover { transition: opacity var(--dur-slow) var(--ease-out-quart), visibility var(--dur-slow); }
        .fv-handle { cursor: ew-resize; touch-action: none; }
        .fv-handle:focus-visible, .fv-view:focus-visible { outline: 2px solid var(--pk-accent); outline-offset: 3px; }
        .fv-bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; gap: 0.5rem; }
        .fv-credits { justify-self: end; }
        @media (max-width: 760px) {
          .fv-bar { grid-template-columns: 1fr auto; }
          .fv-views { grid-column: 1 / -1; grid-row: 1; justify-self: center; }
          .fv-bar:has(.fv-credits[open]) .fv-hint { display: none; }
          .fv-credits { grid-column: 2; }
        }
        .fv-credits summary { cursor: pointer; list-style: none; }
        .fv-credits summary::-webkit-details-marker { display: none; }
        .fv-touch { display: none; }
        @media (pointer: coarse) {
          .fv-touch { display: inline; }
          .fv-mouse { display: none; }
        }
        @media (prefers-reduced-motion: reduce) { .fv-cover { transition: none; } }
      `}</style>

      <div
        ref={hostRef}
        className="fv-stage"
        role="application"
        aria-label="3D view of a coastal creek crossing, before and after a footbridge. Use the arrow keys to look around, and plus or minus to zoom."
        tabIndex={live ? 0 : -1}
        style={{ position: "absolute", inset: 0 }}
      />

      <div
        className="fv-cover"
        inert={live}
        style={{ position: "absolute", inset: 0, opacity: live ? 0 : 1, visibility: live ? "hidden" : "visible" }}
      >
        <Image
          src="/projects/foreshore-footbridge.jpg"
          alt="A coastal creek crossing split down the middle: eroded banks and loose planks on the left, a timber footbridge, palms and restored grass on the right"
          fill
          preload
          sizes="100vw"
          style={{ objectFit: "cover" }}
        />
        <div
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(16,20,30,0.94) 0%, rgba(16,20,30,0.72) 32%, rgba(16,20,30,0) 68%)" }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            padding: "0 clamp(1.25rem, 4vw, 3rem) clamp(2rem, 6vh, 4rem)",
          }}
        >
          <h1 style={{ fontSize: "var(--text-h2)", fontWeight: 300, marginBottom: "0.75rem" }}>
            Coastal footbridge, before and after
          </h1>
          <p style={{ maxWidth: "46ch", fontSize: "var(--text-body)", lineHeight: "var(--leading-body)", marginBottom: "1.5rem" }}>
            A worn creek crossing, and a proposal to bridge and replant it. Look around in 3D and drag the line to compare. Self-initiated concept, fictional site.
          </p>
          <button
            type="button"
            onClick={start}
            disabled={phase === "loading"}
            className="tap-target"
            style={{
              background: "var(--pk-copper)",
              color: "var(--pk-bg)",
              border: 0,
              borderRadius: "2px",
              padding: "0.8rem 1.5rem",
              fontSize: "14px",
              fontWeight: 500,
              cursor: phase === "loading" ? "progress" : "pointer",
            }}
          >
            {phase === "loading" ? "Loading scene…" : phase === "error" ? "Try again" : "Explore in 3D"}
          </button>
          <p role="status" style={{ minHeight: "1.5em", marginTop: "0.75rem", fontSize: "var(--text-meta)" }}>
            {phase === "error" && "The 3D scene could not run on this device or connection."}
          </p>
        </div>
      </div>

      {live && (
        <>
          {VIEWS.filter((view) => view.split !== 0.5).map((view) => {
            const onLeft = view.split === 1;
            return (
              <p
                key={view.label}
                aria-hidden="true"
                style={{
                  ...chip,
                  position: "absolute",
                  top: "1rem",
                  [onLeft ? "left" : "right"]: "clamp(1rem, 3vw, 2rem)",
                  fontSize: "var(--text-meta)",
                  pointerEvents: "none",
                  opacity: (onLeft ? split : 1 - split) > 0.3 ? 1 : 0,
                  transition: "opacity var(--dur-fast) linear",
                }}
              >
                {view.label}
              </p>
            );
          })}

          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${split * 100}%`,
              width: "2px",
              marginLeft: "-1px",
              background: "var(--pk-copper)",
              pointerEvents: "none",
              opacity: split > 0 && split < 1 ? 1 : 0,
            }}
          />
          <div
            className="fv-handle"
            role="slider"
            tabIndex={0}
            aria-label="Compare existing and proposed"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(split * 100)}
            aria-valuetext={`${Math.round(split * 100)}% existing, ${Math.round((1 - split) * 100)}% proposed`}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={dragDivider}
            onKeyDown={(e) => {
              if (!(e.key in DIVIDER_KEYS)) return;
              e.preventDefault();
              jumpTo(DIVIDER_KEYS[e.key]);
            }}
            style={{
              position: "absolute",
              top: "50%",
              left: `clamp(30px, ${split * 100}%, calc(100% - 30px))`,
              width: "48px",
              height: "48px",
              transform: "translate(-50%, -50%)",
              borderRadius: "50%",
              background: "var(--pk-copper)",
              color: "var(--pk-bg)",
              display: "grid",
              placeItems: "center",
              userSelect: "none",
            }}
          >
            <svg width="24" height="14" viewBox="0 0 24 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 1 1 7l6 6M17 1l6 6-6 6" />
            </svg>
          </div>

          <div
            className="fv-bar"
            style={{
              position: "absolute",
              left: "clamp(1rem, 3vw, 2rem)",
              right: "clamp(1rem, 3vw, 2rem)",
              bottom: "clamp(1rem, 3vh, 1.75rem)",
              pointerEvents: "none",
              fontSize: "var(--text-meta)",
            }}
          >
            <p className="fv-hint" style={{ ...chip, justifySelf: "start" }}>
              <span className="fv-mouse">Drag to look, Ctrl + scroll to zoom</span>
              <span className="fv-touch">Swipe to look, pinch to zoom</span>
            </p>
            <div
              className="fv-views"
              role="group"
              aria-label="Choose a view"
              style={{ ...chip, padding: "4px", display: "flex", gap: "4px", pointerEvents: "auto" }}
            >
              {VIEWS.map((view) => {
                const active = Math.abs(split - view.split) < 0.02;
                return (
                  <button
                    key={view.label}
                    type="button"
                    className="fv-view tap-target"
                    aria-pressed={active}
                    onClick={() => slideTo(view.split)}
                    style={{
                      border: 0,
                      borderRadius: "2px",
                      padding: "0.6rem 1rem",
                      cursor: "pointer",
                      background: active ? "var(--pk-copper)" : "transparent",
                      color: active ? "var(--pk-bg)" : "var(--pk-text)",
                    }}
                  >
                    {view.label}
                  </button>
                );
              })}
            </div>
            <details className="fv-credits" style={{ ...chip, pointerEvents: "auto", maxWidth: "340px" }}>
              <summary>Model credits</summary>
              <ul style={{ listStyle: "none", margin: "0.5rem 0 0", padding: 0, lineHeight: 1.6 }}>
                {CREDITS.map((c) => (
                  <li key={c.href}>
                    <a href={c.href} target="_blank" rel="noopener noreferrer" style={linkStyle}>{c.title}</a> by {c.author}
                  </li>
                ))}
                <li>
                  Simplified for the web.{" "}
                  <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" style={linkStyle}>CC BY 4.0</a>
                </li>
              </ul>
            </details>
          </div>
        </>
      )}
    </section>
  );
}
