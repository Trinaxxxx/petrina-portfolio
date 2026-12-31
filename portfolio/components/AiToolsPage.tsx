"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { aiTools, type AiTool, type MediaItem } from "@/lib/ai-tools";

/* First real (non-placeholder) image, used for the mobile thumbnail. */
function heroOf(t: AiTool): MediaItem | undefined {
  return t.media.find((m) => m.src && m.type !== "placeholder");
}

/* Short label for the strip caption. */
function shortTitle(title: string): string {
  return title.split(" — ")[0].split(" (")[0];
}

/* Initials fallback for a tool with no image yet. */
function initials(title: string): string {
  return shortTitle(title)
    .split(/[\s-]+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function MediaCard({ item }: { item: MediaItem }) {
  const isPlaceholder = item.type === "placeholder" || !item.src;

  const base: React.CSSProperties = {
    background: "var(--pk-bg2)",
    border: "0.5px solid var(--pk-border)",
    aspectRatio: "16/9",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  };

  return (
    <div style={base}>
      {isPlaceholder ? (
        <span
          style={{
            fontFamily: "var(--pk-mono)",
            fontSize: "9px",
            color: "var(--pk-muted)",
            opacity: 0.45,
            letterSpacing: "0.05em",
            textAlign: "center",
            padding: "0.5rem",
          }}
        >
          {item.alt}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.src}
          alt={item.alt}
          loading="lazy"
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      )}
    </div>
  );
}

function MediaGrid({ media }: { media: MediaItem[] }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gridTemplateRows: "1fr 1fr",
        gap: "1px",
        background: "var(--pk-border)",
        aspectRatio: "16/9",
      }}
    >
      {media.map((item, i) => (
        <MediaCard key={item.src || `placeholder-${i}`} item={item} />
      ))}
    </div>
  );
}

function StatRow({ stats }: { stats: AiTool["stats"] }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "0.75rem",
        paddingTop: "1.25rem",
        borderTop: "0.5px solid var(--pk-border)",
      }}
    >
      {stats.map((s) => (
        <div key={s.label} style={{ fontFamily: "var(--pk-mono)", fontSize: "11px", color: "var(--pk-muted)" }}>
          <strong style={{ display: "block", color: "var(--pk-text)", fontWeight: 500, fontSize: "12px", marginBottom: "2px" }}>
            {s.label}
          </strong>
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
        <Badge
          key={tag}
          variant="outline"
          style={{
            fontSize: "10px",
            letterSpacing: "0.05em",
            borderColor: i === 0 ? "var(--pk-accent)" : "var(--pk-border-accent)",
            color: i === 0 ? "var(--pk-accent)" : "var(--pk-muted)",
            background: "transparent",
          }}
        >
          {tag}
        </Badge>
      ))}
    </div>
  );
}

/* Internal "read the case study" link */
function CaseStudyLink({ href }: { href: string }) {
  return (
    <div style={{ marginTop: "0.75rem" }}>
      <Link
        href={href}
        style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", color: "var(--pk-copper)", textDecoration: "none", letterSpacing: "0.06em" }}
      >
        Read the case study →
      </Link>
    </div>
  );
}

