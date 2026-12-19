"use client";

import Image from "next/image";
import CountUp from "@/components/CountUp";
import FadeContent from "@/components/FadeContent";

type Stat = { value: number; suffix: string; label: string } | { staticDisplay: string; label: string };

const stats: Stat[] = [
  { value: 3,   suffix: "",  label: "Years in visualisation" },
  { value: 40,  suffix: "+", label: "VR walkthroughs and scenes, with the TMX team" },
  { value: 200, suffix: "+", label: "Stakeholders, TMX launch" },
  { staticDisplay: "1:1",   label: "VR scale environments" },
];

// Three groups, ordered by what an architecture studio looks for first.
const skills = [
  {
    title: "Visualisation",
    items: ["Interior and exterior renders", "Enscape, Twinmotion and Photoshop", "Fly-through animation", "Lighting and composition", "PBR materials (Substance Painter and Designer)"],
  },
  {
    title: "VR and real-time",
    items: ["VR walkthroughs at 1:1 scale (Unity-based platform)", "Web 3D", "Headset performance", "Live client demos"],
  },
  {
    title: "Revit and CAD workflow",
    items: ["Revit, Navisworks and IFC import", "SketchUp", "Modelling from 2D plans", "Model cleanup", "Blender and Python automation"],
  },
];

export default function About() {
  return (
    <section
      id="about"
      style={{
        padding: "clamp(2rem, 5vw, 3rem) clamp(1.25rem, 5vw, 3rem)",
        maxWidth: "1200px",
        margin: "0 auto",
        overflowX: "clip",
        // Fill the viewport and centre the group, so landing on About shows only
        // About, nothing bleeds in above or below. Inline (not globals) so it is
        // specificity-safe and hot-reloads reliably. 60px = fixed nav height.
        // No scrollMarginTop here: <html> already has scroll-padding-top: 60px
        // (globals.css), and the two add up, so About landed 120px down with a
        // band of the hero video showing between the nav and the section.
        minHeight: "calc(100svh - 60px)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      {/* The composition leads with the bold bio statement (no visible heading),
          so this keeps the heading outline complete for screen readers / SEO. */}
      <h2 className="sr-only">About Petrina Kinzel</h2>

      {/* Bio, profile portrait beside the condensed statement */}
      <FadeContent duration={700} threshold={0.1}>
        <div className="about-intro" style={{ marginBottom: "2rem" }}>
          <div className="about-portrait">
            <Image
              src="/projects/profile-picture.png"
              alt="Petrina Kinzel"
              fill
              sizes="(max-width: 700px) 120px, 200px"
              style={{ objectFit: "cover" }}
              priority
            />
          </div>
          <p style={{ color: "var(--pk-muted)", fontSize: "var(--text-lead)", lineHeight: "var(--leading-body)", maxWidth: "62ch", margin: 0 }}>
            <strong style={{ color: "var(--pk-heading)", fontWeight: 500 }}>Architectural visualiser</strong> with three years turning Revit and CAD models into renders, animations and VR walkthroughs. At TMX Transform I helped deliver 40+ VR walkthroughs and interactive scenes used for design validation, bids and client sign-off. Based in{" "}
            <strong style={{ color: "var(--pk-heading)", fontWeight: 500 }}>Brisbane</strong>, Australian citizen, open to remote or relocation.
          </p>
        </div>
      </FadeContent>

      {/* Stats, single horizontal row */}
      <FadeContent duration={900} delay={120} threshold={0.1}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "1px",
            background: "var(--pk-border)",
            border: "0.5px solid var(--pk-border)",
            marginBottom: "1px",
          }}
          className="stats-row"
        >
          {stats.map((s, i) => (
            <div
              key={`stat-${i}`}
              style={{
                background: "var(--pk-bg2)",
                padding: "1rem 1.25rem",
              }}
            >
              <div
                style={{
                  fontSize: "1.75rem",
                  fontWeight: 300,
                  color: "var(--pk-accent)",
                  fontFamily: "var(--pk-mono)",
                  lineHeight: 1,
                  marginBottom: "0.25rem",
                }}
              >
                {"value" in s ? (
                  <>
                    <CountUp to={s.value} duration={1.6} delay={i * 0.1} />
                    {s.suffix}
                  </>
                ) : (
                  s.staticDisplay
                )}
              </div>
              <div style={{ fontSize: "var(--text-label)", color: "var(--pk-muted)", letterSpacing: "0.04em", lineHeight: 1.4 }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>
      </FadeContent>

      {/* Skills, 3×2 card grid */}
      <FadeContent duration={900} delay={240} threshold={0.05}>
      <div id="skills" style={{ borderTop: "0.5px solid var(--pk-border)", paddingTop: "1.5rem", marginTop: "1px" }}>
        <div className="skills-grid">
          {skills.map((s) => (
            <div
              key={s.title}
              style={{
                background: "var(--pk-bg2)",
                padding: "1.25rem",
              }}
            >
              <p style={{ fontSize: "var(--text-body)", fontWeight: 500, color: "var(--pk-heading)", margin: "0 0 0.85rem" }}>
                {s.title}
              </p>
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {s.items.map((item) => (
                  <li key={item} style={{ fontSize: "var(--text-meta)", color: "var(--pk-muted)", lineHeight: 1.8 }}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      </FadeContent>

      <style>{`
        .about-intro {
          display: flex;
          align-items: center;
          gap: clamp(1.25rem, 3vw, 2rem);
        }
        .about-portrait {
          position: relative;
          flex: 0 0 auto;
          width: clamp(120px, 16vw, 200px);
          aspect-ratio: 1 / 1;
          border-radius: 50%;
          overflow: hidden;
        }
        @media (max-width: 560px) {
          .about-intro { flex-direction: column; align-items: flex-start; }
        }
        @media (max-width: 900px) {
          .stats-row { grid-template-columns: repeat(2, 1fr) !important; }
        }
        .skills-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1px;
          background: var(--pk-border);
        }
        @media (max-width: 700px) {
          .skills-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 420px) {
          .skills-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </section>
  );
}
