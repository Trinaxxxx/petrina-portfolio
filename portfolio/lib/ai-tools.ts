export type MediaItem = {
  src: string;
  alt: string;
  type?: "image" | "gif" | "placeholder";
};

export type AiToolStat = { label: string; value: string };

export type AiTool = {
  slug: string;
  title: string;
  subtitle: string;
  tags: string[];
  stats: AiToolStat[];
  summary: string[];
  media: MediaItem[];
  externalLink?: { label: string; href: string };
  caseStudyHref?: string;
};

export const aiTools: AiTool[] = [
  {
    slug: "polymind",
    title: "PolyMind",
    subtitle: "Readiness checks for 3D & BIM models — grounded AI, everything runs in the browser",
    tags: ["Flagship", "Shipped", "Grounded AI", "React / R3F", "Solo Build"],
    stats: [
      { label: "Formats read", value: "IFC → USD" },
      { label: "File upload", value: "None — client-side" },
      { label: "Targets checked", value: "Desktop · Mobile · VR" },
      { label: "Status", value: "Live app" },
    ],
    summary: [
      "Getting a model ready for a web viewer, VR, or a client used to mean opening the scene by hand: find the expensive geometry, spot the platform blockers, track down the missing data, re-export. I built PolyMind to run that whole check in seconds and give the same answer every time. Drop in an IFC, SketchUp, glTF, FBX, OBJ or USD file and it tells you whether the model is ready on each platform — and answers questions about it in plain language.",
      "It reads the whole file, not just the mesh: BIM schema, elements, disciplines, spaces and storeys, plus geometry, materials, textures and naming. From that it gives a per-platform verdict — ready, needs work, or not suitable — and names the single change that unlocks the next target. A visibility heatmap colours the scene from cheap to expensive so you know what to optimise first, and every flag traces back to a published rule ID (GEO-OPEN, OPT-LOD) with its point cost, so the scoring is reproducible by hand and covered by unit tests.",
      "The AI assistant answers only from the model's own report — it cites the rule and the exact number, and has no tools, so names pulled from a file are treated as data, never instructions. Architecturally the source file never leaves the browser: parsing, analysis and scoring all run client-side, and only a small JSON report is sent to a serverless endpoint when you ask a question or share a link. Keys stay server-side, every call is rate-limited, capped and time-boxed, and the whole thing exports to a PDF or read-only link anyone can open without 3D software.",
    ],
    media: [
      { src: "/projects/polymind-bim-data.jpg", alt: "Reads the file — BIM data panel: schema, element counts, disciplines, storeys", type: "image" },
      { src: "/projects/polymind-verdict.jpg", alt: "Platform fit — readiness verdict for desktop, mobile and VR with the biggest fix called out", type: "image" },
      { src: "/projects/polymind-heatmap.jpg", alt: "Heatmap — model coloured cheap-to-expensive, dense geometry lit in orange", type: "image" },
      { src: "/projects/polymind-ai-chat.jpg", alt: "Grounded AI chat — answers citing the geometry score and exact open-edge count", type: "image" },
    ],
    externalLink: { label: "Open the live app ↗", href: "https://poly-mind-two.vercel.app/" },
  },
  {
    slug: "job-search-agent",
    title: "Job Matcher",
    subtitle: "Read the shortlist, not the job board — AI job-shortlisting with an explainable, cost-aware scoring engine",
    tags: ["Working Prototype", "Full-Stack AI", "Explainable AI", "Next.js / Gemini", "Solo Build"],
    stats: [
      { label: "What it does", value: "Scores + ranks + explains" },
      { label: "Engine", value: "Keyword gate → AI read" },
      { label: "AI pass", value: "Google Gemini" },
      { label: "Status", value: "Working prototype" },
    ],
    summary: [
      "An AI job-shortlisting web app. It scores every recent opening against your CV and preferences, ranks the strong fits, and tells you in plain English why each one made the list.",
      "Two-stage by design: a free, deterministic keyword scorer reads every job, and only the best candidates earn a Gemini deep read. Careful-read accuracy without paying to AI-read the whole board. Every score opens a \"why?\", the AI stage never breaks a search, and keys are bring-your-own, encrypted at rest.",
    ],
    media: [
      { src: "/projects/job-matcher-why.png", alt: "Expanded \"why?\" — AI summary plus the keyword scoring breakdown for one role", type: "image" },
      { src: "/projects/job-matcher-results.png", alt: "Ranked results — the shortlist with fit scores and AI / keyword tiers", type: "image" },
      { src: "/projects/job-matcher-dashboard.png", alt: "Dashboard — pipeline funnel and stats", type: "image" },
      { src: "/projects/job-matcher-profile.png", alt: "Profile — the CV and questionnaire that drive the scoring", type: "image" },
    ],
    caseStudyHref: "/ai-tools/job-matcher",
  },
];
