"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { breakdowns, type Breakdown, type MediaItem } from "@/lib/breakdowns";
import Lightbox from "@/components/Lightbox";

function MediaCard({ item }: { item: MediaItem }) {
  const [failed, setFailed] = useState(false);
  const [lightbox, setLightbox] = useState(false);
  const isGif = item.type === "gif" || item.src.endsWith(".gif");
  const isPlaceholder = item.type === "placeholder" || !item.src || failed;

  const base: React.CSSProperties = {
    position: "relative",
    background: "var(--pk-bg3)",
    border: "0.5px solid var(--pk-border)",
    aspectRatio: "16/9",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  };

  if (isPlaceholder) {
    return (
      <div style={base}>
        <span style={{ fontFamily: "var(--pk-mono)", fontSize: "10px", color: "var(--pk-muted)", letterSpacing: "0.05em", textAlign: "center", lineHeight: 1.5, padding: "0.5rem" }}>
          {item.alt}
        </span>
      </div>
    );
  }

  return (
    <>
      <div style={{ ...base, cursor: "zoom-in" }} onClick={() => setLightbox(true)} title="Click to enlarge">
        {isGif ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.src} alt={item.alt} onError={() => setFailed(true)} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        ) : (
          <Image src={item.src} alt={item.alt} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw" style={{ objectFit: "contain" }} onError={() => setFailed(true)} />
        )}
      </div>
      {lightbox && <Lightbox item={item} onClose={() => setLightbox(false)} />}
    </>
  );
}

// Two-column grid, one hairline-separated row per pair. Each tile holds its own
// 16/9 frame, so the block grows cleanly with the image count (2 → one row,
// 10 → five rows) instead of being locked to a single 2×2 block.
function MediaGrid({ media }: { media: MediaItem[] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gridAutoRows: "1fr", gap: "1px", background: "var(--pk-border)" }}>
      {media.map((item, i) => (
        <MediaCard key={item.src || `placeholder-${i}`} item={item} />
      ))}
    </div>
  );
}

function StatRow({ stats }: { stats: Breakdown["stats"] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", paddingTop: "1.25rem", borderTop: "0.5px solid var(--pk-border)" }}>
      {stats.map((s) => (
        <div key={s.label} style={{ fontFamily: "var(--pk-mono)", fontSize: "11px", color: "var(--pk-muted)" }}>
          <strong style={{ display: "block", color: "var(--pk-text)", fontWeight: 500, fontSize: "12px", marginBottom: "2px" }}>{s.label}</strong>
          {s.value}
        </div>
      ))}
    </div>
  );
}

function TagList({ tags }: { tags: string[] }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.75rem" }}>
      {tags.map((tag, i) => (
        <Badge key={tag} variant="outline" style={{ fontSize: "10px", letterSpacing: "0.05em", borderColor: i === 0 ? "var(--pk-accent)" : "var(--pk-border-accent)", color: i === 0 ? "var(--pk-accent)" : "var(--pk-muted)", background: "transparent" }}>
          {tag}
        </Badge>
      ))}
    </div>
  );
}

function CTALinks({ b }: { b: Breakdown }) {
  return (
    <div style={{ display: "flex", gap: "1rem", marginTop: "1.25rem", flexWrap: "wrap" }}>
      {b.caseStudyHref && (
        <a href={b.caseStudyHref} style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", color: "var(--pk-copper)", textDecoration: "none", letterSpacing: "0.06em" }}>
          Read the breakdown →
        </a>
      )}
      {b.externalLink && (
        <a href={b.externalLink.href} target="_blank" rel="noopener noreferrer" style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", color: "var(--pk-muted)", textDecoration: "none", letterSpacing: "0.06em" }}>
          {b.externalLink.label}
        </a>
      )}
    </div>
  );
}

/* First real (non-placeholder) image, used for hero + thumbnail. */
function heroOf(b: Breakdown): MediaItem | undefined {
  return b.media.find((m) => m.src && m.type !== "placeholder") ?? b.media[0];
}

/* Short label for the strip caption (drops subtitle-in-parens and em-dash tail). */
function shortTitle(title: string): string {
  return title.split(" — ")[0].split(" (")[0];
}

