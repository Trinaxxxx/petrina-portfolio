"use client";

type AchievementItem =
  | { type: "video";  title: string; body: string; loc: string; embedSrc: string }
  | { type: "social"; title: string; body: string; loc: string; embedSrc: string; embedHeight: number };

const items: AchievementItem[] = [
  {
    type: "video",
    title: "TMX Metaverse, International Launch",
    body: "Led the two-month technical build and international launch of the TMX Metaverse: VR sandbox environments and demo worlds for a five-day event with 200+ senior stakeholders. Also coached the Executive Heads through their live VR presentations.",
    loc: "Bangkok, TH",
    embedSrc: "https://www.youtube.com/embed/ymVXZnOQRTw?si=GVvINlBamfRtsbAM",
  },
  {
    type: "social",
    title: "Autodesk Workshop XR, Beta Partnership",
    body: "As part of TMX's beta team, I gave Autodesk feedback on Workshop XR. I showed their team how I prepare 3D building models for VR, and shared what I had learned from working across different VR platforms.",
    loc: "Brisbane, AU",
    embedSrc: "https://www.linkedin.com/embed/feed/update/urn:li:ugcPost:7275977702296182784?compact=1",
    embedHeight: 399,
  },
];

function MediaPanel({ item }: { item: AchievementItem }) {
  if (item.type === "video") {
    return (
      <div style={{ position: "relative", width: "100%", height: "100%", minHeight: "260px", background: "var(--pk-bg3)" }}>
        <iframe
          src={item.embedSrc}
          title={item.title}
          // Off-screen until well down the page: don't let the YouTube player
          // (~1MB of scripts) compete with the hero video on first load.
          loading="lazy"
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
          loading="lazy"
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
