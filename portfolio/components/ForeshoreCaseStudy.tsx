import Image from "next/image";
import Link from "next/link";

// Written part of the footbridge case study, below the 3D viewer.
//
// The figures come from the scene itself. Re-check them when it changes:
//   lengths, gradient, plant counts, grass cover: lib/foreshore/site.ts
//   blade counts, frame rate threshold:           lib/foreshore/scene.ts
//   triangles and draw calls: measured on the opening view, proposed side only,
//   at 1440 x 870 with a mouse. Download: Three.js, the scene and its models.

const CHANGES = [
  {
    heading: "A proper way across",
    body: "An 8.4 m timber bridge replaces two loose planks. It rises gently over the water and is never steeper than 1 in 14.",
  },
  {
    heading: "Nothing standing in the creek",
    body: "The piles sit back on the banks, clear of the water, so the creek keeps its line.",
  },
  {
    heading: "Feet off the dunes",
    body: "Erosion and foot traffic have left about a third of the grass. A boardwalk keeps people on one path so the rest can grow back.",
  },
  {
    heading: "Planting that builds on what is there",
    body: "The 8 established trees and shrubs at the crossing stay. 28 new palms, cabbage trees and shrubs fill in around them.",
  },
  {
    heading: "A place to stop",
    body: "A small lookout beside the path has a bench facing the creek and the sea.",
  },
];

const STATS = [
  { value: "Under 1 MB", label: "downloaded when you open the 3D view" },
  { value: "Up to 44,000", label: "blades of grass on desktop, 26,000 on touch screens" },
  { value: "About 320,000", label: "triangles in the opening view of the proposal" },
  { value: "60", label: "draw calls for that same view" },
];

const BUILD = [
  {
    heading: "One site, two versions",
    body: "Both sides share the same ground, sea, light and camera, so they always line up. Only what the proposal changes is swapped.",
  },
  {
    heading: "Grass that knows both states",
    body: "Each blade stores its height today and its height in the proposal. The same grass draws both views, with no second copy in memory.",
  },
  {
    heading: "Shadows worked out once",
    body: "The sun does not move, so shadows are drawn when the scene loads and then reused. Detailed shadows cover the crossing, and softer ones take over further out.",
  },
  {
    heading: "It adapts to the device",
    body: "If the view stays below 28 frames a second, it lowers the resolution first, then thins the grass.",
  },
];

const TOOLS = ["Three.js", "GLSL shaders", "TypeScript", "React", "Next.js", "Claude Code"];

const h2: React.CSSProperties = {
  fontSize: "var(--text-h2)",
  fontWeight: 300,
  lineHeight: "var(--leading-snug)",
  letterSpacing: "var(--tracking-tight)",
  marginBottom: "1rem",
};
const h3: React.CSSProperties = {
  fontSize: "var(--text-lead)",
  fontWeight: 500,
  lineHeight: "var(--leading-snug)",
  marginBottom: "0.4rem",
};
const body: React.CSSProperties = {
  fontSize: "var(--text-body)",
  lineHeight: "var(--leading-body)",
  maxWidth: "62ch",
};

function Shot({ src, alt, caption, sizes }: { src: string; alt: string; caption: string; sizes: string }) {
  return (
    <figure style={{ margin: 0 }}>
      <div style={{ position: "relative", aspectRatio: "16 / 9", borderRadius: "2px", overflow: "hidden", background: "var(--pk-bg3)" }}>
        <Image src={src} alt={alt} fill sizes={sizes} style={{ objectFit: "cover" }} />
      </div>
      <figcaption style={{ marginTop: "0.6rem", fontSize: "var(--text-meta)", lineHeight: 1.6, color: "var(--pk-muted)" }}>
        {caption}
      </figcaption>
    </figure>
  );
}

