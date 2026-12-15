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
  /** Keeps the entry (and its route) but leaves it out of every list. */
  hidden?: boolean;
};

const allAiTools: AiTool[] = [
  {
    slug: "polymind",
    title: "PolyMind",
    subtitle: "Readiness checks for 3D and BIM models. Grounded AI, and everything runs in the browser.",
    tags: ["Flagship", "Shipped", "Grounded AI", "React / R3F", "Solo Build"],
    stats: [
      { label: "Formats read", value: "IFC → USD" },
      { label: "File upload", value: "None, client-side" },
      { label: "Targets checked", value: "Desktop · Mobile · VR" },
      { label: "Status", value: "Live app" },
    ],
    summary: [
      "Getting a model ready for a web viewer, VR, or a client used to mean opening the scene by hand: find the expensive geometry, spot the platform blockers, track down the missing data, re-export. I built PolyMind to run that whole check in seconds and give the same answer every time. Drop in an IFC, SketchUp, glTF, FBX, OBJ or USD file and it tells you whether the model is ready on each platform, and answers questions about it in plain language.",
      "It reads the whole file, not just the mesh: BIM schema, elements, disciplines, spaces and storeys, plus geometry, materials, textures and naming. From that it gives a per-platform verdict (ready, needs work, or not suitable) and names the single change that unlocks the next target. A visibility heatmap colours the scene from cheap to expensive so you know what to optimise first, and every flag traces back to a published rule ID (GEO-OPEN, OPT-LOD) with its point cost, so the scoring is reproducible by hand and covered by unit tests.",
      "The AI assistant answers only from the model's own report: it cites the rule and the exact number, and has no tools, so names pulled from a file are treated as data, never instructions. Architecturally the source file never leaves the browser: parsing, analysis and scoring all run client-side, and only a small JSON report is sent to a serverless endpoint when you ask a question or share a link. Keys stay server-side, every call is rate-limited, capped and time-boxed, and the whole thing exports to a PDF or read-only link anyone can open without 3D software.",
    ],
    media: [
      { src: "/projects/polymind-bim-data.jpg", alt: "Reads the file: BIM data panel with schema, element counts, disciplines, storeys", type: "image" },
      { src: "/projects/polymind-verdict.jpg", alt: "Platform fit: readiness verdict for desktop, mobile and VR with the biggest fix called out", type: "image" },
      { src: "/projects/polymind-heatmap.jpg", alt: "Heatmap: model coloured cheap-to-expensive, dense geometry lit in orange", type: "image" },
      { src: "/projects/polymind-ai-chat.jpg", alt: "Grounded AI chat: answers citing the geometry score and exact open-edge count", type: "image" },
    ],
    externalLink: { label: "Open the live app ↗", href: "https://poly-mind-two.vercel.app/" },
    caseStudyHref: "/case-study/polymind",
  },
  {
    slug: "job-search-agent",
    hidden: true,
    title: "Job Matcher",
    subtitle: "A full-stack AI web app that scores, ranks and explains job matches. Designed and built solo with Next.js, TypeScript, Postgres and Gemini.",
    tags: ["Working Prototype", "Full-Stack AI", "Explainable AI", "Next.js / Gemini", "Solo Build"],
    stats: [
      { label: "What it does", value: "Scores + ranks + explains" },
      { label: "Engine", value: "Keyword gate, then AI read" },
      { label: "AI pass", value: "Google Gemini" },
      { label: "Status", value: "Working prototype" },
    ],
    summary: [
      "Job boards bury you in hundreds of near-duplicate listings. Job Matcher reads every recent opening against your CV, ranks the roles that genuinely fit, and gives each one a plain-English reason to apply. Hours of triage collapse into a shortlist you can act on.",
      "I owned the whole build: product, UX, scoring logic, AI integration and infrastructure. The core is a cost-aware two-stage engine. A free keyword pass reads every job, then only the top roles get a Gemini deep read, so AI spend stays low without losing accuracy. It ships with explainable scores, a deterministic fallback so a search never fails on the AI stage, and privacy-by-design with encrypted bring-your-own keys.",
      "Stack: Next.js (App Router, React 19), TypeScript, Prisma and Postgres, Google Gemini, Apify for job scraping, Inngest for the background queue, and Upstash for rate limiting.",
    ],
    media: [
      { src: "/projects/job-matcher-why.png", alt: "Expanded why panel: the AI summary plus the keyword scoring breakdown for one role", type: "image" },
      { src: "/projects/job-matcher-results.png", alt: "Ranked results: the shortlist with fit scores and AI or keyword tiers", type: "image" },
      { src: "/projects/job-matcher-dashboard.png", alt: "Dashboard: pipeline funnel and stats", type: "image" },
      { src: "/projects/job-matcher-profile.png", alt: "Profile: the CV and questionnaire that drive the scoring", type: "image" },
    ],
    caseStudyHref: "/ai-tools/job-matcher",
  },
];

export const aiTools: AiTool[] = allAiTools.filter((t) => !t.hidden);
