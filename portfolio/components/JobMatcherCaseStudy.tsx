"use client";

import Link from "next/link";
import FadeContent from "@/components/FadeContent";

/* ── Shared bits ─────────────────────────────────────────────────────────── */

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontFamily: "var(--pk-mono)",
        fontSize: "11px",
        color: "var(--pk-accent)",
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        marginBottom: "0.75rem",
        display: "flex",
        alignItems: "center",
        gap: "0.75rem",
      }}
    >
      {children}
      <span style={{ display: "block", height: "0.5px", width: "48px", background: "var(--pk-accent)" }} />
    </div>
  );
}

function H2({ children }: { children: React.ReactNode }) {
  return (
    <h2 style={{ fontSize: "clamp(1.6rem, 3vw, 2.4rem)", fontWeight: 300, letterSpacing: "-0.02em", lineHeight: 1.15, marginBottom: "1.25rem" }}>
      {children}
    </h2>
  );
}

function Figure({ src, alt, caption, feature }: { src: string; alt: string; caption: string; feature?: boolean }) {
  return (
    <figure style={{ margin: 0 }}>
      <div
        style={{
          background: "var(--pk-bg3)",
          border: feature ? "0.5px solid var(--pk-border-accent)" : "0.5px solid var(--pk-border)",
          overflow: "hidden",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} loading="lazy" style={{ width: "100%", height: "auto", display: "block" }} />
      </div>
      <figcaption
        style={{
          fontFamily: "var(--pk-mono)",
          fontSize: feature ? "12px" : "11px",
          color: feature ? "var(--pk-text)" : "var(--pk-muted)",
          letterSpacing: "0.06em",
          lineHeight: 1.6,
          padding: "0.7rem 0.1rem",
        }}
      >
        {caption}
      </figcaption>
    </figure>
  );
}

const TAGS = [
  "Next.js · React 19",
  "TypeScript",
  "Prisma + Postgres",
  "Google Gemini",
  "Apify",
  "Inngest",
  "Upstash",
];

const FUNNEL = [
  { n: "312", label: "Roles scraped" },
  { n: "312", label: "Keyword-scored" },
  { n: "25", label: "Sent to AI" },
  { n: "12", label: "Ranked shortlist" },
];

const IMPACTS = [
  { k: "Active job seekers", v: "Mid-to-senior professionals drowning in high-volume boards and decision fatigue." },
  { k: "Career changers", v: "People who cannot easily judge their fit across unfamiliar fields." },
  { k: "Firm dealbreakers", v: "Anyone remote-only, with a salary floor, or avoiding \"commission-only\" who loses hours filtering by hand." },
  { k: "Hiring managers (you)", v: "Technical leads judging my ability to design cost-aware, explainable, production-minded AI systems." },
];

const SOLUTIONS = [
  { pain: "Volume", fix: "Scores every recent posting against the person's real CV and structured preferences. Nothing goes unread." },
  { pain: "\"Just use AI on everything\" is expensive", fix: "A keyword gate means only the best candidates cost an AI call. A real engineering decision, not a shortcut." },
  { pain: "\"I don't know why this fits\"", fix: "Plain-English per-role explanations, plus the keyword reasons behind every score." },
  { pain: "AI is flaky, costly, a black box", fix: "Deterministic fallback, bring-your-own-key, and a search that never fails on the AI stage." },
  { pain: "Noise", fix: "Hard filters drop dealbreakers, under-floor salaries, and the wrong seniority up front." },
  { pain: "\"It is just a list\"", fix: "Pipeline tracking and CSV export turn results into a workflow." },
];

const TRADEOFFS = [
  { h: "Cheap first, smart second", b: "A deterministic keyword scorer reads every job for free. Only the top-ranked roles earn a Gemini deep read. Careful-read accuracy without paying to AI-read the whole board." },
  { h: "Graceful degradation over a hard AI dependency", b: "If the key is missing or one job errors, that job quietly falls back to its keyword score. A search never dies at the AI stage." },
  { h: "BYOK and encryption over a shared key", b: "Searches run on the user's own scraping quota. Keys are encrypted at rest with AES-256-GCM, never pooled." },
  { h: "A no-signup demo to prove value instantly", b: "One click to a ranked shortlist against a sample CV. Guest data auto-deletes after 7 days for GDPR/CCPA hygiene." },
  { h: "An evidence-first AI prompt", b: "The model cites the CV and caps aspirational stretches, so a \"why\" is grounded, not flattering." },
  { h: "What I chose NOT to build", b: "No auto-apply or spray-and-send. The agent ranks and explains. The human still owns the decision to apply." },
];

/* ── Page ────────────────────────────────────────────────────────────────── */

export default function JobMatcherCaseStudy() {
  return (
    <>
      <style>{`
        .jm-wrap { max-width: 1100px; margin: 0 auto; padding-left: clamp(1.25rem, 5vw, 3rem); padding-right: clamp(1.25rem, 5vw, 3rem); }
        .jm-funnel { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; background: var(--pk-border); border: 0.5px solid var(--pk-border-accent); }
        .jm-funnel > div { background: var(--pk-bg2); padding: 1.75rem 1.25rem; }
        .jm-two { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: var(--pk-border); border: 0.5px solid var(--pk-border); }
        .jm-two > div { background: var(--pk-bg); padding: 2rem; }
        .jm-sol { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; background: var(--pk-border); border: 0.5px solid var(--pk-border); }
        .jm-sol > div { background: var(--pk-bg); padding: 1.75rem; }
        .jm-gallery { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; }
        .jm-span { grid-column: 1 / -1; }
        .jm-arrow { color: var(--pk-muted); }
        @media (max-width: 820px) {
          .jm-funnel { grid-template-columns: 1fr 1fr; }
          .jm-two { grid-template-columns: 1fr; }
          .jm-sol { grid-template-columns: 1fr; }
          .jm-gallery { grid-template-columns: 1fr; }
          .jm-arrow { display: none; }
        }
      `}</style>

      {/* ── Hero ────────────────────────────────────────────────────────────── */}
      <section style={{ borderBottom: "0.5px solid var(--pk-border)" }}>
        <div className="jm-wrap" style={{ paddingTop: "clamp(2.5rem, 7vw, 4.5rem)", paddingBottom: "clamp(2rem, 5vw, 3rem)" }}>
          {/* Breadcrumb */}
          <div style={{ fontFamily: "var(--pk-mono)", fontSize: "11px", letterSpacing: "0.1em", color: "var(--pk-muted)", marginBottom: "2rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <Link href="/ai-tools" style={{ color: "var(--pk-muted)", textDecoration: "none" }}>← AI tooling</Link>
            <span>/</span>
            <span style={{ color: "var(--pk-text)" }}>Job Matcher</span>
          </div>

          <div style={{ fontFamily: "var(--pk-mono)", fontSize: "11px", color: "var(--pk-accent)", letterSpacing: "0.18em", textTransform: "uppercase", marginBottom: "1rem" }}>
            AI case study · Working prototype · Cost-aware, explainable
          </div>
          <h1 style={{ fontSize: "clamp(2.4rem, 6vw, 4.5rem)", fontWeight: 300, letterSpacing: "-0.025em", lineHeight: 1.02, marginBottom: "1rem" }}>
            Read the shortlist,<br />not the job board.
          </h1>
          <p style={{ fontSize: "clamp(1rem, 2vw, 1.3rem)", fontWeight: 300, color: "var(--pk-muted)", lineHeight: 1.5, maxWidth: "640px", marginBottom: "1.75rem" }}>
            An AI job-shortlisting app. It scores every recent opening against your CV and preferences, ranks the strong fits, and tells you in plain English why each one made the list.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            {TAGS.map((t, i) => (
              <span
                key={t}
                style={{
                  fontFamily: "var(--pk-mono)",
                  fontSize: "10px",
                  letterSpacing: "0.06em",
                  padding: "4px 10px",
                  border: `0.5px solid ${i === 0 ? "var(--pk-accent)" : "var(--pk-border-accent)"}`,
                  color: i === 0 ? "var(--pk-accent)" : "var(--pk-muted)",
                  borderRadius: "2px",
                }}
              >
                {t}
              </span>
            ))}
          </div>
        </div>

        {/* Hero screenshot */}
        <div className="jm-wrap" style={{ paddingBottom: "clamp(2rem, 5vw, 3.5rem)" }}>
          <Figure
            src="/projects/job-matcher-hero.png"
            alt="Job Matcher landing page with sample matches ranked by fit"
            caption="Landing. One click to a ranked shortlist, each role tagged AI-reviewed or keyword-only."
            feature
          />
        </div>
      </section>

      {/* ── Funnel strip ────────────────────────────────────────────────────── */}
      <div style={{ background: "var(--pk-bg2)", borderBottom: "0.5px solid var(--pk-border)" }}>
        <div className="jm-wrap" style={{ paddingTop: "2.5rem", paddingBottom: "2.5rem" }}>
          <div style={{ fontFamily: "var(--pk-mono)", fontSize: "10px", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--pk-muted)", marginBottom: "1.25rem" }}>
            The built-in demo funnel · illustrative, not production metrics
          </div>
          <div className="jm-funnel">
            {FUNNEL.map((f, i) => (
              <div key={f.label}>
                <div style={{ fontFamily: "var(--pk-mono)", fontSize: "clamp(1.8rem, 3vw, 2.6rem)", fontWeight: 300, color: "var(--pk-accent)", lineHeight: 1, marginBottom: "0.5rem", display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
                  {f.n}
                  {i < FUNNEL.length - 1 && <span className="jm-arrow" style={{ fontSize: "1rem" }}>→</span>}
                </div>
                <div style={{ fontFamily: "var(--pk-mono)", fontSize: "10px", letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--pk-muted)" }}>
                  {f.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Overview & role ─────────────────────────────────────────────────── */}
      <section className="jm-wrap" style={{ paddingTop: "clamp(3.5rem, 7vw, 5.5rem)", paddingBottom: "clamp(2.5rem, 5vw, 3.5rem)" }}>
        <FadeContent duration={700}>
          <SectionLabel>Overview &amp; role</SectionLabel>
          <H2>A careful read of the whole board, at keyword-scan cost.</H2>
          <p style={{ fontSize: "15px", color: "var(--pk-muted)", lineHeight: 1.85, maxWidth: "720px", marginBottom: "0.75rem" }}>
            Job Matcher is a full-stack AI web app that scores, ranks, and explains recent job openings against a person&apos;s CV.
          </p>
          <p style={{ fontSize: "15px", color: "var(--pk-muted)", lineHeight: 1.85, maxWidth: "720px" }}>
            Sole designer and full-stack builder. I architected and shipped it end to end with AI assistance, owning product, UX, scoring logic, AI integration, and infrastructure.
          </p>
        </FadeContent>
      </section>

      {/* ── Problem & goal ──────────────────────────────────────────────────── */}
      <section style={{ background: "var(--pk-bg2)", borderTop: "0.5px solid var(--pk-border)", borderBottom: "0.5px solid var(--pk-border)" }}>
        <div className="jm-wrap" style={{ paddingTop: "clamp(3.5rem, 7vw, 5rem)", paddingBottom: "clamp(3.5rem, 7vw, 5rem)" }}>
          <FadeContent duration={700}>
            <SectionLabel>The problem &amp; goal</SectionLabel>
            <H2>Job boards optimise for volume, not fit.</H2>
            <p style={{ fontSize: "15px", color: "var(--pk-muted)", lineHeight: 1.85, maxWidth: "720px", marginBottom: "0.75rem" }}>
              Job seekers face hundreds of near-duplicate listings, blunt keyword filters, and an &quot;easy apply&quot; culture that rewards spray-and-pray. They cannot tell which roles realistically fit, or why.
            </p>
            <p style={{ fontSize: "15px", color: "var(--pk-text)", lineHeight: 1.85, maxWidth: "720px", fontWeight: 400 }}>
              The goal: turn &quot;read 300 listings&quot; into &quot;read the 12 that matter, each with a reason,&quot; without the cost of AI-reading everything.
            </p>
          </FadeContent>
        </div>
      </section>

      {/* ── Who it impacts ──────────────────────────────────────────────────── */}
      <section className="jm-wrap" style={{ paddingTop: "clamp(3.5rem, 7vw, 5rem)", paddingBottom: "clamp(3.5rem, 7vw, 5rem)" }}>
        <FadeContent duration={700}>
          <SectionLabel>Who it impacts</SectionLabel>
          <H2>Built for people drowning in volume.</H2>
        </FadeContent>
        <FadeContent duration={800} delay={80}>
          <div className="jm-two">
            {IMPACTS.map((it) => (
              <div key={it.k}>
                <div style={{ fontSize: "15px", fontWeight: 500, color: "var(--pk-text)", marginBottom: "0.6rem", letterSpacing: "-0.01em" }}>
                  {it.k}
                </div>
                <div style={{ fontSize: "13px", color: "var(--pk-muted)", lineHeight: 1.8 }}>{it.v}</div>
              </div>
            ))}
          </div>
        </FadeContent>
      </section>

      {/* ── How it solves the issues ────────────────────────────────────────── */}
      <section style={{ background: "var(--pk-bg2)", borderTop: "0.5px solid var(--pk-border)", borderBottom: "0.5px solid var(--pk-border)" }}>
        <div className="jm-wrap" style={{ paddingTop: "clamp(3.5rem, 7vw, 5rem)", paddingBottom: "clamp(3.5rem, 7vw, 5rem)" }}>
          <FadeContent duration={700}>
            <SectionLabel>How it solves the issues</SectionLabel>
            <H2>Every pain, met by a specific decision.</H2>
          </FadeContent>
          <FadeContent duration={800} delay={80}>
            <div className="jm-sol">
              {SOLUTIONS.map((s) => (
                <div key={s.pain}>
                  <div style={{ fontFamily: "var(--pk-mono)", fontSize: "10px", letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--pk-accent)", marginBottom: "0.7rem" }}>
                    {s.pain}
                  </div>
                  <div style={{ fontSize: "13px", color: "var(--pk-muted)", lineHeight: 1.8 }}>{s.fix}</div>
                </div>
              ))}
            </div>
          </FadeContent>
        </div>
      </section>

      {/* ── Process & trade-offs ────────────────────────────────────────────── */}
      <section className="jm-wrap" style={{ paddingTop: "clamp(3.5rem, 7vw, 5rem)", paddingBottom: "clamp(3.5rem, 7vw, 5rem)" }}>
        <FadeContent duration={700}>
          <SectionLabel>Process &amp; key trade-offs</SectionLabel>
          <H2>The engineering decisions that matter.</H2>
        </FadeContent>
        <div style={{ display: "grid", gap: "1px", background: "var(--pk-border)", border: "0.5px solid var(--pk-border)" }}>
          {TRADEOFFS.map((t, i) => (
            <FadeContent key={t.h} duration={600} delay={i * 50}>
              <div style={{ background: "var(--pk-bg)", padding: "1.6rem 1.75rem", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "0.4rem" }}>
                <div style={{ fontSize: "15px", fontWeight: 500, color: "var(--pk-text)", letterSpacing: "-0.01em" }}>
                  <span style={{ fontFamily: "var(--pk-mono)", fontSize: "11px", color: "var(--pk-accent)", marginRight: "0.75rem" }}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {t.h}
                </div>
                <div style={{ fontSize: "13px", color: "var(--pk-muted)", lineHeight: 1.8 }}>{t.b}</div>
              </div>
            </FadeContent>
          ))}
        </div>
      </section>

      {/* ── The solution (gallery) ──────────────────────────────────────────── */}
      <section style={{ background: "var(--pk-bg2)", borderTop: "0.5px solid var(--pk-border)", borderBottom: "0.5px solid var(--pk-border)" }}>
        <div className="jm-wrap" style={{ paddingTop: "clamp(3.5rem, 7vw, 5rem)", paddingBottom: "clamp(3.5rem, 7vw, 5rem)" }}>
          <FadeContent duration={700}>
            <SectionLabel>The solution</SectionLabel>
            <H2>What it looks like in use.</H2>
          </FadeContent>

          {/* Feature shot — the "why?" expansion */}
          <FadeContent duration={800} delay={60}>
            <div style={{ marginBottom: "2rem" }}>
              <Figure
                src="/projects/job-matcher-why.png"
                alt="A role expanded to show the AI summary and the keyword scoring breakdown"
                caption="The hero shot: open any score and you get the AI summary plus the keyword reasons (+24 skills match, salary in EUR not compared to your floor). Explainable by design."
                feature
              />
            </div>
          </FadeContent>

          <FadeContent duration={800} delay={120}>
            <div className="jm-gallery">
              <Figure
                src="/projects/job-matcher-results.png"
                alt="The ranked results list with fit scores and tiers"
                caption="Ranked results. Fit scores, AI and keyword tiers, and a one-click status on every row."
              />
              <Figure
                src="/projects/job-matcher-dashboard.png"
                alt="Dashboard with pipeline funnel and stats"
                caption="Dashboard. Pipeline funnel (New to Offer), strong-fit count, and a setup checklist."
              />
              <Figure
                src="/projects/job-matcher-profile.png"
                alt="Profile with CV upload and questionnaire that drive scoring"
                caption="Profile. The CV and structured questionnaire (skills, dealbreakers, salary floor, remote) that drive the scoring."
              />
              <Figure
                src="/projects/job-matcher-cv.png"
                alt="The sample CV the demo scores against"
                caption="The sample CV the one-click demo runs against."
              />
            </div>
          </FadeContent>
        </div>
      </section>

      {/* ── Impact on the target audience ───────────────────────────────────── */}
      <section className="jm-wrap" style={{ paddingTop: "clamp(3.5rem, 7vw, 5rem)", paddingBottom: "clamp(3rem, 6vw, 4rem)" }}>
        <FadeContent duration={700}>
          <SectionLabel>Impact on the target audience</SectionLabel>
          <H2>Hundreds of listings, collapsed into a ranked handful.</H2>
        </FadeContent>

        <FadeContent duration={800} delay={60}>
          <div className="jm-two" style={{ marginBottom: "2.5rem" }}>
            <div>
              <div style={{ fontSize: "15px", fontWeight: 500, color: "var(--pk-text)", marginBottom: "0.6rem" }}>For the job seeker</div>
              <div style={{ fontSize: "13px", color: "var(--pk-muted)", lineHeight: 1.8 }}>
                Less decision fatigue, faster triage, higher-quality applications, and confidence in why to apply. Each shortlisted role comes with a reason attached.
              </div>
            </div>
            <div>
              <div style={{ fontSize: "15px", fontWeight: 500, color: "var(--pk-text)", marginBottom: "0.6rem" }}>What it demonstrates about me</div>
              <div style={{ fontSize: "13px", color: "var(--pk-muted)", lineHeight: 1.8 }}>
                Cost-aware AI architecture, explainable-AI UX, graceful degradation, privacy-by-design, and shipping a full-stack AI product solo with AI assistance.
              </div>
            </div>
          </div>
        </FadeContent>

        <FadeContent duration={800} delay={120}>
          <div style={{ border: "0.5px solid var(--pk-border-accent)", background: "var(--pk-bg2)", padding: "1.75rem 2rem" }}>
            <div style={{ fontFamily: "var(--pk-mono)", fontSize: "10px", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--pk-accent)", marginBottom: "0.75rem" }}>
              Reflection · what I would do next
            </div>
            <div style={{ fontSize: "14px", color: "var(--pk-muted)", lineHeight: 1.85, maxWidth: "720px" }}>
              Real-user validation, tuning the keyword-to-AI gate thresholds against outcomes, and a richer feedback loop so the system learns from which matches actually convert.
            </div>
          </div>
        </FadeContent>
      </section>

      {/* ── Footer CTA ──────────────────────────────────────────────────────── */}
      <section style={{ borderTop: "0.5px solid var(--pk-border)" }}>
        <div
          className="jm-wrap"
          style={{ paddingTop: "3rem", paddingBottom: "3rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1.25rem" }}
        >
          <Link href="/ai-tools" style={{ fontFamily: "var(--pk-mono)", fontSize: "13px", color: "var(--pk-copper)", textDecoration: "none", letterSpacing: "0.06em" }}>
            ← Back to AI tooling
          </Link>
          <span style={{ fontFamily: "var(--pk-mono)", fontSize: "11px", color: "var(--pk-muted)", letterSpacing: "0.08em" }}>
            Working prototype · live demo coming soon
          </span>
        </div>
      </section>
    </>
  );
}
