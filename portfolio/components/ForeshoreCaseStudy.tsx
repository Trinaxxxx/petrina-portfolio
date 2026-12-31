import Image from "next/image";
import Link from "next/link";
import ForeshoreMap from "@/components/ForeshoreMap";

// Written part of the beach stairs case study, below the 3D viewer.
//
// The figures come from the scene itself. Re-check them when it changes:
//   steps, height, landings, rock ledge: lib/foreshore/site.ts
//   growth stages, sun dates: lib/foreshore/studies.ts
//   planting counts, frame rate threshold: lib/foreshore/scene.ts
//   download: Three.js and the scene code, compressed.

const SUMMARY = [
  { heading: "Role", body: "Concept and visual direction (self-initiated)." },
  { heading: "Problem", body: "Plans can be hard to picture if you don’t work with them." },
  { heading: "Result", body: "One link that shows a site before and after in 3D, with nothing to install." },
];

// What changed between versions, and what each change cost. The first stairs are in
// git (488a2598, lib/foreshore/site.ts): flights of 24, 25 and 19 steps, the same length overall.
const DECISIONS = [
  {
    heading: "Shorter flights, more places to rest",
    body: "The first stairs had up to 25 steps in a row. A review showed that was too many, so they became four flights of 17, with three landings and closer railings. To fit the same overall length, each step is slightly less deep from front to back.",
  },
  {
    heading: "A fair “before”",
    body: "The footpath is the same in both versions. The seat, signs and paved area appear only in the proposal, so people see exactly what is new.",
  },
  {
    heading: "A closer view from above",
    body: "The first aerial view wasn’t convincing. It now looks closely at the stairs and the ground they affect. It shows less of the coast, but the change is easier to follow.",
  },
];

const USES = [
  { heading: "Community consultation", body: "Share one link or QR code, with nothing to install." },
  { heading: "Client reviews", body: "Discuss the before and after from the same viewpoint." },
  { heading: "Approvals", body: "Help explain a proposal alongside the drawings." },
];

// Add a measured phone frame rate here (the chart button in the viewer shows it), for example
// { value: "60 fps", label: "on iPhone 15" }. Never an estimate.
const STATS = [{ value: "About 150 KB", label: "downloaded when you open the 3D view" }];

const BUILD = [
  {
    heading: "One site, two versions",
    body: "Before and after share the same ground, sea, light and camera, so they always line up.",
  },
  {
    heading: "Shadows only when needed",
    body: "Shadows are drawn once for each version, then reused until the sun or the planting changes.",
  },
  {
    heading: "It adapts to the device",
    body: "Touch screens get less planting. If the view drops below 28 frames a second, it lowers the resolution first, then thins the grass.",
  },
];

const TOOLS = ["Claude Code", "VS Code", "Three.js", "GLSL shaders", "TypeScript", "React", "Next.js"];