export default function ForeshoreCaseStudy() {
  return (
    <article>
      <style>{`
        .fc-section { padding: clamp(3rem, 7vw, 5.5rem) clamp(1.25rem, 5vw, 3rem); border-top: 0.5px solid var(--pk-border); }
        /* The first heading shows in the strip below the viewer. */
        .fc-section:first-of-type { padding-top: 1.25rem; }
        .fc-inner { max-width: 1200px; margin: 0 auto; }
        .fc-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; margin-top: 2.5rem; }
        .fc-split { display: grid; grid-template-columns: 1fr 1.25fr; gap: clamp(2rem, 5vw, 4rem); align-items: start; }
        .fc-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2rem; margin: 2.25rem 0 2.75rem; }
        .fc-build { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem clamp(2rem, 5vw, 4rem); }
        .fc-tools { display: flex; flex-wrap: wrap; gap: 0.4rem 1.5rem; list-style: none; padding: 0; margin: 0; }
        @media (max-width: 900px) {
          .fc-split { grid-template-columns: 1fr; }
          .fc-stats { grid-template-columns: 1fr 1fr; }
        }
        @media (max-width: 620px) {
          .fc-pair, .fc-build { grid-template-columns: 1fr; }
        }
      `}</style>

      <section className="fc-section">
        <div className="fc-inner">
          <h2 style={h2}>The crossing today, and the proposal</h2>
          <p style={body}>
            People reach this beach over two loose planks. The banks are eroding, the dune fence has collapsed and
            walkers have worn tracks through the grass. The proposal gives them one good path and lets the dunes recover.
          </p>
          <div className="fc-pair">
            <Shot
              src="/projects/foreshore-aerial-existing.webp"
              alt="The existing creek seen from above: bare sandy banks, brown water, two planks laid across it and leaning fence posts"
              caption="Existing: two planks, bare banks and what is left of the dune fence."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
            <Shot
              src="/projects/foreshore-aerial-proposed.webp"
              alt="The same view with a timber boardwalk, lookout and railed footbridge crossing clear water between thickly planted banks"
              caption="Proposed: the same view with the boardwalk, bridge and planting in place."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
          </div>
        </div>
      </section>

      <section className="fc-section" style={{ background: "var(--pk-bg2)" }}>
        <div className="fc-inner fc-split">
          <div>
            <h2 style={h2}>What changes</h2>
            {CHANGES.map((item) => (
              <div key={item.heading} style={{ marginTop: "1.5rem" }}>
                <h3 style={h3}>{item.heading}</h3>
                <p style={body}>{item.body}</p>
              </div>
            ))}
          </div>
          <Shot
            src="/projects/foreshore-lookout.webp"
            alt="The proposed footbridge from the side, crossing the creek towards the sea, with a bench on the lookout platform at the right"
            caption="The lookout and bench sit beside the path, just before the bridge."
            sizes="(max-width: 900px) 100vw, 55vw"
          />
        </div>
      </section>

      <section className="fc-section">
        <div className="fc-inner">
          <h2 style={h2}>Making it run in a browser</h2>
          <p style={body}>
            The goal was a scene that opens from a link, with nothing to install. The page starts as a still image and
            only loads the 3D view when you ask for it.
          </p>
          <dl className="fc-stats">
            {STATS.map((stat) => (
              <div key={stat.label} style={{ display: "flex", flexDirection: "column-reverse", justifyContent: "flex-end", gap: "0.35rem" }}>
                <dt style={{ fontSize: "var(--text-meta)", lineHeight: 1.6, color: "var(--pk-muted)" }}>{stat.label}</dt>
                <dd style={{ margin: 0, fontSize: "var(--text-h3)", color: "var(--pk-accent)" }}>{stat.value}</dd>
              </div>
            ))}
          </dl>
          <div className="fc-build">
            {BUILD.map((item) => (
              <div key={item.heading}>
                <h3 style={h3}>{item.heading}</h3>
                <p style={body}>{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="fc-section" style={{ background: "var(--pk-bg2)" }}>
        <div className="fc-inner">
          <h2 style={h2}>What a real project would add</h2>
          <p style={body}>
            This is a self-initiated concept on a fictional site, and the bridge has not been engineered. A real scheme
            would start from survey data, set the sun by date and location, and have engineers check the structure, access
            and flood levels.
          </p>
          <h3 style={{ ...h3, marginTop: "2.5rem" }}>Built with</h3>
          <ul className="fc-tools" style={{ fontSize: "var(--text-body)", lineHeight: "var(--leading-body)" }}>
            {TOOLS.map((tool) => (
              <li key={tool}>{tool}</li>
            ))}
          </ul>
          <p style={{ ...body, marginTop: "0.75rem", color: "var(--pk-muted)" }}>
            Tree, palm and shrub models are by other artists, credited in the 3D view.
          </p>
          <Link
            href="/#work"
            className="tap-target"
            style={{ marginTop: "2rem", color: "var(--pk-copper)", fontSize: "var(--text-body)", textDecoration: "underline", textUnderlineOffset: "4px" }}
          >
            Back to all work
          </Link>
        </div>
      </section>
    </article>
  );
}
