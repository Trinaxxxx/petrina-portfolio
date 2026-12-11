"use client";

const links: { label: string; href: string; target?: string }[] = [
  { label: "Petrina.kinzel@gmail.com", href: "mailto:Petrina.kinzel@gmail.com" },
  { label: "LinkedIn ↗", href: "https://www.linkedin.com/in/petrinakinzel", target: "_blank" },
  { label: "GitHub ↗", href: "https://github.com/Trinaxxxx", target: "_blank" },
];

const location = "Brisbane, Australia";

export default function Contact() {
  return (
    <>
      <section
        id="contact"
        style={{
          position: "relative",
          borderTop: "0.5px solid var(--pk-border)",
          textAlign: "center",
          overflow: "hidden",
        }}
      >
        {/* Content — held to the same padding-inclusive content column as every
            other section (padding on the max-width box) so the closer lines up
            with the page instead of spanning full width. */}
        <div style={{ position: "relative", zIndex: 1, maxWidth: "var(--section-max)", margin: "0 auto", padding: "var(--section-pad-y) var(--section-pad-x)" }}>

          <h2
            style={{
              fontSize: "clamp(2rem, 5vw, 4rem)",
              fontWeight: 300,
              letterSpacing: "-0.02em",
              marginBottom: "1rem",
              textWrap: "balance",
            } as React.CSSProperties}
          >
            Let&rsquo;s connect.
          </h2>
          <p style={{ color: "var(--pk-muted)", fontSize: "var(--text-lead)", lineHeight: 1.55, maxWidth: "46ch", margin: "0 auto 2.5rem" }}>
            Open to 3D Visualisation Artist roles across the 3D environment space. Happy to chat about a project or a role.
          </p>

          <div style={{ display: "flex", justifyContent: "center", gap: "1rem", flexWrap: "wrap" }}>
            {links.map((l) => (
              <a
                key={l.label}
                href={l.href}
                target={l.target}
                rel={l.target ? "noopener noreferrer" : undefined}
                className="tap-target pk-sweep"
                style={{
                  fontFamily: "var(--pk-mono)",
                  fontSize: "12px",
                  color: "var(--pk-muted)",
                  textDecoration: "none",
                  letterSpacing: "0.08em",
                  padding: "0.6rem 1.2rem",
                  border: "0.5px solid var(--pk-border-accent)",
                  borderRadius: "1px",
                  transition: "color var(--dur-mid) var(--ease-out-quart), border-color var(--dur-mid) var(--ease-out-quart)",
                }}
                onMouseEnter={(e) => {
                  // Sweep fills ash, so the label flips to ink-black (AA-safe).
                  e.currentTarget.style.color = "var(--pk-bg)";
                  e.currentTarget.style.borderColor = "var(--pk-accent)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = "var(--pk-muted)";
                  e.currentTarget.style.borderColor = "var(--pk-border-accent)";
                }}
                onFocus={(e) => {
                  e.currentTarget.style.color = "var(--pk-bg)";
                  e.currentTarget.style.borderColor = "var(--pk-accent)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.color = "var(--pk-muted)";
                  e.currentTarget.style.borderColor = "var(--pk-border-accent)";
                }}
              >
                {l.label}
              </a>
            ))}
            <span
              className="tap-target"
              style={{
                fontFamily: "var(--pk-mono)",
                fontSize: "12px",
                color: "var(--pk-muted)",
                letterSpacing: "0.08em",
                padding: "0.6rem 1.2rem",
                border: "0.5px solid var(--pk-border-accent)",
                borderRadius: "1px",
              }}
            >
              {location}
            </span>
          </div>
        </div>
      </section>

      <footer
        style={{
          borderTop: "0.5px solid var(--pk-border)",
        }}
      >
        <div
          style={{
            maxWidth: "var(--section-max)",
            margin: "0 auto",
            padding: "2rem var(--section-pad-x)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: "var(--pk-mono)",
            fontSize: "11px",
            color: "var(--pk-muted)",
            letterSpacing: "0.06em",
            flexWrap: "wrap",
            gap: "0.5rem",
          }}
        >
          <span>Petrina Kinzel — 3D Visualisation Artist</span>
          <span>© 2026 · Built for real-time</span>
        </div>
      </footer>
    </>
  );
}
