# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
# Dev server (run from portfolio/ directory)
npm run dev          # starts on :3000

# Type check
npx tsc --noEmit

# Build
npm run build
```

The `.claude/launch.json` (at repo root) runs `npm run dev` from `portfolio/` on port 3000. Clear `.next/` and restart the preview server if the compiler serves stale output after component swaps.

## Architecture

**Single-page home** (`app/page.tsx`) — vertical stack:
`Nav → Hero → About → Projects → AiWork → Environment → Process → Achievements → Contact`

**Case study route** (`app/case-study/[slug]/page.tsx`) — async server component that awaits `params`, resolves slug via `lib/case-studies.ts`, returns `notFound()` if missing. Content rendered by `components/CaseStudyPage.tsx` (client component).

`three` is back (2026-12-18) for the Alpha Planes 3D viewer, used as plain three.js (no `@react-three/fiber`) and loaded only when a visitor clicks the viewer's launch button. See "Alpha Planes 3D viewer" below.

---

### Styling rule — no Tailwind classes in components

All component styling uses inline `style={{ }}` with CSS custom properties. Tailwind v4 is configured via `@theme` in `globals.css` (no `tailwind.config.ts`). Tailwind utilities appear in `layout.tsx` (body classes) and `nav.tsx` (responsive show/hide: `hidden md:flex`, `md:hidden`) — nowhere else.

**Theme vars** (defined in `globals.css :root`, Ink Gallery color-role system reworked 2026-09-17):
```
--pk-bg / --pk-bg2 / --pk-bg3      #10141e ink-black base / #181d29 lifted-ink card / #232838 ink feature panel
--pk-border / --pk-border-accent   ash-tinted borders rgba(185,208,199, 0.10 / 0.22)
--pk-text / --pk-heading           #dbdcdb alabaster body / #f7efed parchment headings (h1–h3 set globally)
--pk-muted                         #9aa3b1 cool grey — passes 4.5:1 on all three dark surfaces
--pk-accent                        #b9d0c7 ash-grey — "data": brand mark, stats, tags (outline chips), section labels
--pk-copper                        #f7efed parchment — "action": CTA fills, links
--pk-mono                          JetBrains Mono stack
```
(`--pk-copper` keeps its name for compatibility; it now holds parchment, not copper.)
Model: black page + near-white text is the default (a dark gallery backdrop for 3D art). The ash/alabaster/parchment tones are LIGHT ACCENTS.
**PAIRING RULE (contrast):** any element whose *background* is a light accent (`--pk-accent` ash or `--pk-copper` parchment) MUST set its text to `var(--pk-bg)` (ink-black) — e.g. the hero primary CTA does `background: var(--pk-copper); color: var(--pk-bg)`. Light accent used as *text/border/decoration* on a dark surface needs no pairing (all pass AA). Every current pairing verified AA 2026-09-17.

Media queries go in a `<style>` block inside the component (see `projects.tsx`, `CaseStudyPage.tsx`).

---

### Client components

Any component using event handlers, `useState`, `useEffect`, or `useRef` must have `"use client"` as the first line.

---

### React Bits components

Installed via `npx shadcn@latest add "@react-bits/ComponentName-TS-CSS"`. Registry in `components.json`.

| File | Purpose |
|---|---|
| `CountUp.tsx` | Animates stat numbers on scroll-into-view via `motion/react` springs. Returns a `<span>`. |
| `FadeContent.tsx` | GSAP + ScrollTrigger fade-in wrapper. Sets `visibility: hidden` initially. |
| `SpotlightCard.tsx` + `.css` | Cursor-tracking radial spotlight. `.css` stripped to `position: relative; overflow: hidden` only. |
| `Silk.tsx` | WebGL silk-shader canvas via `@react-three/fiber`. `frameloop="always"` — blocks screenshot tools. |
| `Stepper.tsx` + `.css` | Installed but not used on any page. Colors patched to sage green. |

Animation deps: `motion` (v12), `gsap` + `gsap/ScrollTrigger`, `three` (Alpha Planes viewer only).

`components/ui/` contains shadcn primitives (Badge, Button, Card, Separator, NavigationMenu). `Badge` is actively used in `projects.tsx`. Check here before installing a component that may already exist.

---

### Key component notes

**`nav.tsx`** — Fixed. Custom vertical scroll progress indicator at `right: 20px`, `zIndex: 50`.

**`projects.tsx`** — `SpotlightCard` per project. Odd-indexed cards use `direction: rtl` for alternating layout. `caseStudy` field on a project renders a "Read Case Study →" link.

**`about.tsx`** — Stats data uses union: `{ value: number; suffix: string } | { staticDisplay: string }`. The `1:1` stat is static.

**`achievements.tsx`** — LinkedIn embed must use `?compact=1` (not `?collapsed=1`).

**`CaseStudyPage.tsx`** — Case study layout. Uses `FadeContent` for scroll animations and GSAP stagger for process cards. Responsive breakpoints handled via embedded `<style>` block with `.cs-*` class names.

---

### Images and media

Static assets in `public/projects/` — filenames must be URL-safe. Rename via PowerShell before referencing.

- PNGs/JPGs: `next/image` with `fill` + `sizes`
- GIFs and "show full image" (no crop): plain `<img>` — use `style={{ width: "100%", height: "auto" }}`
- `next/image` with `width={0} height={0}` causes browser hangs — use `<img>` instead for natural-size display

---

### Alpha Planes 3D viewer (`components/alpha-viewer/`)

Shown in two places: the "At a glance" section of `/case-study/alpha-planes` (driven by `glance` in `lib/case-studies.ts`, `mode="full"`) and the Alpha Planes entry on `/technical-breakdowns` (driven by `viewer` in `lib/breakdowns.ts`, `mode="compare"`).

- `AlphaPlanesViewer.tsx`: client shell. Poster + launch button; three.js and `engine.ts` load via dynamic `import()` only on click. Phones and touch tablets open full screen.
- `engine.ts`: plain three.js. Instanced rendering, render-on-demand, two-pass render so the HUD counts only the asset. `types.ts` stays three-free so pages don't bundle three.
- `standins.ts`: stand-in models built in code (Alpha Planes cards cut from `/projects/alphamass-baked.png`; a detailed CAD-style rack at LOD0-2). The UI tags them "Stand-in model".
- LODs belong to the Revit model only; the Alpha Planes asset is a single model, so the viewer's Detail level control is enabled only for the Revit model.
- `glb.ts`: loads real exports (Draco/KTX2/meshopt). Decoders are self-hosted in `public/decoders/`; the CSP in `next.config.ts` allows `'wasm-unsafe-eval'`, `worker-src blob:` and `connect-src blob:` for them.

**Swapping in real models:** drop files into `public/models/alpha-planes/` and rebuild. `lib/alpha-planes-models.ts` checks at build time for `rack-heavy-lod0.glb` / `-lod1` / `-lod2` (the Revit model's LODs; the button then reads "Revit model") and `rack-alpha.glb` (the Alpha Planes asset). A missing file keeps its stand-in. In the alpha file, name meshes or their parents `Top`, `Side`, `Middle`, `Front` (or `Back`) so the explode view can move them; use alphaMode MASK.

Posters (`/projects/alphaplanes-viewer-poster.webp`, `-compare.webp`) are screenshots of the viewer itself; regenerate them when the real models land.

---

### Case study data layer (`lib/case-studies.ts`)

`getCaseStudy(slug)` and `getAllSlugs()` are the only exports used by the route. To add a new case study, add an entry to the `caseStudies` array — the route picks it up automatically via `generateStaticParams`.

The `CaseStudy` type has these sections: `stats`, `problem`, `technique`, `process`, `breakdown`, `qa`, `table`, `polycountJourney`, `results`, `techStack`. Each maps directly to a rendered section in `CaseStudyPage.tsx`.

---

## Planned work

- **Phase 3:** Public GitHub repo `blender-pipeline-tools` (Blender Python addons)
- **Phase 4:** Done as the Alpha Planes 3D viewer (see above), on the case study and Technical Breakdowns. Outstanding: real GLB exports to replace the stand-ins, then regenerate the posters.
- **Phase 5:** Vercel deployment
