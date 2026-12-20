"use client";

/* Optional `link` adds a "read more" line under the body. */
type ItemLink = { label: string; href: string };
type AchievementItem =
  | { type: "video";  title: string; body: string; loc: string; embedSrc: string; link?: ItemLink }
  | { type: "social"; title: string; body: string; loc: string; embedSrc: string; embedHeight: number; link?: ItemLink };

const items: AchievementItem[] = [
  {
    type: "video",
    title: "TMX Metaverse, International Launch",
    body: "Led the two-month technical build and international launch of the TMX Metaverse: VR sandbox environments and demo worlds for a five-day event with 200+ senior stakeholders. Also coached the Executive Heads through their live VR presentations.",
    loc: "Bangkok, TH",
    embedSrc: "https://www.youtube.com/embed/ymVXZnOQRTw?si=GVvINlBamfRtsbAM",
  },
  {
    // Autodesk's customer film on TMX (was a LinkedIn post about the Workshop
    // XR beta). Petrina is at the desk and in the headset; the warehouse is her
    // build, and the Quest perf HUD in it reads 72 FPS (the Alpha Planes result).
    // The written story doesn't name her, so the film leads and the story is
    // the secondary link.
    type: "video",
    title: "Autodesk Customer Film, TMX VR Warehouse",
    body: "Autodesk featured our VR workflow in a customer film, and the warehouse in it is my build. I optimised the Revit model in Blender with my Alpha Planes racking, then textured, lit, baked and shipped it to VR: 37 to a locked 72 FPS on Quest 3. That's me at the desk and in the headset. Our team also beta-tested Autodesk Workshop XR.",
    loc: "Brisbane, AU",
    embedSrc: "https://www.youtube.com/embed/rapBzzKKD4k",
    link: { label: "Read Autodesk's customer story", href: "https://www.autodesk.com/customer-stories/tmx-transforms-journey-with-xr-story" },
  },
];

function MediaPanel({ item }: { item: AchievementItem }) {
  if (item.type === "video") {
    return (
      <div style={{ position: "relative", width: "100%", height: "100%", minHeight: "260px", background: "var(--pk-bg3)" }}>
        <iframe
          src={item.embedSrc}
          title={item.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: "none", display: "block" }}
        />
      </div>
    );
  }

  if (item.type === "social") {
    return (
      <div style={{ width: "100%", height: "100%", minHeight: "260px", background: "var(--pk-bg3)", overflow: "hidden", display: "flex", alignItems: "flex-start" }}>
        <iframe
          src={item.embedSrc}
          height={item.embedHeight}
          title={item.title}
          frameBorder={0}
          allowFullScreen
          style={{ width: "100%", border: "none", display: "block" }}
        />
      </div>
    );
  }

  return null;
}

export default function Achievements() {
  return (
    <section
      id="achievements"
      style={{ padding: "clamp(3rem, 8vw, 6rem) clamp(1.25rem, 5vw, 3rem)", maxWidth: "1200px", margin: "0 auto" }}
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
            {/* Media, left on desktop, bottom on mobile (DOM order: text first for mobile) */}
            <div className="achievement-media">
              <MediaPanel item={item} />
            </div>

            {/* Text, right on desktop, top on mobile */}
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
              {item.link && (
                <a href={item.link.href} target="_blank" rel="noopener noreferrer" className="achievement-link">
                  {item.link.label} <span aria-hidden="true">↗</span>
                  <span className="achievement-sr"> (opens in a new tab)</span>
                </a>
              )}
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
        .achievement-link {
          align-self: flex-start;
          font-family: var(--pk-mono);
          font-size: 12px;
          letter-spacing: 0.06em;
          color: var(--pk-copper);
          text-decoration: underline;
          text-decoration-color: var(--pk-border-accent);
          text-underline-offset: 4px;
          margin-top: 0.25rem;
        }
        .achievement-link:hover, .achievement-link:focus-visible { text-decoration-color: var(--pk-copper); }
        .achievement-link:focus-visible { outline: 1px solid var(--pk-copper); outline-offset: 3px; }
        .achievement-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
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
