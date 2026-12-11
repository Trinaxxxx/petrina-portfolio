"use client";

type AchievementItem =
  | { type: "text";   title: string; body: string; loc: string }
  | { type: "video";  title: string; body: string; loc: string; embedSrc: string; href: string; cta: string }
  | { type: "social"; title: string; body: string; loc: string; embedSrc: string; embedHeight: number; href: string; cta: string };

const items: AchievementItem[] = [
  {
    type: "video",
    title: "TMX Metaverse — International Launch",
    body: "Led the two-month technical build and international launch of the TMX Metaverse: VR sandbox environments and demo worlds for a five-day event with 200+ senior stakeholders. Also coached the Executive Heads through their live VR presentations.",
    loc: "Bangkok, TH",
    embedSrc: "https://www.youtube.com/embed/ymVXZnOQRTw?si=GVvINlBamfRtsbAM",
    href: "https://www.youtube.com/watch?v=ymVXZnOQRTw",
    cta: "Watch on YouTube ↗",
  },
  {
    type: "social",
    title: "Autodesk Workshop XR — Beta Partnership",
    body: "Chosen as primary Technical Lead to stress-test Autodesk's XR collaboration tools inside real industrial production. My feedback on spatial review workflows and API limits fed directly into the final platform release.",
    loc: "Brisbane, AU",
    embedSrc: "https://www.linkedin.com/embed/feed/update/urn:li:ugcPost:7275977702296182784?compact=1",
    embedHeight: 399,
    href: "https://www.linkedin.com/feed/update/urn:li:ugcPost:7275977702296182784/",
    cta: "View on LinkedIn ↗",
  },
  {
    type: "text",
    title: "Blender Pipeline Automation — 50% Efficiency Gain",
    body: "Designed and shipped a Blender Python toolkit — asset replacement, material assignment, scene cleanup, collection organisation — that cut manual environment setup by 40–60% across studio production.",
    loc: "Brisbane / Bangkok",
  },
];

// Shown behind every embed. If the third-party iframe is slow, blocked or
// removed, it stays blank/transparent and this link shows through — so the panel
// is never a dead void and the achievement is always reachable at its source.
function EmbedFallback({ href, cta }: { href: string; cta: string }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
      }}
    >
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={-1}
        style={{
          fontFamily: "var(--pk-mono)",
          fontSize: "12px",
          letterSpacing: "0.08em",
          color: "var(--pk-accent)",
          textDecoration: "none",
          border: "0.5px solid var(--pk-border-accent)",
          borderRadius: "1px",
          padding: "0.6rem 1.1rem",
        }}
      >
        {cta}
      </a>
    </div>
  );
}

function MediaPanel({ item }: { item: AchievementItem }) {
  if (item.type === "video") {
    return (
      <div style={{ position: "relative", width: "100%", height: "100%", minHeight: "260px", background: "var(--pk-bg3)" }}>
        <EmbedFallback href={item.href} cta={item.cta} />
        <iframe
          src={item.embedSrc}
          title={item.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: "none", display: "block", zIndex: 1 }}
        />
      </div>
    );
  }

  if (item.type === "social") {
    return (
      <div style={{ position: "relative", width: "100%", height: "100%", minHeight: "260px", background: "var(--pk-bg3)", overflow: "hidden", display: "flex", alignItems: "flex-start" }}>
        <EmbedFallback href={item.href} cta={item.cta} />
        <iframe
          src={item.embedSrc}
          height={item.embedHeight}
          title={item.title}
          frameBorder={0}
          allowFullScreen
          style={{ position: "relative", zIndex: 1, width: "100%", border: "none", display: "block" }}
        />
      </div>
    );
  }

  // text type — visual stats panel
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        minHeight: "260px",
        background: "var(--pk-bg3)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        gap: "2rem",
        padding: "3rem 2rem",
      }}
    >
      {[
        { val: "40–60%", label: "Pipeline time reduction" },
        { val: "100s",   label: "Assets automated" },
        { val: "Python", label: "Blender scripting" },
      ].map((s) => (
        <div key={s.val} style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: "1.6rem",
              fontWeight: 300,
              color: "var(--pk-accent)",
              fontFamily: "var(--pk-mono)",
              lineHeight: 1,
              marginBottom: "0.3rem",
            }}
          >
            {s.val}
          </div>
          <div style={{ fontSize: "var(--text-label)", color: "var(--pk-muted)", letterSpacing: "0.04em" }}>
            {s.label}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Achievements() {
  return (
    <section
      id="achievements"
      style={{ padding: "var(--section-pad-y) var(--section-pad-x)", maxWidth: "var(--section-max)", margin: "0 auto" }}
    >
      <h2
        style={{
          fontSize: "var(--text-h2)",
          fontWeight: 300,
          marginBottom: "2.5rem",
        }}
      >
        Key achievements
      </h2>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "1px",
          background: "var(--pk-border)",
          border: "0.5px solid var(--pk-border)",
        }}
      >
        {items.map((item) => (
          <div
            key={item.title}
            className="achievement-card"
            style={{ background: "var(--pk-bg)", transition: "background 0.2s" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--pk-bg2)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "var(--pk-bg)")}
          >
            {/* Media — left on desktop, bottom on mobile (DOM order: text first for mobile) */}
            <div className="achievement-media">
              <MediaPanel item={item} />
            </div>

            {/* Text — right on desktop, top on mobile */}
            <div
              className="achievement-text"
              style={{
                padding: "2.5rem",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: "0.75rem",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--pk-mono)",
                  fontSize: "var(--text-label)",
                  color: "var(--pk-accent)",
                  letterSpacing: "var(--tracking-label)",
                  textTransform: "uppercase",
                }}
              >
                {item.loc}
              </div>
              <div
                style={{
                  fontSize: "var(--text-h3)",
                  fontWeight: 500,
                  color: "var(--pk-heading)",
                  lineHeight: "var(--leading-snug)",
                  letterSpacing: "-0.01em",
                }}
              >
                {item.title}
              </div>
              <div style={{ fontSize: "var(--text-body)", color: "var(--pk-muted)", lineHeight: "var(--leading-body)" }}>
                {item.body}
              </div>
            </div>
          </div>
        ))}
      </div>

      <style>{`
        .achievement-card {
          display: grid;
          grid-template-columns: 55fr 45fr;
          grid-template-areas: "media text";
          min-height: 320px;
        }
        .achievement-media {
          grid-area: media;
          overflow: hidden;
        }
        .achievement-text {
          grid-area: text;
          border-left: 0.5px solid var(--pk-border);
        }
        @media (max-width: 900px) {
          .achievement-card {
            grid-template-columns: 1fr;
            grid-template-areas: "text" "media";
            min-height: unset;
          }
          .achievement-text {
            border-left: none;
            border-bottom: 0.5px solid var(--pk-border);
          }
        }
      `}</style>
    </section>
  );
}
