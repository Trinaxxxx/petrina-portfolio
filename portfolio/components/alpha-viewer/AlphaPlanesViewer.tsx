"use client";

// Alpha Planes 3D viewer shell. Shows a poster until the visitor asks for the
// viewer, then loads three.js and the engine on demand. Phones and touch
// tablets get it full screen, so orbiting never fights page scroll or the
// breakdowns swipe strip.
//
//   mode "full"     case study: model toggle, LOD, explode, unit count, HUD
//   mode "compare"  breakdowns: model toggle and triangles per unit only

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import type { AlphaViewerEngine } from "./engine";
import {
  HEAVY_MOBILE_CAP,
  UNIT_COUNTS,
  type AlphaPlanesModelUrls,
  type Lod,
  type PartName,
  type Variant,
  type ViewerState,
  type ViewerStats,
} from "./types";

type Props = {
  mode: "full" | "compare";
  models: AlphaPlanesModelUrls;
  poster: string;
  posterAlt: string;
  /** CSS aspect-ratio of the inline viewer, e.g. "16/10". */
  aspect?: string;
  /** Fixed poster height instead of an aspect ratio (breakdowns mobile hero). */
  height?: string;
  /** Compare mode: link to the full viewer. */
  fullViewerHref?: string;
};

const PARTS: PartName[] = ["Top", "Side", "Middle", "Front"];
const MAX_COUNT = UNIT_COUNTS[UNIT_COUNTS.length - 1];
const fmt = (n: number) => n.toLocaleString("en-GB");