/* ── Mobile card ─────────────────────────────────────────── */
function MobileCard({ b, cardRef }: { b: Breakdown; cardRef: (el: HTMLDivElement | null) => void }) {
  const heroItem = heroOf(b);
  const isGif = heroItem?.src?.endsWith(".gif");

  return (
    <div
      id={b.slug}
      ref={cardRef}
      style={{
        flex: "0 0 100vw",
        scrollSnapAlign: "start",
        scrollSnapStop: "always",
        borderRight: "0.5px solid var(--pk-border)",
        background: "var(--pk-bg)",
      }}
    >
      {/* Hero image — full bleed */}
      <div style={{ position: "relative", width: "100%", height: "220px", background: "var(--pk-bg3)", overflow: "hidden" }}>
        {heroItem?.src && !isGif && (
          <Image src={heroItem.src} alt={heroItem.alt} fill sizes="100vw" style={{ objectFit: "cover" }} />
        )}
        {heroItem?.src && isGif && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={heroItem.src} alt={heroItem.alt} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )}
      </div>

      <div style={{ padding: "1.25rem 1.5rem 2rem" }}>
        <h2 style={{ fontSize: "clamp(1.2rem, 5vw, 1.5rem)", fontWeight: 400, letterSpacing: "-0.01em", marginBottom: "0.3rem", color: "var(--pk-text)", lineHeight: 1.25 }}>
          {b.title}
        </h2>
        <p style={{ fontSize: "13px", color: "var(--pk-muted)", marginBottom: "1.1rem", lineHeight: 1.5 }}>
          {b.subtitle}
        </p>

        {/* Key stats — large type */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem 1rem", padding: "1rem 0", borderTop: "0.5px solid var(--pk-border)", borderBottom: "0.5px solid var(--pk-border)", marginBottom: "1.25rem" }}>
          {b.stats.map((s) => (
            <div key={s.label}>
              <div style={{ fontFamily: "var(--pk-mono)", fontSize: "1.2rem", color: "var(--pk-accent)", fontWeight: 300, lineHeight: 1, marginBottom: "0.2rem" }}>{s.value}</div>
              <div style={{ fontFamily: "var(--pk-mono)", fontSize: "10px", color: "var(--pk-muted)", letterSpacing: "0.04em" }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Summary */}
        {b.summary.map((para, i) => (
          <p key={i} style={{ fontSize: "13px", color: "var(--pk-muted)", lineHeight: 1.8, marginBottom: "0.75rem" }}>{para}</p>
        ))}

        {/* Image grid — full set */}
        <div style={{ marginTop: "1.25rem", marginBottom: "1.25rem" }}>
          <MediaGrid media={b.media} />
        </div>

        <CTALinks b={b} />
        <div style={{ marginTop: "1rem" }}><TagList tags={b.tags} /></div>
      </div>
    </div>
  );
}

/* ── Tablet card ─────────────────────────────────────────── */
function TabletCard({ b }: { b: Breakdown }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ background: hovered ? "var(--pk-bg2)" : "var(--pk-bg)", transition: "background 0.2s", display: "flex", flexDirection: "column" }}
    >
      <MediaGrid media={b.media} />
      <div style={{ padding: "1.75rem", display: "flex", flexDirection: "column", flex: 1 }}>
        <TagList tags={b.tags} />
        <h3 style={{ fontSize: "1.1rem", fontWeight: 400, color: "var(--pk-text)", marginBottom: "0.4rem", letterSpacing: "-0.01em", lineHeight: 1.3 }}>{b.title}</h3>
        <p style={{ fontSize: "12px", color: "var(--pk-muted)", marginBottom: "1rem", lineHeight: 1.6 }}>{b.subtitle}</p>
        <p style={{ fontSize: "13px", color: "var(--pk-muted)", lineHeight: 1.8, marginBottom: "1rem", flex: 1 }}>{b.summary[0]}</p>
        <StatRow stats={b.stats} />
        <CTALinks b={b} />
      </div>
    </div>
  );
}

/* ── Desktop detail panel ────────────────────────────────── */
function BreakdownDetail({ b }: { b: Breakdown }) {
  return (
    <div>
      <h2 style={{ fontSize: "clamp(1.6rem, 3vw, 2.4rem)", fontWeight: 400, letterSpacing: "-0.015em", marginBottom: "0.5rem", color: "var(--pk-text)" }}>
        {b.title}
      </h2>
      <p style={{ fontSize: "14px", color: "var(--pk-muted)", marginBottom: "1.5rem" }}>{b.subtitle}</p>
      <TagList tags={b.tags} />
      <div style={{ marginBottom: "2rem" }}>
        <MediaGrid media={b.media} />
      </div>
      {b.summary.map((para, i) => (
        <p key={i} style={{ fontSize: "15px", color: "var(--pk-muted)", lineHeight: 1.85, marginBottom: "1rem" }}>{para}</p>
      ))}
      <StatRow stats={b.stats} />
      <CTALinks b={b} />
    </div>
  );
}

