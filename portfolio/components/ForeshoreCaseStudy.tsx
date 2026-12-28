import Image from "next/image";
import Link from "next/link";

// Written part of the beach stairs case study, below the 3D viewer.
//
// The figures come from the scene itself. Re-check them when it changes:
//   steps, height, landings, rock ledge: lib/foreshore/site.ts
//   planting counts, frame rate threshold: lib/foreshore/scene.ts
//   download: Three.js and the scene code, compressed.

const CHANGES = [
  {
    heading: "One clear way down",
    body: "68 even steps drop 11 m from the clifftop to the sand, with handrails on both sides.",
  },
  {
    heading: "Places to pause",
    body: "Two level landings break up the climb. The lower one turns the stairs towards the widest part of the beach.",
  },
  {
    heading: "Over the rock, not through it",
    body: "A ledge about 2 m high crosses the slope. The stairs stand on posts and pass above it, so almost every boulder stays where it is.",
  },
  {
    heading: "Heath back on the slope",
    body: "With one route down, the rest of the slope can be left alone. Low coastal heath fills in on both sides, matching the headland beyond.",
  },
];

const USES = [
  { heading: "Community consultation", body: "Share one link or QR code, with nothing to install." },
  { heading: "Client reviews", body: "Discuss the before and after from the same viewpoint." },
  { heading: "Approvals", body: "Help explain a proposal alongside the drawings." },
];

// Add a measured phone frame rate here (the chart button in the viewer shows it), for example
// { value: "60 fps", label: "on iPhone 15" }. Never an estimate.
const STATS = [{ value: "About 140 KB", label: "downloaded when you open the 3D view" }];

const BUILD = [
  {
    heading: "One site, two versions",
    body: "Before and after share the same ground, sea, light and camera, so they always line up.",
  },
  {
    heading: "Surf that follows the shoreline",
    body: "Waves break as the water gets shallow, so foam wraps around the beach and rocks.",
  },
  {
    heading: "Shadows worked out once",
    body: "The sun does not move, so shadows are drawn once for each version, then reused.",
  },
  {
    heading: "It adapts to the device",
    body: "Touch screens get less planting. If the view drops below 28 frames a second, it lowers the resolution first, then thins the grass.",
  },
];

const TOOLS = ["VS Code", "Three.js", "GLSL shaders", "TypeScript", "React", "Next.js", "Claude Code"];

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

function Items({ items }: { items: { heading: string; body: string }[] }) {
  return items.map((item) => (
    <div key={item.heading}>
      <h3 style={h3}>{item.heading}</h3>
      <p style={body}>{item.body}</p>
    </div>
  ));
}