export default function AlphaPlanesViewer({
  mode,
  models,
  poster,
  posterAlt,
  aspect = "16/10",
  height,
  fullViewerHref,
}: Props) {
  const [launched, setLaunched] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [heavyCap, setHeavyCap] = useState<number>(MAX_COUNT);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<ViewerStats | null>(null);
  const [state, setState] = useState<ViewerState>({ variant: "alpha", lod: 0, count: 1, exploded: false });

  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<AlphaViewerEngine | null>(null);
  const labelRefs = useRef<Partial<Record<PartName, HTMLDivElement | null>>>({});
  const launchRef = useRef<HTMLButtonElement>(null);
  const stateRef = useRef(state);
  const uid = useId();

  const standIn = state.variant === "heavy" ? !models.heavy[state.lod] : !models.alpha;
  const anyStandIn = !models.alpha || models.heavy.some((u) => !u);
  const heavyLabel = models.heavy.some(Boolean) ? "Revit model" : "Detailed geometry";

  function launch() {
    const small = window.matchMedia("(max-width: 767px)").matches;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    setHeavyCap(small || touch ? HEAVY_MOBILE_CAP : MAX_COUNT);
    // Phones and touch tablets get full screen, so dragging the model never
    // traps page scroll or the breakdowns swipe strip.
    setFullscreen(small || (touch && window.matchMedia("(max-width: 1366px)").matches));
    setError(null);
    setLaunched(true);
  }

  const close = useCallback(() => {
    setLaunched(false);
    setFullscreen(false);
    setStats(null);
    requestAnimationFrame(() => launchRef.current?.focus());
  }, []);

  // Create the engine once the stage is mounted; dispose on close/unmount.
  useEffect(() => {
    if (!launched || !hostRef.current) return;
    let cancelled = false;
    const host = hostRef.current;
    import("./engine")
      .then(({ AlphaViewerEngine }) => {
        if (cancelled) return;
        const engine = new AlphaViewerEngine({
          container: host,
          models,
          maxCount: mode === "full" ? MAX_COUNT : 1,
          labelEls: labelRefs.current,
          onStats: setStats,
          onLoading: setLoading,
          onError: setError,
        });
        engineRef.current = engine;
        engine.setState(stateRef.current);
      })
      .catch(() => !cancelled && setError("The 3D viewer couldn't start on this device."));
    return () => {
      cancelled = true;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
    // Recreate only when launched toggles; state flows through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launched]);

  useEffect(() => {
    stateRef.current = state;
    engineRef.current?.setState(state);
  }, [state]);

  // Full-screen overlay: lock page scroll, close on Escape.
  useEffect(() => {
    if (!fullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen, close]);

  const update = (patch: Partial<ViewerState>) =>
    setState((s) => {
      const next = { ...s, ...patch };
      if (next.variant === "heavy") {
        next.exploded = false;
        next.count = Math.min(next.count, heavyCap);
      }
      return next;
    });

  // ── Poster ──────────────────────────────────────────────────────────────────
  if (!launched) {
    return (
      <div
        style={{
          position: "relative",
          aspectRatio: height ? undefined : aspect,
          height,
          width: "100%",
          background: "var(--pk-bg3)",
          border: "0.5px solid var(--pk-border)",
          overflow: "hidden",
        }}
      >
        <Image src={poster} alt={posterAlt} fill sizes="(max-width: 768px) 100vw, 1200px" style={{ objectFit: "cover", opacity: 0.85 }} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.6rem",
            background: "linear-gradient(180deg, rgba(16,20,30,0.15) 0%, rgba(16,20,30,0.55) 100%)",
          }}
        >
          <button
            ref={launchRef}
            type="button"
            onClick={launch}
            className="apv-launch"
            style={{
              fontFamily: "var(--pk-mono)",
              fontSize: "12px",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              background: "var(--pk-copper)",
              color: "var(--pk-bg)",
              border: "none",
              padding: "0.85rem 1.4rem",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.6rem",
            }}
          >
            <CubeIcon />
            {mode === "full" ? "Launch 3D viewer" : "Compare in 3D"}
          </button>
          {error && (
            <span role="alert" style={{ fontFamily: "var(--pk-mono)", fontSize: "11px", color: "var(--pk-text)" }}>
              {error}
            </span>
          )}
        </div>
        <style>{`.apv-launch:hover { filter: brightness(0.92); } .apv-launch:focus-visible { outline: 2px solid var(--pk-accent); outline-offset: 3px; }`}</style>
      </div>
    );
  }

  // ── Viewer ──────────────────────────────────────────────────────────────────
  const shell: React.CSSProperties = fullscreen
    ? { position: "fixed", inset: 0, zIndex: 200, background: "var(--pk-bg)", display: "flex", flexDirection: "column" }
    : { position: "relative", width: "100%", border: "0.5px solid var(--pk-border)", background: "var(--pk-bg2)" };

  return (
    <div
      style={shell}
      role={fullscreen ? "dialog" : "region"}
      aria-modal={fullscreen || undefined}
      aria-label="Alpha Planes 3D viewer"
    >
      <style>{`
        .apv-seg { display: inline-flex; border: 0.5px solid var(--pk-border-accent); }
        .apv-seg button, .apv-btn {
          font-family: var(--pk-mono); font-size: 11px; letter-spacing: 0.04em;
          background: transparent; color: var(--pk-text); border: none; padding: 0.5rem 0.75rem;
          cursor: pointer; white-space: nowrap; transition: background 0.15s, color 0.15s;
        }
        .apv-seg button + button { border-left: 0.5px solid var(--pk-border-accent); }
        .apv-seg button[aria-pressed="true"] { background: var(--pk-accent); color: var(--pk-bg); }
        .apv-seg button:not([aria-pressed="true"]):not(:disabled):hover, .apv-btn:not([aria-pressed="true"]):not(:disabled):hover { background: var(--pk-bg3); }
        .apv-seg button:disabled, .apv-btn:disabled { opacity: 0.35; cursor: not-allowed; }
        .apv-btn { border: 0.5px solid var(--pk-border-accent); }
        .apv-btn[aria-pressed="true"] { background: var(--pk-accent); color: var(--pk-bg); }
        .apv-seg button:focus-visible, .apv-btn:focus-visible, .apv-link:focus-visible { outline: 2px solid var(--pk-accent); outline-offset: 2px; }
        .apv-label { position: absolute; left: 0; top: 0; pointer-events: none; opacity: 0; will-change: transform;
          font-family: var(--pk-mono); font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase;
          color: var(--pk-heading); background: rgba(16,20,30,0.82); border: 0.5px solid var(--pk-border-accent);
          padding: 3px 7px; white-space: nowrap; }
        .apv-group { display: flex; flex-direction: column; gap: 0.35rem; }
        .apv-cap { font-family: var(--pk-mono); font-size: 9px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--pk-muted); }
      `}</style>

      {/* Stage */}
      <div
        data-apv="stage"
        style={{
          position: "relative",
          flex: fullscreen ? 1 : undefined,
          aspectRatio: fullscreen ? undefined : aspect,
          minHeight: 0,
          overflow: "hidden",
        }}
      >
        <div
          ref={hostRef}
          role="img"
          aria-label={`${state.variant === "heavy" ? heavyLabel : "Alpha Planes"} rack, ${fmt(state.count)} ${state.count === 1 ? "unit" : "units"}. Drag to orbit, scroll or pinch to zoom.`}
          style={{ position: "absolute", inset: 0, cursor: "grab" }}
        />

        {PARTS.map((p) => (
          <div key={p} ref={(el) => { labelRefs.current[p] = el; }} className="apv-label" aria-hidden="true">
            {p}
          </div>
        ))}

        {/* HUD */}
        <div
          data-apv="overlay"
          aria-live="polite"
          style={{
            position: "absolute",
            // Full screen on a phone: keep the top clear for the tag and Close,
            // and the middle clear for the rack.
            ...(fullscreen ? { bottom: "0.75rem" } : { top: "0.75rem" }),
            left: "0.75rem",
            background: "rgba(16,20,30,0.78)",
            border: "0.5px solid var(--pk-border)",
            padding: mode === "full" ? (fullscreen ? "0.45rem 0.7rem" : "0.6rem 0.8rem") : "0.7rem 0.9rem",
            fontFamily: "var(--pk-mono)",
            pointerEvents: "none",
            minWidth: mode === "full" && !fullscreen ? "11rem" : undefined,
          }}
        >
          {mode === "full" && fullscreen ? (
            <div style={{ display: "flex", gap: "1rem" }}>
              <HudCell label="Triangles" value={stats ? fmt(stats.triangles) : "…"} strong />
              <HudCell label="Per unit" value={stats ? fmt(stats.trianglesPerUnit) : "…"} />
              <HudCell label="Draw calls" value={stats ? fmt(stats.drawCalls) : "…"} />
            </div>
          ) : mode === "full" ? (
            <>
              <HudRow label="Triangles" value={stats ? fmt(stats.triangles) : "…"} strong />
              <HudRow label="Per unit" value={stats ? fmt(stats.trianglesPerUnit) : "…"} />
              <HudRow label="Draw calls" value={stats ? fmt(stats.drawCalls) : "…"} />
            </>
          ) : (
            <>
              <div style={{ fontSize: "clamp(1.3rem, 3vw, 1.8rem)", color: "var(--pk-accent)", fontWeight: 300, lineHeight: 1 }}>
                {stats ? fmt(stats.trianglesPerUnit) : "…"}
              </div>
              <div className="apv-cap" style={{ marginTop: "0.35rem" }}>Triangles per unit</div>
            </>
          )}
        </div>

        {/* Stand-in tag + close */}
        <div
          data-apv="overlay"
          style={{
            position: "absolute",
            top: "0.75rem",
            right: "0.75rem",
            left: fullscreen ? "0.75rem" : undefined,
            display: "flex",
            gap: "0.5rem",
            alignItems: "center",
            justifyContent: fullscreen ? "space-between" : undefined,
          }}
        >
          {standIn && (
            <span
              title="Built in code from the baked texture atlas until the production GLB export is added. Counts are measured live."
              style={{
                fontFamily: "var(--pk-mono)",
                fontSize: "10px",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "var(--pk-accent)",
                border: "0.5px solid var(--pk-accent)",
                background: "rgba(16,20,30,0.78)",
                padding: "4px 8px",
              }}
            >
              Stand-in model
            </span>
          )}
          {fullscreen && (
            <button type="button" className="apv-btn" onClick={close} aria-label="Close 3D viewer" style={{ background: "rgba(16,20,30,0.85)", marginLeft: "auto" }}>
              ✕ Close
            </button>
          )}
        </div>

        {(loading || error) && (
          <div
            role={error ? "alert" : "status"}
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "var(--pk-mono)",
              fontSize: "12px",
              color: error ? "var(--pk-text)" : "var(--pk-muted)",
              background: "rgba(16,20,30,0.45)",
              pointerEvents: "none",
              padding: "1rem",
              textAlign: "center",
            }}
          >
            {error ?? "Loading model…"}
          </div>
        )}
      </div>

      {/* Controls */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: fullscreen ? "0.75rem 1rem" : "1rem 1.5rem",
          alignItems: "flex-end",
          padding: fullscreen ? "0.9rem 1rem calc(0.9rem + env(safe-area-inset-bottom))" : "1rem 1.1rem",
          borderTop: "0.5px solid var(--pk-border)",
          background: "var(--pk-bg2)",
        }}
      >
        <div className="apv-group">
          <span className="apv-cap" id={`${uid}-model`}>Model</span>
          <div className="apv-seg" role="group" aria-labelledby={`${uid}-model`}>
            {(["heavy", "alpha"] as Variant[]).map((v) => (
              <button key={v} type="button" aria-pressed={state.variant === v} onClick={() => update({ variant: v })}>
                {v === "heavy" ? heavyLabel : "Alpha Planes"}
              </button>
            ))}
          </div>
        </div>

        {mode === "full" && (
          <>
            <div className="apv-group">
              <span className="apv-cap" id={`${uid}-lod`}>Detail level</span>
              <div className="apv-seg" role="group" aria-labelledby={`${uid}-lod`}>
                {([0, 1, 2] as Lod[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={state.variant === "heavy" && state.lod === l}
                    disabled={state.variant !== "heavy"}
                    title={
                      state.variant !== "heavy"
                        ? "Detail levels apply to the Revit model; Alpha Planes is a single model"
                        : ["Near: full detail", "Mid: simplified, no bolts or perforations", "Far: blocking geometry"][l]
                    }
                    onClick={() => update({ lod: l })}
                  >
                    LOD{l}
                  </button>
                ))}
              </div>
            </div>

            <div className="apv-group">
              <span className="apv-cap" id={`${uid}-count`}>Units</span>
              <div className="apv-seg" role="group" aria-labelledby={`${uid}-count`}>
                {UNIT_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={state.count === n}
                    disabled={state.variant === "heavy" && n > heavyCap}
                    title={state.variant === "heavy" && n > heavyCap ? "Capped on this device for the detailed model" : undefined}
                    onClick={() => update({ count: n })}
                  >
                    {fmt(n)}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                type="button"
                className="apv-btn"
                aria-pressed={state.exploded}
                disabled={state.variant !== "alpha" || (stats !== null && !stats.explodable)}
                title={state.variant !== "alpha" ? "Explode shows the Alpha Planes model's four planes" : undefined}
                onClick={() => update({ exploded: !state.exploded })}
              >
                {state.exploded ? "Assemble" : "Explode planes"}
              </button>
              <button type="button" className="apv-btn" onClick={() => engineRef.current?.resetView()}>
                Reset view
              </button>
            </div>
          </>
        )}

        {mode === "compare" && fullViewerHref && (
          <a
            href={fullViewerHref}
            className="apv-link"
            style={{ marginLeft: "auto", fontFamily: "var(--pk-mono)", fontSize: "12px", color: "var(--pk-copper)", textDecoration: "none", letterSpacing: "0.06em", paddingBottom: "0.45rem" }}
          >
            Explore the full viewer →
          </a>
        )}
      </div>

      <p
        style={{
          margin: 0,
          padding: fullscreen ? "0 1rem 0.9rem" : "0 1.1rem 1rem",
          background: "var(--pk-bg2)",
          fontFamily: "var(--pk-mono)",
          fontSize: "10px",
          letterSpacing: "0.04em",
          color: "var(--pk-muted)",
          lineHeight: 1.6,
        }}
      >
        Drag to orbit, scroll or pinch to zoom.
        {anyStandIn && " Stand-in models are built in code from the baked texture atlas; counts are measured live."}
      </p>
    </div>
  );
}

function HudRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "1.25rem", alignItems: "baseline", lineHeight: 1.7 }}>
      <span style={{ fontSize: "9px", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--pk-muted)" }}>{label}</span>
      <span style={{ fontSize: strong ? "14px" : "12px", color: strong ? "var(--pk-accent)" : "var(--pk-text)", fontVariantNumeric: "tabular-nums" }}>
        {value}
      </span>
    </div>
  );
}

function HudCell({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <div style={{ fontSize: "8px", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--pk-muted)" }}>{label}</div>
      <div style={{ fontSize: "12px", color: strong ? "var(--pk-accent)" : "var(--pk-text)", fontVariantNumeric: "tabular-nums" }}>{value}</div>
    </div>
  );
}

function CubeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M12 2 3 7v10l9 5 9-5V7z" />
      <path d="m3 7 9 5 9-5M12 12v10" />
    </svg>
  );
}
