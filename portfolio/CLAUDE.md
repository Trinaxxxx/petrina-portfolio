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

**Foreshore 3D viewer** (`app/case-study/foreshore/page.tsx`): `components/ForeshoreViewer.tsx` shows a still, then imports `lib/foreshore/scene.ts` (plain Three.js) on click. It compares a rocky headland above a surf beach with proposed timber stairs, split by a draggable divider. `lib/foreshore/site.ts` holds the design (coastline, terrain, rocks, planting rules, stairs) and is the file to edit for design changes; `shaders.ts` holds the sky, sea and foliage shaders. Everything is generated in code, with no model or texture files. `views.ts` lists the camera positions, overlays and legend colours; `focus.ts` draws the Aerial view's outline of the ground that changes, quietens everything beyond it, and builds the footpath's paving (`SITE_EDGE` and `PATHS` in `site.ts`: existing has only the clifftop footpath, proposed adds the paved area at `JUNCTION` and the link to the stairs, and `groundLift` is the small difference in ground between them; the path is laid out to `PATH_RULES`, the access limits for slope, crossfall, width and verge, and `groundY` grades the ground to it, so re-measure it after moving a point; `STAIRS` is built from `FLIGHT` and laid out to `STAIR_RULES`: at most 18 risers a flight, a turn after 34, and no railing gap over 125 mm; the labels for each overlay are in `places.ts`, with heights and gradients read from the design). `analysis.ts` measures the ground, footpath and stairs and paints the overlays the first time one is opened; Slope, Elevation and Access hide the planting (`OVERLAY_CODES`, `BARE`). `studies.ts` holds the Growth stages (estimates, sources in the file) and the sun position for Bells Beach; the scene normally uses fixed evening light, and shadows are redrawn only when the sun, planting or an overlay changes. `signs.ts` holds the wayfinding signs and icons, and `map.ts` traces the site map: `components/ForeshoreMap.tsx` draws it as SVG on the page, and the map board in the scene draws the same shapes. On touch devices the scene only runs in a locked full-screen layer. The chart button in the corner shows the frame rate. When the design changes, retake the still `public/projects/foreshore-stairs-v3-cover.jpg` and give it a new filename (Next caches images by name). Each frame is capped at 5 million pixels, and any error while drawing stops the scene and offers "Try again". A stalled download gives up after a minute, set by `chunkLoadTimeout` in `next.config.ts`. `three` is pinned to an exact version because the scene edits Three's shader chunks by string; re-test the scene after any upgrade. `components/ForeshoreCaseStudy.tsx` is the written case study below the viewer; its figures and the `foreshore-*.webp` stills come from the scene, so re-check both when the design changes. It has a card on the home page (`projects.tsx`) that uses the same stills. The separate `aerial-test` page stays `noindex` and unlinked.

**Lost pages:** `components/LostPage.tsx` serves both `app/not-found.tsx` (404) and `app/error.tsx` (crash). It checks that `/` responds before offering the way home. `app/global-error.tsx` is separate and must stay self-contained, because it replaces the root layout.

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

Animation deps: `motion` (v12), `gsap` + `gsap/ScrollTrigger`, `@react-three/fiber`, `three`.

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

### Case study data layer (`lib/case-studies.ts`)

`getCaseStudy(slug)` and `getAllSlugs()` are the only exports used by the route. To add a new case study, add an entry to the `caseStudies` array — the route picks it up automatically via `generateStaticParams`.

The `CaseStudy` type has these sections: `stats`, `problem`, `technique`, `process`, `breakdown`, `qa`, `table`, `polycountJourney`, `results`, `techStack`. Each maps directly to a rendered section in `CaseStudyPage.tsx`.

---

## Planned work

- **Phase 3:** Public GitHub repo `blender-pipeline-tools` (Blender Python addons)
- **Phase 4:** Replace `environment.tsx` placeholder with a Three.js Draco-compressed GLB viewer (WASD, perf HUD, LOD toggle)
- **Phase 5:** Vercel deployment