/* Mobile card */
function MobileCard({ t, cardRef }: { t: AiTool; cardRef: (el: HTMLDivElement | null) => void }) {
  return (
    <div
      id={t.slug}
      ref={cardRef}
      style={{
        flex: "0 0 100vw",
        scrollSnapAlign: "start",
        scrollSnapStop: "always",
        borderRight: "0.5px solid var(--pk-border)",
        background: "var(--pk-bg)",
      }}
    >
      <div style={{ padding: "1.25rem 1.5rem 2rem" }}>
        <TagList tags={t.tags} />
        <h2 style={{ fontSize: "clamp(1.2rem, 5vw, 1.5rem)", fontWeight: 400, letterSpacing: "-0.01em", marginBottom: "0.3rem", lineHeight: 1.25 }}>
          {t.title}
        </h2>
        <p style={{ fontSize: "13px", color: "var(--pk-muted)", marginBottom: "1.25rem", lineHeight: 1.5 }}>
          {t.subtitle}
        </p>

        <div style={{ marginBottom: "1.25rem" }}>
          <MediaGrid media={t.media} />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.75rem 1rem",
            padding: "1rem 0",
            borderTop: "0.5px solid var(--pk-border)",
            borderBottom: "0.5px solid var(--pk-border)",
            marginBottom: "1.25rem",
          }}
        >
          {t.stats.map((s) => (
            <div key={s.label}>
              <div style={{ fontFamily: "var(--pk-mono)", fontSize: "1.2rem", color: "var(--pk-accent)", fontWeight: 300, lineHeight: 1, marginBottom: "0.2rem" }}>
                {s.value}
              </div>
              <div style={{ fontFamily: "var(--pk-mono)", fontSize: "10px", color: "var(--pk-muted)", letterSpacing: "0.04em" }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {t.summary.map((para, i) => (
          <p key={i} style={{ fontSize: "13px", color: "var(--pk-muted)", lineHeight: 1.8, marginBottom: "0.75rem" }}>
            {para}
          </p>
        ))}

        {t.externalLink && (
          <a
            href={t.externalLink.href}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", color: "var(--pk-copper)", textDecoration: "none", letterSpacing: "0.06em", display: "inline-block", marginTop: "0.75rem" }}
          >
            {t.externalLink.label}
          </a>
        )}
        {t.caseStudyHref && <CaseStudyLink href={t.caseStudyHref} />}
      </div>
    </div>
  );
}

/* Tablet card */
function TabletCard({ t }: { t: AiTool }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ background: hovered ? "var(--pk-bg2)" : "var(--pk-bg)", transition: "background var(--dur-fast) var(--ease-out-quart)", display: "flex", flexDirection: "column" }}
    >
      <MediaGrid media={t.media} />
      <div style={{ padding: "1.75rem", display: "flex", flexDirection: "column", flex: 1 }}>
        <TagList tags={t.tags} />
        <h3 style={{ fontSize: "1.1rem", fontWeight: 400, marginBottom: "0.4rem", letterSpacing: "-0.01em", lineHeight: 1.3 }}>
          {t.title}
        </h3>
        <p style={{ fontSize: "12px", color: "var(--pk-muted)", marginBottom: "1rem", lineHeight: 1.6 }}>
          {t.subtitle}
        </p>
        <p style={{ fontSize: "13px", color: "var(--pk-muted)", lineHeight: 1.8, marginBottom: "1rem", flex: 1 }}>
          {t.summary[0]}
        </p>
        <StatRow stats={t.stats} />
        {t.externalLink && (
          <div style={{ marginTop: "1.25rem" }}>
            <a
              href={t.externalLink.href}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", color: "var(--pk-copper)", textDecoration: "none", letterSpacing: "0.06em" }}
            >
              {t.externalLink.label}
            </a>
          </div>
        )}
        {t.caseStudyHref && <CaseStudyLink href={t.caseStudyHref} />}
      </div>
    </div>
  );
}

/* Desktop detail panel */
function ToolDetail({ t }: { t: AiTool }) {
  return (
    <div>
      <h2 style={{ fontSize: "clamp(1.6rem, 3vw, 2.4rem)", fontWeight: 400, letterSpacing: "-0.015em", marginBottom: "0.5rem" }}>
        {t.title}
      </h2>
      <p style={{ fontSize: "14px", color: "var(--pk-muted)", marginBottom: "1.5rem" }}>
        {t.subtitle}
      </p>
      <TagList tags={t.tags} />
      <div style={{ marginBottom: "2rem" }}>
        <MediaGrid media={t.media} />
      </div>
      {t.summary.map((para, i) => (
        <p key={i} style={{ fontSize: "15px", color: "var(--pk-muted)", lineHeight: 1.85, marginBottom: "1rem" }}>
          {para}
        </p>
      ))}
      <StatRow stats={t.stats} />
      {t.externalLink && (
        <div style={{ marginTop: "1.25rem" }}>
          <a
            href={t.externalLink.href}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", color: "var(--pk-copper)", textDecoration: "none", letterSpacing: "0.06em" }}
          >
            {t.externalLink.label}
          </a>
        </div>
      )}
      {t.caseStudyHref && <CaseStudyLink href={t.caseStudyHref} />}
    </div>
  );
}

