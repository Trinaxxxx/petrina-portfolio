"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { ForeshoreScene, FrameRate } from "@/lib/foreshore/scene";
import { OVERLAYS, VIEWPOINTS, type OverlayId, type ViewpointId } from "@/lib/foreshore/views";

type Phase = "idle" | "loading" | "live" | "error";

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


const group: React.CSSProperties = { ...chip, padding: "4px", display: "flex", gap: "2px", pointerEvents: "auto" };

const iconButton: React.CSSProperties = {
  ...chip,
  width: "44px",
  height: "44px",
  padding: 0,
  border: 0,
  display: "grid",
  placeItems: "center",
  color: "var(--pk-text)",
  cursor: "pointer",
  pointerEvents: "auto",
};

function Icon({ path }: { path: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className="fv-choice tap-target"
      aria-pressed={active}
      onClick={onClick}
      style={{
        border: 0,
        borderRadius: "2px",
        cursor: "pointer",
        background: active ? "var(--pk-copper)" : "transparent",
        color: active ? "var(--pk-bg)" : "var(--pk-text)",
      }}
    >
      {children}
    </button>
  );
}

/** Live performance figures. The average covers the last ten seconds. */
function Performance({ rates }: { rates: FrameRate[] }) {
  const now = rates[rates.length - 1];
  if (!now) return <p>Measuring…</p>;
  const average = rates.reduce((sum, rate) => sum + rate.fps, 0) / rates.length;
  const rows = [
    ["Frames per second", Math.round(now.fps)],
    [`Average, last ${rates.length} s`, Math.round(average)],
    ["Sharpness", `${Math.round(now.sharpness * 100)}%`],
    ["Grass", `${Math.round(now.grass * 100)}%`],
    ["Triangles", now.triangles.toLocaleString("en-AU")],
    ["Draw calls", now.drawCalls],
  ];
  return (
    <dl style={{ display: "grid", gridTemplateColumns: "auto auto", gap: "0.2rem 1.25rem", margin: 0, lineHeight: 1.5 }}>
      {rows.map(([label, value]) => (
        <div key={label} style={{ display: "contents" }}>
          <dt>{label}</dt>
          <dd style={{ margin: 0, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Makes everything on the page except `keep` unreachable. Returns an undo. */
function isolate(keep: HTMLElement) {
  const quieted: HTMLElement[] = [];
  for (let el: HTMLElement = keep; el.parentElement && el !== document.body; el = el.parentElement) {
    for (const sibling of el.parentElement.children) {
      if (sibling === el || !(sibling instanceof HTMLElement) || sibling.inert) continue;
      sibling.inert = true;
      quieted.push(sibling);
    }
  }
  const root = document.documentElement;
  const { overflow, scrollbarGutter } = root.style;
  root.style.overflow = "hidden";
  // Fixed elements can't cover a reserved gutter, so release it while full screen.
  root.style.scrollbarGutter = "auto";
  return () => {
    root.style.overflow = overflow;
    root.style.scrollbarGutter = scrollbarGutter;
    quieted.forEach((el) => (el.inert = false));
  };
}

const onTouchDevice = () => matchMedia("(pointer: coarse)").matches;

// 3D viewer that fills the screen below the 60px nav, less a strip that shows the page continues. The page
// opens on a still image; the 3D scene is only downloaded when the visitor asks for it.
//
// On phones and tablets the scene only ever runs full screen with the page locked behind it, so a swipe can
// never scroll out of it. It covers the page itself instead of using the browser's own full screen, which
// iPhones do not offer and iPads leave on a downward swipe. With a mouse it runs in the page, where a plain
// scroll moves the page, and full screen is a button.
export default function ForeshoreViewer() {
  const rootRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [attempt, setAttempt] = useState(0);
  const [split, setSplit] = useState(0.5);
  const [rates, setRates] = useState<FrameRate[]>([]);
  const [full, setFull] = useState(false);
  const [viewpoint, setViewpoint] = useState<ViewpointId>("clifftop");
  const [overlay, setOverlay] = useState<OverlayId>("none");
  const [preparing, setPreparing] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [moved, setMoved] = useState(false);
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
      scene = createForeshoreScene(host, {
        split: 0.5,
        onContextLost: () => fail(),
        onFrameRate: (rate) => setRates((last) => [...last.slice(-9), rate]),
        onMove: () => setMoved(true),
      });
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

  const live = phase === "live";

  // While full screen, the page behind is locked, and the Back button or Escape closes the viewer.
  useEffect(() => {
    if (!full) return;
    const release = isolate(rootRef.current!);
    const close = () => {
      setFull(false);
      if (!onTouchDevice()) return;
      // Touch devices never run the scene inside the page, so this frees it.
      setAttempt(0);
      setPhase("idle");
      requestAnimationFrame(() => startRef.current?.focus({ preventScroll: true }));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") window.history.back();
    };
    window.addEventListener("popstate", close);
    window.addEventListener("keydown", onKey);
    return () => {
      release();
      window.removeEventListener("popstate", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);

  useEffect(() => {
    if (live) sceneRef.current?.setWheelZooms(full);
  }, [live, full]);

  const enterFull = () => {
    if (full) return;
    window.history.pushState(null, "");
    setFull(true);
  };
  const leaveFull = () => window.history.back();

  const start = () => {
    setRates([]);
    setViewpoint("clifftop");
    setOverlay("none");
    setPreparing(false);
    setMoved(false);
    setPhase("loading");
    setAttempt((n) => n + 1);
    if (onTouchDevice()) enterFull();
  };

  const chooseOverlay = async (id: OverlayId) => {
    setOverlay(id);
    setPreparing(id !== "none");
    await sceneRef.current?.setOverlay(id);
    setPreparing(false);
  };
  const chooseViewpoint = (id: ViewpointId) => {
    setViewpoint(id);
    sceneRef.current?.setViewpoint(id);
    // Overlays are read from above, so they belong to the aerial view.
    if (id !== "aerial" && overlay !== "none") chooseOverlay("none");
  };
  const { key: legend, note } = OVERLAYS.find((item) => item.id === overlay)!;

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
    <section className="fv-frame" style={{ background: "var(--pk-bg)" }}>
      <style>{`
        .fv-frame { height: calc(100vh - 60px - 4.5rem); height: calc(100svh - 60px - 4.5rem); min-height: 420px; }
        .fv-root { position: relative; height: 100%; overflow: hidden; background: var(--pk-bg); }
        .fv-full { position: fixed; inset: 0; z-index: 1000; height: auto; overscroll-behavior: none; }
        .fv-full, .fv-full * { touch-action: none !important; }
        .fv-stage { cursor: grab; touch-action: pan-y; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
        .fv-stage:active { cursor: grabbing; }
        .fv-stage:focus-visible { outline: 2px solid var(--pk-accent); outline-offset: -4px; }
        .fv-cover { transition: opacity var(--dur-slow) var(--ease-out-quart), visibility var(--dur-slow); }
        .fv-scrim { background: linear-gradient(to top, rgba(16,20,30,0.94) 0%, rgba(16,20,30,0.72) 32%, rgba(16,20,30,0) 68%); }
        .fv-handle { cursor: ew-resize; touch-action: none; }
        .fv-handle:focus-visible, .fv-choice:focus-visible, .fv-icon:focus-visible { outline: 2px solid var(--pk-accent); outline-offset: 3px; }
        .fv-choice { padding: 0.6rem 0.9rem; white-space: nowrap; }
        .fv-bar { display: flex; flex-wrap: wrap; justify-content: center; align-items: end; gap: 0.5rem; }
        .fv-wide { flex-basis: 100%; display: flex; justify-content: center; }
        .fv-legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.25rem 1rem; list-style: none; padding: 0; margin: 0; }
        @media (max-width: 760px) {
          /* The text stacks taller here, so the shade has to reach further up. */
          .fv-scrim { background: linear-gradient(to top, rgba(16,20,30,0.95) 0%, rgba(16,20,30,0.82) 50%, rgba(16,20,30,0.6) 74%, rgba(16,20,30,0) 100%); }
          .fv-choice { padding: 0.6rem 0.55rem; }
        }
        /* Phones on their side: the legend moves to the left edge, clear of the site and the divider handle. */
        @media (pointer: coarse) and (max-height: 480px) {
          .fv-key { position: fixed; top: 3.5rem; left: 4.25rem; }
          .fv-legend { flex-direction: column; }
          .fv-key p { max-width: 14ch; }
        }
        .fv-touch { display: none; }
        @media (pointer: coarse) {
          .fv-touch { display: inline; }
          .fv-mouse { display: none; }
        }
        @media (prefers-reduced-motion: reduce) { .fv-cover { transition: none; } }
      `}</style>

      <div ref={rootRef} className={full ? "fv-root fv-full" : "fv-root"} {...(full && { role: "dialog", "aria-modal": true, "aria-label": "3D viewer" })}>
      <div
        ref={hostRef}
        className="fv-stage"
        role="application"
        aria-label="3D view of a coastal headland above a surf beach, before and after a set of timber stairs. Use the arrow keys to look around, and plus or minus to zoom."
        tabIndex={live ? 0 : -1}
        style={{ position: "absolute", inset: 0 }}
      />

      <div
        className="fv-cover"
        inert={live}
        style={{ position: "absolute", inset: 0, opacity: live ? 0 : 1, visibility: live ? "hidden" : "visible" }}
      >
        <Image
          src="/projects/foreshore-stairs-cover.jpg"
          alt="A surf beach seen from the clifftop, split down the middle: a rocky, grassy slope with no path on the left, timber stairs down through coastal heath on the right"
          fill
          preload
          sizes="100vw"
          style={{ objectFit: "cover" }}
        />
        <div
          aria-hidden="true"
          className="fv-scrim"
          style={{ position: "absolute", inset: 0 }}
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
            Beach stairs, before and after
          </h1>
          <p style={{ maxWidth: "46ch", fontSize: "var(--text-body)", lineHeight: "var(--leading-body)", marginBottom: "1.5rem" }}>
            A coastal slope before and after a new timber stair. Drag the line to compare, or look around in 3D. A self-initiated concept inspired by Bells Beach, Victoria.
          </p>
          <button
            ref={startRef}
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
                  [onLeft ? "left" : "right"]: onLeft ? "clamp(1rem, 3vw, 2rem)" : "calc(clamp(1rem, 3vw, 2rem) + 52px)",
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
            {!moved && overlay === "none" && (
              <div className="fv-wide">
                <p style={chip}>
                  <span className="fv-mouse">{full ? "Drag to look, scroll to zoom" : "Drag to look, Ctrl + scroll to zoom"}</span>
                  <span className="fv-touch">Swipe to look, pinch to zoom</span>
                </p>
              </div>
            )}
            {overlay !== "none" && (
              <div className="fv-wide fv-key">
                <div role="status" style={{ ...chip, maxWidth: "46rem", textAlign: "center", lineHeight: 1.5 }}>
                  {preparing ? (
                    "Measuring the site…"
                  ) : (
                    <>
                      <ul className="fv-legend">
                        {legend.map((item) => (
                          <li key={item.label} style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                            <span
                              aria-hidden="true"
                              style={{ width: "12px", height: "12px", borderRadius: "2px", background: item.colour, boxShadow: "0 0 0 1px rgba(247,239,237,0.35)" }}
                            />
                            {item.label}
                          </li>
                        ))}
                      </ul>
                      {note && <p>{note}</p>}
                    </>
                  )}
                </div>
              </div>
            )}
            {viewpoint === "aerial" && (
              <div className="fv-wide">
                <div role="group" aria-label="Landscape overlay" style={group}>
                  {OVERLAYS.map((item) => (
                    <Choice key={item.id} active={overlay === item.id} onClick={() => chooseOverlay(item.id)}>
                      {item.label}
                    </Choice>
                  ))}
                </div>
              </div>
            )}
            <div role="group" aria-label="Camera position" style={group}>
              {VIEWPOINTS.map((view) => (
                <Choice key={view.id} active={viewpoint === view.id} onClick={() => chooseViewpoint(view.id)}>
                  {view.label}
                </Choice>
              ))}
            </div>
            <div role="group" aria-label="Existing or proposed" style={group}>
              {VIEWS.map((view) => (
                <Choice key={view.label} active={Math.abs(split - view.split) < 0.02} onClick={() => slideTo(view.split)}>
                  {view.label}
                </Choice>
              ))}
            </div>
          </div>
        </>
      )}

      {(live || full) && (
        <div
          style={{
            position: "absolute",
            top: "0.75rem",
            right: "clamp(1rem, 3vw, 2rem)",
            display: "grid",
            justifyItems: "end",
            gap: "0.5rem",
            pointerEvents: "none",
            fontSize: "var(--text-meta)",
          }}
        >
          <button
            type="button"
            className="fv-icon"
            aria-label={full ? "Close full screen" : "Open full screen"}
            title={full ? "Close full screen" : "Open full screen"}
            onClick={full ? leaveFull : enterFull}
            style={iconButton}
          >
            <Icon path={full ? "M3 3l12 12M15 3 3 15" : "M2 6.5V2h4.5M11.5 2H16v4.5M16 11.5V16h-4.5M6.5 16H2v-4.5"} />
          </button>
          {live && (
            <button
              type="button"
              className="fv-icon"
              aria-label="Performance figures"
              title="Performance figures"
              aria-expanded={showStats}
              onClick={() => setShowStats((on) => !on)}
              style={iconButton}
            >
              <Icon path="M2 16V9M6.7 16V4M11.3 16v-5M16 16V2" />
            </button>
          )}
          {live && showStats && (
            <div style={chip}>
              <Performance rates={rates} />
            </div>
          )}
        </div>
      )}
      </div>
    </section>
  );
}