const link: React.CSSProperties = { color: "var(--pk-copper)", textUnderlineOffset: "3px" };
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
const sub: React.CSSProperties = { ...h3, fontSize: "var(--text-h3)", margin: "3.5rem 0 0.75rem" };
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
          <h2 style={h2}>In short</h2>
          <div className="fc-uses" style={{ marginTop: 0 }}>
            <Items items={SUMMARY} />
          </div>
          <h3 style={sub}>The brief</h3>
          <p style={body}>
            I imagined a council asking its community whether to build new beach stairs. People need to picture the
            change before they can comment on it.
          </p>
          <p style={{ ...body, marginTop: "1rem" }}>
            I used Bells Beach as my example. The real beach already has stairs, so I imagined a similar slope without
            them.
          </p>
          <div className="fc-pair">
            <Shot
              src="/projects/foreshore-stairs-v3-existing.webp"
              alt="Before: the headland from the side, a steep grassy slope scattered with boulders above a curved surf beach and an ochre cliff"
              caption="Before: grass, boulders and a rock ledge between the clifftop and the beach."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
            <Shot
              src="/projects/foreshore-stairs-v3-proposed.webp"
              alt="After: the same view with timber stairs on posts running down to the sand through dense coastal heath"
              caption="After: timber stairs to the sand, with coastal heath grown back around them."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
          </div>
        </div>
      </section>

      <section className="fc-section" style={raised}>
        <div className="fc-inner">
          <h2 style={h2}>My role</h2>
          <div className="fc-build">
            <div>
              <h3 style={h3}>What I did</h3>
              <p style={body}>
                I came up with the idea, set the brief and directed the work from the first version to this one. I
                decided what people would need to see, and asked for changes until it was clear.
              </p>
            </div>
            <div>
              <h3 style={h3}>How I used AI</h3>
              <p style={body}>
                Claude Code generated the 3D scene and wrote the code. My job was to know what to ask for, spot what
                wasn’t working and decide what good looked like.
              </p>
            </div>
          </div>
          <p style={{ ...body, marginTop: "2rem" }}>
            This scene didn’t start from a design model. In my other work I prepare Revit and CAD models for VR, including{" "}
            <Link href="/case-study/alpha-planes" style={link}>
              a warehouse I took from 37 to 72 frames a second
            </Link>{" "}
            on a Meta Quest 3.
          </p>
        </div>
      </section>

      <section className="fc-section">
        <div className="fc-inner">
          <h2 style={h2}>Three changes that made it better</h2>
          <div className="fc-split">
            <div className="fc-list">
              <Items items={DECISIONS} />
            </div>
            <Shot
              src="/projects/foreshore-stairs-v3-beach.webp"
              alt="The lower flights of the stairs turning towards the beach, with surf breaking behind"
              caption="The middle landing turns the stairs towards the beach."
              sizes="(max-width: 900px) 100vw, 55vw"
            />
          </div>
          <div className="fc-pair">
            <Shot
              src="/projects/foreshore-path-existing.webp"
              alt="Before: a concrete clifftop footpath running straight past an open grassy slope, with the sea beyond"
              caption="Before: only the existing footpath."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
            <Shot
              src="/projects/foreshore-path-proposed.webp"
              alt="After: a round paved area beside the same footpath, with a seat, a map board, two smaller signs and the top of the stairs"
              caption="After: the same footpath, with a level paved area, a seat and signs."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
          </div>
        </div>
      </section>

      <section className="fc-section" style={raised}>
        <div className="fc-inner">
          <h2 style={h2}>What people can explore</h2>
          <p style={body}>
            Slide between before and after from five camera positions. The aerial view adds maps of slope, height and
            access, which show where the ground is steep and which route is step-free.
          </p>

          <h3 style={sub}>Planting and sun</h3>
          <p style={body}>
            See the new heath 1, 5 and 15 years after planting, and follow the sun through three days of the year.
          </p>
          <div className="fc-pair" style={{ marginTop: "1.75rem" }}>
            <Shot
              src="/projects/foreshore-growth-year-1.webp"
              alt="The stairs one year after planting: small plants among rough grass and boulders"
              caption="One year after planting, most of the slope is still grass."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
            <Shot
              src="/projects/foreshore-growth-year-15.webp"
              alt="The same view fifteen years after planting: dense coastal heath on both sides of the stairs"
              caption="At fifteen years, the heath is shown at full size."
              sizes="(max-width: 620px) 100vw, 50vw"
            />
          </div>
          <p style={{ ...body, marginTop: "1.25rem", fontSize: "var(--text-meta)", color: "var(--pk-muted)" }}>
            Full plant sizes follow{" "}
            <a
              href="https://www.surfcoast.vic.gov.au/files/assets/public/03-community/emergencies-and-safety/urban_plant_guide.pdf"
              target="_blank"
              rel="noopener noreferrer"
              style={link}
            >
              Surf Coast Shire’s planting guide
            </a>
            . Sizes at one and five years are estimates, for a local nursery to check. Sun positions assume the beach
            faces south-east, as Bells Beach does.
          </p>

          <h3 style={sub}>A matching map and signs</h3>
          <p style={body}>
            The signs tell people how many steps there are, and which way is step-free, before they start.
          </p>
          <ForeshoreMap />
        </div>
      </section>

      <section className="fc-section">
        <div className="fc-inner">
          <h2 style={h2}>Result</h2>
          <p style={body}>
            The 3D view, visitor map and four signs all come from one design, so the details agree. The 3D view is about
            150 KB to download.
          </p>
          <p style={{ ...body, marginTop: "1rem" }}>
            This is a concept, so it hasn’t been used with a client or community yet. I can see it helping with:
          </p>
          <div className="fc-uses">
            <Items items={USES} />
          </div>
        </div>
      </section>

      <section className="fc-section" style={raised}>
        <div className="fc-inner">
          <h2 style={h2}>What a real project would need</h2>
          <p style={body}>
            This isn’t a survey of Bells Beach, and the stairs have not been engineered or checked for compliance. A real
            project would start from survey data and the design team’s own model. It would involve Traditional Owners from
            the beginning, including in the names and stories on the signs. Specialists would check the structure, slope
            stability, coastal erosion and step-free access.
          </p>
          <p style={{ ...body, marginTop: "1rem" }}>Bells Beach is on Wadawurrung Country.</p>
        </div>
      </section>

      <section className="fc-section">
        <div className="fc-inner">
          <h2 style={h2}>How it runs in a browser</h2>
          <p style={body}>
            The page opens as a still image and loads the 3D view only when you ask for it. The scene is generated in
            code, with no model files to download.
          </p>
          <dl className="fc-stats">
            {STATS.map((stat) => (
              <div key={stat.label} style={{ display: "flex", flexDirection: "column-reverse", justifyContent: "flex-end", gap: "0.35rem" }}>
                <dt style={{ fontSize: "var(--text-meta)", lineHeight: 1.6, color: "var(--pk-muted)" }}>{stat.label}</dt>
                <dd style={{ margin: 0, fontSize: "var(--text-h3)", color: "var(--pk-accent)" }}>{stat.value}</dd>
              </div>
            ))}
          </dl>
          <div className="fc-uses" style={{ marginTop: 0 }}>
            <Items items={BUILD} />
          </div>
          <h3 style={{ ...h3, marginTop: "2.5rem" }}>Built with</h3>
          <ul className="fc-tools" style={{ fontSize: "var(--text-body)", lineHeight: "var(--leading-body)" }}>
            {TOOLS.map((tool) => (
              <li key={tool}>{tool}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="fc-section" style={raised}>
        <div className="fc-inner">
          <h2 style={{ ...h2, marginBottom: 0 }}>I’d love to try this on a real project.</h2>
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