export default function ForeshoreCaseStudy() {
  const raised = { background: "var(--pk-bg2)" };
  return (
    <article>
      <style>{`
        .fc-section { padding: clamp(3rem, 7vw, 5.5rem) clamp(1.25rem, 5vw, 3rem); border-top: 0.5px solid var(--pk-border); }
        /* The first heading shows in the strip below the viewer. */
        .fc-section:first-of-type { padding-top: 1.25rem; }
        .fc-inner { max-width: 1200px; margin: 0 auto; }
        .fc-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; margin-top: 2.5rem; }
        .fc-split { display: grid; grid-template-columns: 1fr 1.25fr; gap: clamp(2rem, 5vw, 4rem); align-items: start; }
        .fc-list { display: grid; gap: 1.5rem; }
        .fc-uses { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2rem clamp(2rem, 4vw, 3rem); margin-top: 2.25rem; }
        .fc-stats { display: flex; flex-wrap: wrap; gap: 1.5rem 4rem; margin: 2rem 0 2.5rem; }
        .fc-build { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem clamp(2rem, 5vw, 4rem); }
        .fc-tools { display: flex; flex-wrap: wrap; gap: 0.4rem 1.5rem; list-style: none; padding: 0; margin: 0; }
        .fc-close { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem 2rem; margin-top: 1.5rem; }
        @media (max-width: 900px) {
          .fc-split { grid-template-columns: 1fr; }
        }
        @media (max-width: 760px) {
          .fc-uses { grid-template-columns: 1fr; }
        }
        @media (max-width: 620px) {
          .fc-pair, .fc-build { grid-template-columns: 1fr; }
        }
      `}</style>

      <section className="fc-section">
        <div className="fc-inner">
          <h2 style={h2}>The site before, and after</h2>
          <p style={body}>
            Before, the only way to the sand is a scramble down a rocky, grassy slope, with a ledge partway. After, a
            timber stair runs from the clifftop to the beach, and coastal heath grows back around it.
          </p>
          <p style={{ ...body, marginTop: "1rem" }}>
            The real Bells Beach already has stairs. This concept imagines a similar slope without them, to show how a
            site could change.
          </p>
          <div className="fc-pair">
            <Shot
              src="/projects/foreshore-slope-existing.webp"
              alt="Before: the headland from the side, a steep grassy slope scattered with boulders above a curved surf beach and an ochre cliff"
              caption="Grass, boulders and a rock ledge between the clifftop and the beach."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
            <Shot
              src="/projects/foreshore-slope-proposed.webp"
              alt="After: the same view with timber stairs on posts running down to the sand through dense coastal heath"
              caption="The same view with the stairs and heath in place."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
          </div>
        </div>
      </section>

      <section className="fc-section" style={raised}>
        <div className="fc-inner fc-split">
          <div>
            <h2 style={h2}>What changes</h2>
            <div className="fc-list">
              <Items items={CHANGES} />
            </div>
          </div>
          <Shot
            src="/projects/foreshore-stairs-beach.webp"
            alt="The lower flights of the stairs turning towards the beach, with surf breaking behind"
            caption="The lower landing turns the last flight towards the beach."
            sizes="(max-width: 900px) 100vw, 55vw"
          />
        </div>
      </section>

      <section className="fc-section">
        <div className="fc-inner">
          <h2 style={h2}>Why a web viewer</h2>
          <p style={body}>
            Plans and still images show the views someone chose. Here, people can look around for themselves and see
            exactly what would change.
          </p>
          <div className="fc-uses">
            <Items items={USES} />
          </div>
        </div>
      </section>

      <section className="fc-section" style={raised}>
        <div className="fc-inner">
          <h2 style={h2}>Making it run in a browser</h2>
          <p style={body}>The page opens as a still image and loads the 3D view only when you ask for it.</p>
          <dl className="fc-stats">
            {STATS.map((stat) => (
              <div key={stat.label} style={{ display: "flex", flexDirection: "column-reverse", justifyContent: "flex-end", gap: "0.35rem" }}>
                <dt style={{ fontSize: "var(--text-meta)", lineHeight: 1.6, color: "var(--pk-muted)" }}>{stat.label}</dt>
                <dd style={{ margin: 0, fontSize: "var(--text-h3)", color: "var(--pk-accent)" }}>{stat.value}</dd>
              </div>
            ))}
          </dl>
          <div className="fc-build">
            <Items items={BUILD} />
          </div>
        </div>
      </section>

      <section className="fc-section">
        <div className="fc-inner">
          <h2 style={h2}>My role</h2>
          <p style={body}>
            I set the brief, designed the before and after, directed the look and tested it across devices. I used Claude
            Code and VS Code to help write the code.
          </p>
          <h3 style={{ ...h3, marginTop: "2rem" }}>Built with</h3>
          <ul className="fc-tools" style={{ fontSize: "var(--text-body)", lineHeight: "var(--leading-body)" }}>
            {TOOLS.map((tool) => (
              <li key={tool}>{tool}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="fc-section" style={raised}>
        <div className="fc-inner">
          <h2 style={h2}>What a real project would add</h2>
          <p style={body}>
            This is a concept, not a survey of Bells Beach, and the stairs have not been engineered. A real project would
            start from survey data, set the sun by date and location, and involve Traditional Owners from the beginning.
            Specialists would check the structure, slope stability, coastal erosion and step-free access.
          </p>
          <p style={{ ...body, marginTop: "1rem" }}>Bells Beach is on Wadawurrung Country.</p>
        </div>
      </section>

      <section className="fc-section">
        <div className="fc-inner">
          <h2 style={{ ...h2, marginBottom: 0 }}>Would you like to explore your full site?</h2>
          <div className="fc-close">
            <Link
              href="/#contact"
              className="tap-target"
              style={{
                background: "var(--pk-copper)",
                color: "var(--pk-bg)",
                borderRadius: "2px",
                padding: "0.8rem 1.5rem",
                fontSize: "14px",
                fontWeight: 500,
                textDecoration: "none",
              }}
            >
              Get in touch
            </Link>
            <Link
              href="/#work"
              className="tap-target"
              style={{ color: "var(--pk-copper)", fontSize: "var(--text-body)", textDecoration: "underline", textUnderlineOffset: "4px" }}
            >
              Back to all work
            </Link>
          </div>
        </div>
      </section>
    </article>
  );
}
