"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A sticky stacked-card deck of VR key moments. The active card is full-size and
 * centred; finished cards collapse into a fanned stack of thin slivers at the top
 * (each tilted slightly back), and the next card rises from the bottom. Scrolling
 * through the pinned section advances which card is active, a calm "sticky card"
 * scroll (the Framer pattern), built from stills.
 *
 * The component owns its own pinned scroll track: a tall track with a sticky,
 * viewport-tall stage. Scroll progress drives the stack, so the motion is entirely
 * user-driven, nothing auto-plays, which keeps it honoured under
 * prefers-reduced-motion.
 */
interface Props {
  /** Path prefix, e.g. "/projects/vr-frames/f-". */
  basePath: string;
  ext?: string;
  /** Zero-pad width of the frame index (f-001 → 3). */
  pad?: number;
  /** 1-based frame indices to use as the key moments, first to last. */
  keys: number[];
  /** Horizontal focal point for the cover-crop, 0 (left) … 1 (right). */
  focalX?: number;
  ariaLabel?: string;
  /** Short hint shown for 4s, then it fades. */
  hintText?: string;
  /** Applied to the outer scroll track (e.g. marginBottom). */
  style?: React.CSSProperties;
}

const VH_PER_CARD = 46; // vh of scroll it takes to advance one card

export default function VrFlipDeck({
  basePath,
  ext = ".webp",
  pad = 3,
  keys,
  focalX = 0.5,
  ariaLabel,
  hintText = "Scroll through the walkthrough",
  style,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<HTMLDivElement[]>([]);
  const posRef = useRef(0);
  const targetRef = useRef(0);
  const [hintOn, setHintOn] = useState(true);
  const N = keys.length;

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!track || !stage) return;

    let raf = 0;

    // Scroll progress through the pinned track → active card index (0 … N-1).
    const compute = () => {
      const total = track.offsetHeight - stage.offsetHeight;
      const scrolled = -track.getBoundingClientRect().top;
      const p = total > 0 ? Math.min(1, Math.max(0, scrolled / total)) : 0;
      targetRef.current = p * (N - 1);
    };

    const apply = () => {
      const pos = posRef.current;
      const Hs = stage.clientHeight || 1;
      const GAP = Math.max(24, Hs * 0.035); // sliver spacing of the top fan
      const baseY = -Hs * 0.04; // the active card sits a touch above centre
      cardRefs.current.forEach((c, i) => {
        if (!c) return;
        const o = i - pos; // <0 finished (docked top), 0 active, >0 upcoming (below)
        let y: number;
        let s: number;
        let rx: number;
        let z: number;
        let vis = true;
        if (o <= 0) {
          // Finished / active: dock upward into a tight, slightly tilted fan.
          const k = -o;
          y = baseY - k * GAP;
          s = 1 - Math.min(k, 6) * 0.016;
          rx = -Math.min(k, 5) * 3;
          z = 600 - Math.round(k * 2);
          if (k > 6.5) vis = false;
        } else {
          // Upcoming: wait below and rise toward centre as it becomes active.
          const t = Math.min(o, 1);
          y = baseY + t * Hs * 0.52 + Math.max(0, o - 1) * GAP;
          s = 1 - 0.03 * t;
          rx = 0;
          z = 600 - Math.round(o * 2);
          if (o > 1.9) vis = false;
        }
        c.style.visibility = vis ? "visible" : "hidden";
        c.style.transform = `translate(-50%, -50%) translateY(${y}px) scale(${s}) rotateX(${rx}deg)`;
        c.style.zIndex = String(z);
      });
    };

    const loop = () => {
      const gap = targetRef.current - posRef.current;
      const settled = Math.abs(gap) < 0.001;
      posRef.current = settled ? targetRef.current : posRef.current + gap * 0.14; // eased follow
      apply();
      raf = settled ? 0 : requestAnimationFrame(loop); // rests until the next scroll
    };

    const onScroll = () => {
      compute();
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const onResize = () => {
      compute();
      apply();
    };

    compute();
    raf = requestAnimationFrame(loop);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    const hintTimer = window.setTimeout(() => setHintOn(false), 4000);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      clearTimeout(hintTimer);
    };
  }, [N]);

  return (
    <div
      ref={trackRef}
      style={{ position: "relative", height: `calc(100svh + ${(N - 1) * VH_PER_CARD}vh)`, ...style }}
    >
      <div
        ref={stageRef}
        role="group"
        aria-roledescription="Sticky card stack of VR walkthrough moments"
        aria-label={ariaLabel}
        style={{
          position: "sticky",
          top: 0,
          height: "100svh",
          perspective: "1400px",
          overflow: "hidden",
        }}
      >
        {keys.map((k, i) => (
          <div
            key={k}
            ref={(el) => { if (el) cardRefs.current[i] = el; }}
            style={{
              position: "absolute",
              left: "50%",
              top: "46%",
              width: "clamp(280px, 48vw, 620px)",
              aspectRatio: "16 / 9",
              transformOrigin: "center top",
              overflow: "hidden",
              border: "1px solid var(--pk-border-accent)",
              background: "var(--pk-bg2)",
              boxShadow: "0 30px 70px -20px rgba(0,0,0,0.85)",
              willChange: "transform",
            }}
          >
            {/* Plain <img>: a handful of small WebP stills, stacked in 3D. */}
            <img
              src={`${basePath}${String(k).padStart(pad, "0")}${ext}`}
              alt=""
              aria-hidden="true"
              draggable={false}
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${focalX * 100}% 50%`, display: "block" }}
            />
          </div>
        ))}

        {/* Transient hint, bottom-right of the stage. */}
        <div
          aria-hidden={!hintOn}
          style={{
            position: "absolute",
            right: "clamp(14px, 3vw, 32px)",
            bottom: "clamp(14px, 4vh, 40px)",
            zIndex: 700,
            maxWidth: "200px",
            fontFamily: "var(--pk-mono)",
            fontSize: "11px",
            lineHeight: 1.45,
            letterSpacing: "0.04em",
            color: "var(--pk-text)",
            textAlign: "right",
            border: "1px solid var(--pk-border-accent)",
            borderRadius: "2px",
            background: "rgba(16,20,30,0.55)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            padding: "9px 12px",
            opacity: hintOn ? 1 : 0,
            transform: hintOn ? "translateY(0)" : "translateY(4px)",
            transition: "opacity var(--dur-slow) var(--ease-out-quart), transform var(--dur-slow) var(--ease-glide)",
            pointerEvents: "none",
          }}
        >
          {hintText}
        </div>
      </div>
    </div>
  );
}