export default function AiToolsPage() {
  const [selectedSlug, setSelectedSlug] = useState(aiTools[0].slug);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const scrollStripRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const selected = aiTools.find((t) => t.slug === selectedSlug)!;

  // On mount, read URL hash and pre-select the matching tool.
  useEffect(() => {
    const slug = window.location.hash.slice(1);
    const idx = aiTools.findIndex((t) => t.slug === slug);
    if (idx < 0) return;
    setSelectedSlug(aiTools[idx].slug);
    setActiveIndex(idx);
    // Align the mobile strip to the hash card and undo the browser's vertical
    // anchor jump so the card isn't left under the sticky header or out of sync.
    requestAnimationFrame(() => {
      const strip = scrollStripRef.current;
      if (strip) strip.scrollLeft = idx * strip.clientWidth;
      window.scrollTo(0, 0);
    });
  }, []);

  useEffect(() => {
    rightPanelRef.current?.scrollTo({ top: 0 });
  }, [selectedSlug]);

  // Track the active card from the strip's horizontal scroll position (cards are
  // taller than the viewport, so an IntersectionObserver ratio is unreliable).
  function onStripScroll() {
    const strip = scrollStripRef.current;
    if (!strip) return;
    const i = Math.round(strip.scrollLeft / strip.clientWidth);
    setActiveIndex((prev) => (prev === i ? prev : i));
  }

  // Temporary swipe hint: show on arrival and each time the active card changes.
  useEffect(() => {
    if (aiTools.length < 2) return;
    setShowHint(true);
    const t = setTimeout(() => setShowHint(false), 2200);
    return () => clearTimeout(t);
  }, [activeIndex]);

  // Horizontal-only scroll so tapping a thumbnail doesn't nudge the page
  // vertically and slide the card under the sticky header.
  function scrollToCard(i: number) {
    const strip = scrollStripRef.current;
    if (strip) strip.scrollTo({ left: i * strip.clientWidth, behavior: "smooth" });
  }

  return (
    <>
      <style>{`
        .at-mobile  { display: block; }
        .at-tablet  { display: none; }
        .at-desktop { display: none; }
        .at-scroll::-webkit-scrollbar { display: none; }
        .at-hint { transition: opacity var(--dur-mid) var(--ease-out-quart); pointer-events: none; }
        .at-thumb { transition: transform var(--dur-glide) var(--ease-glide), opacity var(--dur-mid) var(--ease-out-quart), box-shadow var(--dur-mid) var(--ease-out-quart); }
        .at-left-btn {
          display: block; width: 100%; text-align: left;
          background: none; border: none; cursor: pointer;
          padding: 0.9rem 1rem 0.9rem 1.25rem;
          transition: background var(--dur-fast) var(--ease-out-quart), color var(--dur-fast) var(--ease-out-quart);
          font-family: var(--pk-mono); font-size: 12px; letter-spacing: 0.04em;
          color: var(--pk-muted); line-height: 1.4;
        }
        .at-left-btn:hover { color: var(--pk-text); background: rgba(219,220,219,0.04); }
        .at-left-btn.active { background: rgba(219,220,219,0.07); color: var(--pk-text); }
        @media (min-width: 641px) {
          .at-mobile  { display: none; }
          .at-tablet  { display: grid !important; }
        }
        @media (min-width: 1025px) {
          .at-tablet  { display: none !important; }
          .at-desktop { display: flex !important; }
        }
      `}</style>

      {/* Page header */}
      <div style={{ padding: "clamp(3rem, 8vw, 5rem) clamp(1.25rem, 5vw, 3rem) clamp(1.5rem, 4vw, 2.5rem)", maxWidth: "1200px", margin: "0 auto" }}>
        <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 3rem)", fontWeight: 400, letterSpacing: "-0.02em", marginBottom: "0.75rem" }}>
          AI-assisted tooling
        </h1>
        <p style={{ color: "var(--pk-muted)", fontSize: "15px", maxWidth: "560px" }}>
          I treat AI the way I treat any DCC tool: something to master because it removes bottlenecks. These are shipped results, not experiments.
        </p>
      </div>

      {/* Mobile layout */}
      <div className="at-mobile" style={{ borderTop: "0.5px solid var(--pk-border)" }}>
        {/* Thumbnail strip + caption + swipe hint — sticky */}
        <div
          style={{
            // A one-item picker is noise, so it only shows with several tools.
            display: aiTools.length > 1 ? "block" : "none",
            padding: "0.7rem 0 0.6rem",
            borderBottom: "0.5px solid var(--pk-border)",
            background: "var(--pk-bg)",
            position: "sticky",
            top: "60px",
            zIndex: 10,
          }}
        >
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "0.7rem" }}>
            {aiTools.map((t, i) => {
              const hero = heroOf(t);
              const on = i === activeIndex;
              return (
                <button
                  key={t.slug}
                  className="at-thumb"
                  onClick={() => scrollToCard(i)}
                  aria-label={`Go to ${t.title}`}
                  aria-current={on ? "true" : undefined}
                  style={{ width: "42px", height: "42px", borderRadius: "9px", overflow: "hidden", padding: 0, cursor: "pointer", flexShrink: 0, position: "relative", background: "var(--pk-bg3)", border: 0, boxShadow: on ? "0 0 0 2px var(--pk-copper)" : "0 0 0 0.5px var(--pk-border-accent)", transform: on ? "none" : "scale(0.88)", opacity: on ? 1 : 0.65, display: "flex", alignItems: "center", justifyContent: "center" }}
                >
                  {hero?.src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={hero.src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <span style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", letterSpacing: "0.04em", color: "var(--pk-muted)" }}>{initials(t.title)}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Caption — 01 / 02 · title */}
          <div style={{ textAlign: "center", marginTop: "0.5rem", fontFamily: "var(--pk-mono)", fontSize: "10px", letterSpacing: "0.08em", color: "var(--pk-muted)" }}>
            {String(activeIndex + 1).padStart(2, "0")} / {String(aiTools.length).padStart(2, "0")} · {shortTitle(aiTools[activeIndex].title)}
          </div>

          {/* Temporary swipe hint */}
          {aiTools.length > 1 && (
            <div
              className="at-hint"
              aria-hidden="true"
              style={{ position: "absolute", right: "14px", top: "calc(0.7rem + 23px)", transform: "translateY(-50%)", display: "flex", alignItems: "center", gap: "3px", fontFamily: "var(--pk-mono)", fontSize: "10px", letterSpacing: "0.06em", color: "var(--pk-copper)", background: "rgba(16,20,30,0.85)", padding: "3px 7px", borderRadius: "20px", opacity: showHint ? 1 : 0 }}
            >
              swipe ›
            </div>
          )}
        </div>
        <div
          ref={scrollStripRef}
          onScroll={onStripScroll}
          className="at-scroll"
          style={{
            display: "flex",
            overflowX: "auto",
            scrollSnapType: "x mandatory",
            WebkitOverflowScrolling: "touch" as never,
            scrollbarWidth: "none",
          }}
        >
          {aiTools.map((t, i) => (
            <MobileCard key={t.slug} t={t} cardRef={(el) => { cardRefs.current[i] = el; }} />
          ))}
        </div>
      </div>

      {/* Tablet layout */}
      <div
        className="at-tablet"
        style={{
          gridTemplateColumns: aiTools.length > 1 ? "1fr 1fr" : "1fr",
          gap: "1px",
          background: "var(--pk-border)",
          border: "0.5px solid var(--pk-border)",
          margin: "0 clamp(1.25rem, 5vw, 3rem)",
          maxWidth: "1200px",
        }}
      >
        {aiTools.map((t) => <TabletCard key={t.slug} t={t} />)}
      </div>

      {/* Desktop layout */}
      <div className="at-desktop" style={{ borderTop: "0.5px solid var(--pk-border)", height: "calc(100svh - 60px)" }}>
        {/* Left panel */}
        <div style={{ width: "280px", flexShrink: 0, borderRight: "0.5px solid var(--pk-border)", overflowY: "auto", padding: "2.5rem 0" }}>
          <div style={{ height: "0.5px", background: "var(--pk-border)", margin: "0 1.25rem 0.5rem" }} />
          {aiTools.map((t) => (
            <button
              key={t.slug}
              onClick={() => setSelectedSlug(t.slug)}
              className={`at-left-btn${t.slug === selectedSlug ? " active" : ""}`}
            >
              <span style={{ display: "block", fontSize: "13px", marginBottom: "2px" }}>{t.title}</span>
              <span style={{ display: "block", fontSize: "11px", color: "var(--pk-muted)" }}>{t.subtitle}</span>
            </button>
          ))}
        </div>

        {/* Right panel */}
        <div ref={rightPanelRef} style={{ flex: 1, overflowY: "auto", padding: "3rem clamp(2rem, 4vw, 4rem)" }}>
          <ToolDetail t={selected} />
        </div>
      </div>
    </>
  );
}
