import Image from "next/image";
import Link from "next/link";

// Written part of the beach stairs case study, below the 3D viewer.
//
// The figures come from the scene itself. Re-check them when it changes:
//   steps, height, landings, rock ledge: lib/foreshore/site.ts
//   planting counts, frame rate threshold: lib/foreshore/scene.ts
//   triangles and draw calls: measured on the opening view, proposed side only,
//   at 1440 x 870 with a mouse. Download: Three.js and the scene code, compressed.

const CHANGES = [
  {
    heading: "A way down for more people",
    body: "68 even steps take you 11 m from the clifftop to the sand, with handrails on both sides the whole way.",
  },
  {
    heading: "Places to pause",
    body: "Two level landings break up the climb. The lower one turns the stairs towards the widest part of the beach.",
  },
  {
    heading: "Stepping over the rock, not through it",
    body: "A rock ledge about 2 m high crosses the slope. The stairs stand on posts and pass over it, so almost every boulder stays where it is.",
  },
  {
    heading: "Heath back on the slope",
    body: "With one route down, the rest of the slope can be left alone. Low coastal heath fills in on both sides, matching the headland beyond.",
  },
];

const STATS = [
  { value: "About 140 KB", label: "downloaded when you open the 3D view" },
  { value: "No model files", label: "every rock, bush, board and wave is generated in the browser" },
  { value: "About 630,000", label: "triangles in the opening view of the proposal on desktop" },
  { value: "74", label: "draw calls for that same view" },
];

const BUILD = [
  {
    heading: "One site, two versions",
    body: "Both sides share the same ground, sea, light and camera, so they always line up. Only what the proposal changes is swapped.",
  },
  {
    heading: "Surf that follows the shoreline",
    body: "The water knows how deep it is at every point. Waves use that to break as it gets shallow, so foam wraps around the beach and the rocks.",
  },
  {
    heading: "Shadows worked out once",
    body: "The sun does not move, so shadows are drawn once for each version when the scene loads, then reused.",
  },
  {
    heading: "It adapts to the device",
    body: "Touch screens get less planting. If the view stays below 28 frames a second, it lowers the resolution first, then thins the grass.",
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
          <h2 style={h2}>The slope today, and the proposal</h2>
          <p style={body}>
            There is a good surf beach here and no easy way to reach it. The only route is a scramble down a rocky,
            grassy slope with a ledge partway. The proposal is a timber stair from the clifftop to the sand.
          </p>
          <div className="fc-pair">
            <Shot
              src="/projects/foreshore-slope-existing.webp"
              alt="The existing headland from the side: a steep grassy slope scattered with boulders above a curved surf beach and an ochre cliff"
              caption="Existing: grass, boulders and a rock ledge between the clifftop and the beach."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
            <Shot
              src="/projects/foreshore-slope-proposed.webp"
              alt="The same view with timber stairs on posts running down to the sand through dense coastal heath"
              caption="Proposed: the same view with the stairs and heath in place."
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
            src="/projects/foreshore-stairs-beach.webp"
            alt="The lower flights of the proposed stairs turning towards the beach, with surf breaking behind"
            caption="The lower landing turns the last flight towards the beach."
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
            This is a self-initiated concept, inspired by Bells Beach in Victoria. The landform is imagined, not
            surveyed, and the stairs have not been engineered. A real scheme would start from survey data, set the sun by
            date and location, and have specialists check the structure, the stability of the slope, coastal erosion and
            step-free access.
          </p>
          <h3 style={{ ...h3, marginTop: "2.5rem" }}>Built with</h3>
          <ul className="fc-tools" style={{ fontSize: "var(--text-body)", lineHeight: "var(--leading-body)" }}>
            {TOOLS.map((tool) => (
              <li key={tool}>{tool}</li>
            ))}
          </ul>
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
