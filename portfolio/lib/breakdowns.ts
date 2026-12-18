export type MediaItem = {
  src: string;
  alt: string;
  type?: "image" | "gif" | "placeholder";
};

export type BreakdownStat = { label: string; value: string };

export type Breakdown = {
  slug: string;
  title: string;
  subtitle: string;
  tags: string[];
  stats: BreakdownStat[];
  summary: string[];
  media: MediaItem[];
  caseStudyHref?: string;
  /** Shows the Revit vs Alpha Planes 3D comparison above the media. */
  viewer?: { poster: string; posterAlt: string; fullViewerHref: string };
  externalLink?: { label: string; href: string };
};

export const breakdowns: Breakdown[] = [
  {
    slug: "alpha-planes",
    title: "Alpha Planes: Real-Time Optimisation",
    subtitle: "Baking Revit geometry into alpha-mapped planes to hit standalone VR frame budgets",
    tags: ["Case Study", "Optimisation", "VR Profiling", "Texture Baking"],
    stats: [
      { label: "Frame Time", value: "27 ms → 14 ms" },
      { label: "Triangles per unit, at distance", value: "1,846 → 64" },
      { label: "FPS Gain", value: "37 → 72 FPS" },
      { label: "Scale", value: "1,000+ instances" },
    ],
    summary: [
      "Solved GPU-critical performance failures in standalone VR by developing the Alpha Planes pipeline, baking complex Revit geometry into optimised alpha-mapped planes that maintain photorealistic density at a fraction of the polygon cost.",
      "The warehouse had 1,000+ instanced rack units. Each rack was a dense Revit import with thousands of polygons. At scale this made real-time rendering impossible. Alpha Planes replaced each rack with a 4-plane card set (Top, Side, Middle, Front) baked at high resolution.",
      "Frame time dropped from 27 ms to 14 ms (37 to 72 FPS), clearing the standalone VR requirement. GPU load fell from 99% to about 55%.",
    ],
    media: [
      { src: "/projects/alphaplanes-lod.png",      alt: "Alpha Planes, LOD chain across 3 detail levels" },
      { src: "/projects/alphamass-breakdown.png",  alt: "Pod component breakdown, Top / Side / Middle / Front" },
      { src: "/projects/alphamass-bts.png",        alt: "Production BTS, Blender optimisation workflow" },
    ],
    caseStudyHref: "/case-study/alpha-planes",
    viewer: {
      poster: "/projects/alphaplanes-viewer-compare.webp",
      posterAlt: "Detailed rack geometry beside the Alpha Planes version in the 3D viewer",
      fullViewerHref: "/case-study/alpha-planes#overview",
    },
  },
  {
    slug: "tmx",
    title: "Multi-Platform Spatial Environments (VR, Web & Render)",
    subtitle: "Technical lead on the international TMX Metaverse launch, Bangkok",
    tags: ["VR", "Web", "Render", "Real-Time", "Live Event"],
    stats: [
      { label: "Platform", value: "VR · Web · Render" },
      { label: "Location", value: "Bangkok, TH" },
      { label: "Role", value: "Technical Lead" },
    ],
    summary: [
      "Led the 2-month technical build for the international TMX Metaverse launch in Bangkok. Responsible for the full production pipeline from asset creation through to live VR deployment.",
      "Built each spatial environment once and delivered it across three channels (real-time VR, in-browser web and offline render) for 200+ high-level stakeholders across a 5-day live event. The VR builds required locked real-time performance on standalone hardware with no room for frame drops during live demos.",
      "Also prepared and coached Executive Heads on VR presentation delivery, ensuring the technology worked flawlessly in front of an audience seeing VR for the first time.",
    ],
    media: [
      { src: "/projects/tmx-meta-1.webp", alt: "TMX automated facility, exterior aerial with exposed high-bay racking" },
      { src: "/projects/tmx-meta-3.webp", alt: "TMX facility, aerial view with multi-storey car park" },
      { src: "/projects/tmx-meta-2.webp", alt: "TMX facility, top-down site plan" },
      { src: "/projects/tmx-meta-4.webp", alt: "TMX workshop interior, vehicle alignment-hoist bays" },
      { src: "/projects/tmx-meta-5.webp", alt: "TMX workshop interior, service vehicle line-up" },
      { src: "/projects/tmx-p2-2.png", alt: "TMX VR environment, real-time environment detail" },
      { src: "/projects/tmx-p1-1.png", alt: "TMX VR Environment, Project 1, shot 1" },
      { src: "/projects/tmx-p1-3.png", alt: "TMX VR Environment, Project 1, shot 3" },
      { src: "/projects/tmx-p2-1.png", alt: "TMX VR Environment, Project 2, shot 1" },
      { src: "/projects/tmx-p2-3.png", alt: "TMX VR Environment, Project 2, shot 3" },
    ],
  },
];

export function getBreakdown(slug: string): Breakdown | undefined {
  return breakdowns.find((b) => b.slug === slug);
}