/* ── Main component ──────────────────────────────────────── */
export default function TechnicalBreakdowns() {
  const [selectedSlug, setSelectedSlug] = useState(breakdowns[0].slug);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const scrollStripRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const selected = breakdowns.find((b) => b.slug === selectedSlug)!;

  // On mount, read URL hash and pre-select the matching breakdown.
  useEffect(() => {
    const slug = window.location.hash.slice(1);
    const idx = breakdowns.findIndex((b) => b.slug === slug);
    if (idx < 0) return;
    setSelectedSlug(breakdowns[idx].slug);
    setActiveIndex(idx);
    // Align the mobile strip to the hash card and undo the browser's vertical
    // anchor jump (it scrolls the slug-id card into view, sliding the hero
    // under the sticky header and leaving the strip out of sync).
    requestAnimationFrame(() => {
      const strip = scrollStripRef.current;
      if (strip) strip.scrollLeft = idx * strip.clientWidth;
      window.scrollTo(0, 0);
    });
  }, []);

  // Reset right panel scroll on project switch
  useEffect(() => {
    rightPanelRef.current?.scrollTo({ top: 0 });
  }, [selectedSlug]);

  // Track the active card from the strip's horizontal scroll position. (An
  // IntersectionObserver is unreliable here: the cards are taller than the
  // viewport, so a card fully in view horizontally never reaches a 0.5 ratio.)
  function onStripScroll() {
    const strip = scrollStripRef.current;
    if (!strip) return;
    const i = Math.round(strip.scrollLeft / strip.clientWidth);
    setActiveIndex((prev) => (prev === i ? prev : i));
  }

  // Temporary swipe hint: show on arrival and each time the active card changes.
  useEffect(() => {
    if (breakdowns.length < 2) return;
    setShowHint(true);
    const t = setTimeout(() => setShowHint(false), 2200);
    return () => clearTimeout(t);
  }, [activeIndex]);

  // Horizontal-only scroll — moving the card into view with scrollIntoView also
  // nudges the page vertically, sliding the hero under the sticky header. Scroll
  // the strip's own scrollLeft instead so the vertical position is left alone.
  function scrollToCard(i: number) {
    const strip = scrollStripRef.current;
    if (strip) strip.scrollTo({ left: i * strip.clientWidth, behavior: "smooth" });
  }

  return (
    <>
      <style>{`
        .tb-mobile  { display: block; }
        .tb-tablet  { display: none; }
        .tb-desktop { display: none; }
        .tb-scroll::-webkit-scrollbar { display: none; }
        .tb-hint { transition: opacity 0.4s ease; pointer-events: none; }
        .tb-thumb { transition: width 0.2s, height 0.2s, opacity 0.2s, border-color 0.2s; }
        .tb-left-btn {
          display: block; width: 100%; text-align: left;
          background: none; border: none; cursor: pointer;
          padding: 0.9rem 1rem 0.9rem 1.25rem;
          transition: background 0.15s, color 0.15s;
          font-family: var(--pk-mono); font-size: 12px; letter-spacing: 0.04em;
          color: var(--pk-muted); line-height: 1.4;
        }
        .tb-left-btn:hover { color: var(--pk-text); background: rgba(219,220,219,0.04); }
        .tb-left-btn.active { background: rgba(219,220,219,0.07); color: var(--pk-text); }
        @media (min-width: 641px) {
          .tb-mobile  { display: none; }
          .tb-tablet  { display: grid !important; }
        }
        @media (min-width: 1025px) {
          .tb-tablet  { display: none !important; }
          .tb-desktop { display: flex !important; }
        }
      `}</style>

      {/* Page header */}
      <div style={{ padding: "clamp(3rem, 8vw, 5rem) clamp(1.25rem, 5vw, 3rem) clamp(1.5rem, 4vw, 2.5rem)", maxWidth: "1200px", margin: "0 auto" }}>
        <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 3rem)", fontWeight: 400, letterSpacing: "-0.02em", marginBottom: "0.75rem", color: "var(--pk-text)" }}>
          How it gets built
        </h1>
        <p style={{ color: "var(--pk-muted)", fontSize: "15px", maxWidth: "560px" }}>
          In-depth breakdowns of the pipeline decisions, optimisation techniques, and tool development behind each project.
        </p>
      </div>

      {/* ── Mobile layout ── */}
      <div className="tb-mobile" style={{ borderTop: "0.5px solid var(--pk-border)" }}>
        {/* Thumbnail strip + caption + swipe hint — sticky, always visible on arrival */}
        <div style={{ padding: "0.7rem 0 0.6rem", borderBottom: "0.5px solid var(--pk-border)", background: "var(--pk-bg)", position: "sticky", top: "60px", zIndex: 10 }}>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "0.7rem" }}>
            {breakdowns.map((b, i) => {
              const hero = heroOf(b);
              const on = i === activeIndex;
              const isGif = hero?.src?.endsWith(".gif");
              const size = on ? "46px" : "38px";
              return (
                <button
                  key={b.slug}
                  className="tb-thumb"
                  onClick={() => scrollToCard(i)}
                  aria-label={`Go to ${b.title}`}
                  aria-current={on ? "true" : undefined}
                  style={{ width: size, height: size, borderRadius: "9px", overflow: "hidden", padding: 0, cursor: "pointer", flexShrink: 0, position: "relative", background: "var(--pk-bg3)", border: on ? "2px solid var(--pk-copper)" : "0.5px solid var(--pk-border-accent)", opacity: on ? 1 : 0.65 }}
                >
                  {hero?.src && !isGif && (
                    <Image src={hero.src} alt="" fill sizes="46px" style={{ objectFit: "cover" }} />
                  )}
                  {hero?.src && isGif && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={hero.src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  )}
                </button>
              );
            })}
          </div>

          {/* Caption — 01 / 02 · title */}
          <div style={{ textAlign: "center", marginTop: "0.5rem", fontFamily: "var(--pk-mono)", fontSize: "10px", letterSpacing: "0.08em", color: "var(--pk-muted)" }}>
            {String(activeIndex + 1).padStart(2, "0")} / {String(breakdowns.length).padStart(2, "0")} · {shortTitle(breakdowns[activeIndex].title)}
          </div>

          {/* Temporary swipe hint — fades in on arrival/switch, auto-hides */}
          {breakdowns.length > 1 && (
            <div
              className="tb-hint"
              aria-hidden="true"
              style={{ position: "absolute", right: "14px", top: "calc(0.7rem + 23px)", transform: "translateY(-50%)", display: "flex", alignItems: "center", gap: "3px", fontFamily: "var(--pk-mono)", fontSize: "10px", letterSpacing: "0.06em", color: "var(--pk-copper)", background: "rgba(16,20,30,0.85)", padding: "3px 7px", borderRadius: "20px", opacity: showHint ? 1 : 0 }}
            >
              swipe ›
            </div>
          )}
        </div>

        {/* Scroll strip */}
        <div ref={scrollStripRef} onScroll={onStripScroll} className="tb-scroll" style={{ display: "flex", overflowX: "auto", scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch" as never, scrollbarWidth: "none" }}>
          {breakdowns.map((b, i) => (
            <MobileCard
              key={b.slug}
              b={b}
              cardRef={(el) => { cardRefs.current[i] = el; }}
            />
          ))}
        </div>
      </div>

      {/* ── Tablet layout ── */}
      <div
        className="tb-tablet"
        style={{ gridTemplateColumns: "1fr 1fr", gap: "1px", background: "var(--pk-border)", border: "0.5px solid var(--pk-border)", margin: "0 clamp(1.25rem, 5vw, 3rem)", maxWidth: "1200px" }}
      >
        {breakdowns.map((b) => <TabletCard key={b.slug} b={b} />)}
      </div>

      {/* ── Desktop layout ── */}
      <div className="tb-desktop" style={{ borderTop: "0.5px solid var(--pk-border)", height: "calc(100vh - 60px)" }}>
        {/* Left panel */}
        <div style={{ width: "280px", flexShrink: 0, borderRight: "0.5px solid var(--pk-border)", overflowY: "auto", padding: "2.5rem 0" }}>
          <div style={{ height: "0.5px", background: "var(--pk-border)", margin: "0 1.25rem 0.5rem" }} />
          {breakdowns.map((b) => (
            <button
              key={b.slug}
              onClick={() => setSelectedSlug(b.slug)}
              className={`tb-left-btn${b.slug === selectedSlug ? " active" : ""}`}
            >
              <span style={{ display: "block", fontSize: "13px", marginBottom: "2px" }}>{b.title}</span>
              <span style={{ display: "block", fontSize: "11px", color: "var(--pk-muted)" }}>{b.subtitle}</span>
            </button>
          ))}
        </div>

        {/* Right panel */}
        <div ref={rightPanelRef} style={{ flex: 1, overflowY: "auto", padding: "3rem clamp(2rem, 4vw, 4rem)" }}>
          <BreakdownDetail b={selected} />
        </div>
      </div>
    </>
  );
}

