"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { mediaUrl } from "@/lib/utils";
import { useCinematicVideo } from "@/lib/useCinematicVideo";
import VrFlipDeck from "@/components/VrFlipDeck";
import ScrollReveal from "@/components/ScrollReveal";

/* The key moments the reduced-motion layout flips through, seven beats spread
   across the 156-frame walkthrough (entry → reveal → interior → final). Tune these
   indices to land on the strongest stills rather than even spacing. */
const VR_KEYS = [1, 27, 53, 79, 104, 130, 156];

gsap.registerPlugin(ScrollTrigger);

/* Temporarily hidden: the bento render gallery. Flip back to true to restore it
   in both the cinematic timeline (Act 3/4) and the reduced-motion stacked layout.
   (Parked here so it can be moved to its own section later.) */
const SHOW_BENTO = false;

/* Fixed nav height (nav.tsx uses height: 60px). The video stage starts at this
   offset so its top meets the nav's bottom edge, hard rule, PC and mobile. */
const NAV_H = 60;

/* Hero clip. It autoplays straight from the server HTML, so the browser starts
   the download while the page is still parsing, not after hydration. The file
   is picked by screen width with <source media>: wide screens get the 1600×900
   original (~10MB), phones/tablets the 1280×720 encode (~4MB).
   The clip opens on 4 pure-black frames (0–0.13s), so `#t=0.14` starts playback
   on the first lit frame, and HERO_POSTER is that exact frame (ffmpeg -ss 0.15),
   so the still → video handoff is invisible: the picture just starts moving. */
const HERO_VIDEO_HQ = "projects/hero-bg.mp4"; // 1600×900, ~10MB
const HERO_VIDEO_LITE = "projects/hero-bg-lite.mp4"; // 1280×720, ~4MB
const HERO_START = "#t=0.14";
const HERO_POSTER = "/projects/hero-first-frame.jpg";

const heroVideoHtml =
  `<video muted autoplay loop playsinline preload="auto" poster="${HERO_POSTER}" aria-hidden="true" ` +
  `style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.3)">` +
  `<source src="${mediaUrl(HERO_VIDEO_HQ)}${HERO_START}" type="video/mp4" media="(min-width: 1024px)">` +
  `<source src="${mediaUrl(HERO_VIDEO_LITE)}${HERO_START}" type="video/mp4">` +
  // Safety net: if the lite file is missing from Blob (it was never uploaded
  // before 2026-12, see scripts/upload-videos.mjs), the browser falls through
  // to the next <source>, so phones still get the HQ clip instead of a still.
  `<source src="${mediaUrl(HERO_VIDEO_HQ)}${HERO_START}" type="video/mp4">` +
  `</video>`;

/* Save-Data or a 2g/3g connection (Chromium only) → skip the clip; the lit
   first-frame still is the whole hero. */
function isConstrainedConnection(): boolean {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  const et = conn?.effectiveType ?? "";
  return !!conn?.saveData || et === "slow-2g" || et === "2g" || et === "3g";
}

/* Abort the clip's download and leave the poster frame showing. */
function stopVideo(v: HTMLVideoElement) {
  v.pause();
  v.querySelectorAll("source").forEach((s) => s.remove());
  v.removeAttribute("src");
  v.load();
}

/* Autoplay normally just works. iOS Low Power Mode refuses it but honours a real
   gesture, so on refusal retry play() on the first tap/scroll. Returns cleanup. */
function ensurePlaying(v: HTMLVideoElement): () => void {
  v.muted = true; // iOS wants muted set at the property level
  if (!v.paused) return () => {};
  const events = ["touchstart", "pointerdown", "click", "scroll"] as const;
  const retry = () => { v.play().catch(() => {}); };
  const disarm = () => events.forEach((ev) => window.removeEventListener(ev, retry));
  v.addEventListener("playing", disarm, { once: true });
  v.play().catch(() => events.forEach((ev) => window.addEventListener(ev, retry, { once: true, passive: true })));
  return disarm;
}

/* Bento of TMX stills, five new TMX META facility renders lead, three existing
   TMX stills round it out. All 16:9, cropped to fit each cell via object-fit. */
const bento = [
  { src: "/projects/tmx-meta-1.webp", alt: "TMX automated facility, exterior aerial with exposed high-bay racking", area: "feature" },
  { src: "/projects/tmx-meta-2.webp", alt: "TMX facility, top-down site plan", area: "a" },
  { src: "/projects/tmx-meta-3.webp", alt: "TMX facility, aerial view with multi-storey car park", area: "b" },
  { src: "/projects/tmx-meta-4.webp", alt: "TMX workshop interior, vehicle alignment-hoist bays", area: "c" },
  { src: "/projects/tmx-meta-5.webp", alt: "TMX workshop interior, service vehicle line-up", area: "d" },
  { src: "/projects/tmx-p2-2.png", alt: "TMX facility, real-time environment detail", area: "e" },
  { src: "/projects/project-f-1.png", alt: "Project F, environment render", area: "f" },
  { src: "/projects/tmx-p1-1.png", alt: "TMX project detail", area: "g" },
];

/* The pillars that travel across the playing VR footage, one at a time.
   Styled to match the hero headline, same family, scale and weight. Trimmed to
   the three strongest (the role eyebrow already names the job, so
   that pillar was redundant; "Collaborative design review" was the weakest) to
   keep the hero scroll skimmable on a phone. The two parked here can be added
   back to lengthen the cinematic: "3D environment visualisation",
   "Collaborative design review". */
const labels = ["Real-time environment production", "VR and web experiences", "AI-assisted pipeline development"];

/* Credit for the VR clip. The footage is from Autodesk's customer story on TMX:
   Petrina is the person at the desk and in the headset, and the VR world is
   hers (Revit model optimised in Blender, textured, lit, baked and shipped to
   the VR platform). Without this line nothing on screen says so. Primary link
   is Autodesk's story; the film on YouTube sits beside it as the always-visible
   backup (a page can't detect that another site's link has died). */
const CREDIT = {
  eyebrow: "Featured in Autodesk's customer story",
  line: "That's me in the headset. I took this world from Revit to VR.",
  name: "Petrina Kinzel",
  role: "Lead 3D Technical Specialist, TMX",
  links: [
    { label: "Read the story", href: "https://www.autodesk.com/customer-stories/tmx-transforms-journey-with-xr-story" },
    { label: "Watch the film", href: "https://youtu.be/rapBzzKKD4k" },
  ],
};

/* Credit presentation options, being compared on the preview. Pick one with
   ?credit=A…E (the switcher only appears when that param is in the URL, so
   ordinary visitors always get DEFAULT_CREDIT). Once one is chosen, the others
   and the switcher can be deleted.
   A card   – frosted card, top-right, stays up with the footage
   B strip  – slim one-line bar under the nav, stays up
   C super  – documentary name super under each pillar headline, stays up
   D end    – full-frame end card after the last pillar
   E combo  – C during the pillars, then D */
type CreditStyle = "card" | "strip" | "super" | "end" | "combo";
const CREDIT_STYLES: { id: CreditStyle; key: string; name: string }[] = [
  { id: "card", key: "A", name: "Corner card" },
  { id: "strip", key: "B", name: "Top strip" },
  { id: "super", key: "C", name: "Name super" },
  { id: "end", key: "D", name: "End card" },
  { id: "combo", key: "E", name: "Super + end card" },
];
const DEFAULT_CREDIT: CreditStyle = "card";

/* Skill chips beside the VR footage, the concrete competencies behind the pillars. */
const skillChips = ["3D Environment Visualisation", "Real-Time Production", "VR + Web Experiences", "Collaborative Design Review", "AI-Assisted Pipelines"];

export default function HeroCinematic() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const heroVidWrapRef = useRef<HTMLDivElement>(null);
  const vrVidWrapRef = useRef<HTMLDivElement>(null);
  const textGroupRef = useRef<HTMLDivElement>(null);
  const eyebrowRef = useRef<HTMLParagraphElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subheadRef = useRef<HTMLParagraphElement>(null);
  const bentoRef = useRef<HTMLDivElement>(null);
  const labelsWrapRef = useRef<HTMLDivElement>(null);
  // Credit layers; only the ones the chosen style uses are mounted.
  const topCreditRef = useRef<HTMLDivElement>(null);
  const superRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Hero background clip, autoplays from the server HTML (see heroVideoHtml).
  const heroClipRef = useRef<HTMLDivElement>(null);

  // VR act, the walkthrough clip. Deferred fetch (primed a beat before the VR
  // act reveals), then played from frame 0 at the reveal.
  const vrVideoRef = useRef<HTMLVideoElement>(null);
  const { ready: vrReady, prime: primeVr, start: startVr } = useCinematicVideo(vrVideoRef);

  const [reduced, setReduced] = useState(false);

  // Which pillar headline is currently on stage (-1 = none). The pinned timeline
  // flips this at each pillar's checkpoint; the active pillar is rendered as a
  // freshly-keyed <ScrollReveal>, so remounting replays its word-by-word reveal
  // in step with the scroll. (The timeline still owns the travel + lift-away.)
  const [active, setActive] = useState(-1);

  // Credit style under review (see CREDIT_STYLES). Read from ?credit= after
  // mount; the server can't know it, so it always renders the default first.
  const [creditStyle, setCreditStyle] = useState<CreditStyle>(DEFAULT_CREDIT);
  const [showSwitcher, setShowSwitcher] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("credit");
    if (q === null) return;
    const found = CREDIT_STYLES.find((c) => c.key.toLowerCase() === q.toLowerCase() || c.id === q);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowSwitcher(true);
    if (found) setCreditStyle(found.id);
  }, []);
  const pickCredit = (id: CreditStyle) => {
    setCreditStyle(id);
    const key = CREDIT_STYLES.find((c) => c.id === id)!.key;
    const url = new URL(window.location.href);
    url.searchParams.set("credit", key);
    window.history.replaceState(null, "", url);
  };
  const superOn = creditStyle === "super" || creditStyle === "combo";

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;

    const heroVideo = heroClipRef.current?.querySelector("video") ?? null;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      // The reduced-motion layout has no hero clip; stop the autoplaying download.
      if (heroVideo) stopVideo(heroVideo);
      // Post-mount read: SSR can't know the preference (reading it in a useState
      // initializer would cause a hydration mismatch for reduced-motion visitors).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReduced(true);
      // The reduced-motion layout drives the VR walkthrough with its own
      // user-paced VrFlipDeck, so the full-motion clip isn't started here.
      return;
    }

    const isMobile = window.matchMedia("(max-width: 767px)").matches;

    // The hero clip is already downloading/playing from the HTML. Constrained
    // connections stop it (the first-frame still stays); everyone else gets an
    // iOS Low Power Mode safety net.
    let stopHeroRetry = () => {};
    if (heroVideo) {
      if (isConstrainedConnection()) stopVideo(heroVideo);
      else stopHeroRetry = ensurePlaying(heroVideo);
    }

    const textGroup = textGroupRef.current!;
    const lines = [eyebrowRef.current!, titleRef.current!, subheadRef.current!];
    const heroVidWrap = heroVidWrapRef.current!;
    const vrVidWrap = vrVidWrapRef.current!;
    const bentoEl = bentoRef.current; // null while SHOW_BENTO is false
    const cells = bentoEl ? (Array.from(bentoEl.children) as HTMLElement[]) : [];
    const labelEls = Array.from(labelsWrapRef.current!.children) as HTMLElement[];
    const topCreditEl = topCreditRef.current;
    const superEl = superRef.current;
    const endEl = endRef.current;
    const creditEls = [topCreditEl, superEl, endEl].filter((el): el is HTMLDivElement => !!el);

    const ctx = gsap.context(() => {
      // ── Initial states ─────────────────────────────────────────────────────
      // Eyebrow + title visible, anchored low. Subhead hidden just below it.
      // Content-bearing layers (subhead, bento, labels) use `opacity`, NOT
      // `autoAlpha`, so they never set visibility:hidden and stay in the
      // accessibility tree even before the scrub reveals them. Only the
      // decorative, aria-hidden video wrap keeps autoAlpha.
      gsap.set(textGroup, { y: "14vh" });
      gsap.set(subheadRef.current, { opacity: 0, y: 28, filter: "blur(8px)" });
      // Bento waits below the fold, blurred; VR stage hidden + slightly scaled.
      if (bentoEl) {
        gsap.set(bentoEl, { opacity: 0, yPercent: 60, filter: "blur(10px)" });
        gsap.set(cells, { opacity: 0, y: 48, filter: "blur(8px)" });
      }
      gsap.set(vrVidWrap, { autoAlpha: 0, scale: 1.08 });
      gsap.set(labelEls, { opacity: 0, y: 36, filter: "blur(8px)" });
      // Credit card: opacity only (never visibility), so its links stay in the
      // accessibility tree and tab order before it fades in.
      if (topCreditEl) gsap.set(topCreditEl, { opacity: 0, y: -16, filter: "blur(6px)" });
      if (superEl) gsap.set(superEl, { opacity: 0, y: 16, filter: "blur(6px)" });
      if (endEl) gsap.set(endEl, { opacity: 0 });

      // Promote the layers that animate transform/opacity/filter under the
      // scrub (notably the blurred bento) onto their own compositor layers for
      // the duration of the pin. Cleared at the end of the timeline so we don't
      // leave a dozen promoted layers sitting in memory once the hero is passed.
      const animated = [textGroup, heroVidWrap, ...(bentoEl ? [bentoEl] : []), ...cells, vrVidWrap, ...labelEls, ...creditEls, ...lines];
      gsap.set(animated, { willChange: "transform, opacity, filter" });

      const HOLD = 0.5; // dwell so each beat sits placed before the next begins
      // The pillar captions (Act 5) travel over the VR footage one at a time.
      // They get a much longer dwell than the other acts so each line sits on
      // screen for a good stretch of scroll before the next arrives, otherwise
      // they flick past too fast, especially on mouse-wheel / touch (big scroll
      // steps) where the trackpad's finer steps hid it.
      const PILLAR_HOLD = 1.9;

      // Scroll progress (0…1) that rests on each pillar's dwell, filled in once
      // the timeline is built (see below). The snap below reads this so a swipe
      // settles ON a pillar instead of flying past it — that's the reading pause.
      let pillarSnaps: number[] = [];

      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
        scrollTrigger: {
          trigger: section,
          start: "top top",
          // Shorter track when the bento acts are hidden, so the pin releases
          // without dead scroll where those two acts used to sit.
          // The end-card styles add a closing beat, so they get a longer track
          // (otherwise every pillar's dwell would shrink to make room).
          end: SHOW_BENTO
            ? (isMobile ? "+=560%" : "+=760%")
            : endEl ? (isMobile ? "+=380%" : "+=510%") : (isMobile ? "+=300%" : "+=410%"),
          pin: stage,
          scrub: isMobile ? 0.6 : 1.1,
          ...(isMobile ? {} : { anticipatePin: 1 }),
          // When scrolling stops near a pillar, ease to rest exactly on its
          // dwell so the caption holds on screen long enough to read, instead of
          // coming and going inside a single trackpad swipe. Snap only engages
          // within a pillar's neighbourhood (the function returns the raw value
          // elsewhere), so Acts 1–4 and leaving the hero stay free-scrolling.
          snap: {
            snapTo: (value) => {
              if (pillarSnaps.length === 0) return value;
              let nearest = pillarSnaps[0];
              for (const s of pillarSnaps) {
                if (Math.abs(s - value) < Math.abs(nearest - value)) nearest = s;
              }
              const span = pillarSnaps.length > 1 ? pillarSnaps[1] - pillarSnaps[0] : 0.12;
              return Math.abs(nearest - value) <= span * 0.7 ? nearest : value;
            },
            duration: { min: 0.25, max: 0.6 },
            ease: "power2.inOut",
            delay: 0.08,
          },
        },
      });

      // ── Act 1, subhead reveals, the text group lifts to position. ──────────
      tl.to(textGroup, { y: 0, duration: 1.3, ease: "power2.inOut" });
      tl.to(subheadRef.current, { opacity: 1, y: 0, filter: "blur(0px)", duration: 1 }, "<0.3");
      tl.to({}, { duration: HOLD });

      // ── Act 2, each line lifts up and dissolves; the hero video fades out
      //    with them, so the bento arrives on the clean ink-black stage. ───────
      tl.to(textGroup, { y: "-=120", duration: 1.6, ease: "power1.in" }, ">");
      tl.to(lines, { opacity: 0, y: "-=36", filter: "blur(8px)", duration: 0.9, stagger: 0.45, ease: "power2.in" }, "<");
      tl.to(heroVidWrap, { autoAlpha: 0, duration: 1.3, ease: "power2.inOut" }, "<0.5");
      tl.to({}, { duration: HOLD });

      // ── Act 3, the bento rises onto the clean stage (no video behind) and
      //    floats gently upward as one, uniform, so spacing never collapses. ──
      if (bentoEl) {
        tl.to(bentoEl, { opacity: 1, yPercent: 0, filter: "blur(0px)", duration: 1.8, ease: "expo.out" }, ">");
        tl.to(cells, { opacity: 1, y: 0, filter: "blur(0px)", duration: 1.3, stagger: 0.1, ease: "power3.out" }, "<0.1");
        // One slow, shared upward glide (equal px for every cell), alive, never
        // the broken look of cells drifting into each other.
        tl.to(cells, { y: -26, duration: 5.5, ease: "none" }, "<");
        tl.to({}, { duration: HOLD });

        // ── Act 4, reverse waterfall: the cells lift fully up and out, bottom
        //    rows first, cascading to the top, clearing the way for the VR video.
        tl.to(cells, {
          y: "-=150",
          opacity: 0,
          filter: "blur(8px)",
          duration: 1.5,
          ease: "power2.in",
          stagger: { each: 0.14, from: "end" },
        }, ">");
        tl.to(bentoEl, { opacity: 0, duration: 1.0, ease: "power2.inOut" }, ">-0.4");
      }
      // The VR clip reveals here. With the bento hidden this follows Act 2
      // directly (">"); with it shown it sits at the bento's final fade ("<").
      tl.addLabel("vrReveal", bentoEl ? "<" : ">");
      // Begin the (already-buffered) clip from frame 0 exactly as the stage
      // reveals, so the viewer sees it from the start. Idempotent, so scrubbing
      // back and forth across this point won't restart it.
      tl.call(startVr, undefined, "vrReveal");
      tl.to(vrVidWrap, { autoAlpha: 1, scale: 1, duration: 1.4, ease: "power2.inOut" }, "<");
      // The credit settles in as the footage lands and then stays up through
      // every pillar and the final beat, so whenever a visitor pauses on the
      // clip, it's clear who is in it and whose world it is.
      const creditIn = { opacity: 1, y: 0, filter: "blur(0px)", duration: 1, ease: "power2.out" };
      if (topCreditEl) tl.to(topCreditEl, creditIn, "<0.6");
      if (superEl) tl.to(superEl, creditIn, "<0.6");
      tl.to({}, { duration: HOLD });

      // ── Act 5, the pillars, hero-scale, reveal → hold → lift away. ──────────
      // Each pillar's text is a <ScrollReveal> that mounts (and so replays its
      // word cascade) when the timeline flips `active` to its index. The outer
      // wrap still travels + lifts under the scrub, so the choreography is
      // unchanged; only the per-word reveal is new.
      labelEls.forEach((el, i) => {
        tl.call(() => setActive(i), [], ">");
        tl.to(el, { opacity: 1, y: 0, filter: "blur(0px)", duration: 1 }, "<");
        // Mark the start of this pillar's dwell so the snap can rest on it.
        tl.addLabel(`pillar${i}`);
        tl.to({}, { duration: PILLAR_HOLD });
        tl.to(el, { opacity: 0, y: -36, filter: "blur(8px)", duration: 0.9, ease: "power2.in" }, ">");
      });

      // ── End card (styles D/E): the closing statement after the last pillar.
      //    The name super, if shown, hands over to it. ────────────────────────
      if (endEl) {
        if (superEl) tl.to(superEl, { opacity: 0, y: -12, filter: "blur(6px)", duration: 0.8, ease: "power2.in" }, ">-0.5");
        tl.to(endEl, { opacity: 1, duration: 1.3, ease: "power2.out" }, superEl ? "<0.3" : ">");
        tl.fromTo(endEl.firstElementChild, { y: 28, filter: "blur(8px)" }, { y: 0, filter: "blur(0px)", duration: 1.3, ease: "power3.out" }, "<");
        tl.addLabel("endcard");
        tl.to({}, { duration: PILLAR_HOLD * 1.4 });
      }

      // ── Final beat on the footage before the pin releases. ──────────────────
      tl.to({}, { duration: HOLD * 1.5 });

      // Drop the compositor-layer promotions once the cinematic has fully played
      // out, so the hero doesn't hold a dozen promoted layers for the rest of
      // the page. (ScrollTrigger keeps the end state while scrolled past.)
      tl.set(animated, { willChange: "auto" });

      // ── Pre-warm the VR clip a beat before it reveals ────────────────────────
      // Buffer the (deferred) clip ~2s of scrub before the reveal, never at 0, so
      // page load fetches only the hero clip and the VR clip begins buffering once
      // the visitor starts scrolling down. primeVr is idempotent.
      const vrRevealAt = tl.labels.vrReveal ?? 0;
      tl.call(primeVr, [], Math.max(0.5, vrRevealAt - 2));

      // Timeline is fully built now, so its duration is final: convert each
      // pillar's dwell-centre into a scroll-progress value for the snap above.
      const total = tl.duration() || 1;
      pillarSnaps = labelEls.map((_, i) => ((tl.labels[`pillar${i}`] ?? 0) + PILLAR_HOLD / 2) / total);
      if (endEl) pillarSnaps.push(((tl.labels.endcard ?? 0) + PILLAR_HOLD * 0.7) / total);
    }, section);

    return () => {
      stopHeroRetry();
      ctx.revert();
    };
    // primeVr/startVr are stable useCallbacks, so this runs once.
  }, [primeVr, startVr, creditStyle]);

  // Rendered as raw HTML so `muted` + `autoplay` reach the server markup (React
  // only sets `muted` as a property, and browsers block unmuted autoplay), which
  // lets the clip start before hydration. scale(1.3) crops the letterbox bars
  // baked into the footage; no fade, since the poster IS the first frame.
  const heroVideoEl = (
    <div ref={heroClipRef} style={{ position: "absolute", inset: 0 }} dangerouslySetInnerHTML={{ __html: heroVideoHtml }} />
  );

  // VR walkthrough clip, primed as the VR act nears, played from frame 0 at the
  // reveal. The poster underlay behind it (in the wrap below) covers the moment
  // before it can play.
  const vrVideoEl = (
    <video
      ref={vrVideoRef}
      className="vr-clip"
      muted
      loop
      playsInline
      preload="none"
      poster="/projects/hero-vr-poster.jpg"
      aria-label="VR walkthrough of a TMX automated logistics facility, from Revit data to a lit, walkable real-time environment"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
        // Favour the right edge so the Autodesk lock-up in the bottom-right of
        // the clip is never cropped out of the web view.
        objectPosition: "right center",
        opacity: vrReady ? 1 : 0,
        transition: "opacity 1000ms ease",
      }}
    >
      <source src={mediaUrl("projects/vr-hero.mp4")} type="video/mp4" />
    </video>
  );

  // ── Reduced motion: no pin, no scrub, a calm stacked layout. ──────────────
  if (reduced) {
    return (
      <>
        <section id="walkthrough" ref={sectionRef} style={{ background: "var(--pk-bg)", padding: "7rem clamp(1.5rem, 5vw, 3rem) 4rem" }}>
          <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
            <p style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", color: "var(--pk-accent)", letterSpacing: "0.1em", marginBottom: "1.25rem" }}>
              Petrina Kinzel · Architectural Visualiser, Real-Time &amp; VR
            </p>
            <h1 style={{ fontSize: "clamp(2.75rem, 7vw, 5.5rem)", fontWeight: 400, letterSpacing: "-0.025em", lineHeight: 1.04, margin: "0 0 1.5rem", maxWidth: "820px", textWrap: "balance" } as React.CSSProperties}>
              Architecture, rendered in real time.
            </h1>
            <p style={{ fontSize: "clamp(14px, 1.5vw, 17px)", color: "var(--pk-text)", lineHeight: 1.75, maxWidth: "560px", marginBottom: "3rem", textWrap: "pretty" }}>
              I turn Revit and CAD models into renders, animations and VR walkthroughs that help clients understand a building before it is built.
            </p>

            {/* Bento temporarily hidden via SHOW_BENTO, restore to re-enable. */}
            {SHOW_BENTO && (
              <>
                <SectionLabel index="01" title="Selected environments" note="Real-time facility renders · TMX META" />
                <div className="sc-bento" ref={bentoRef} style={{ marginBottom: "3.5rem" }}>
                  {bento.map((b) => (
                    <div key={b.src} className={`sc-cell sc-${b.area}`} style={{ position: "relative", overflow: "hidden", borderRadius: "4px", border: "1px solid var(--pk-border-accent)", aspectRatio: "16 / 9", background: "var(--pk-bg2)" }}>
                      <Image src={b.src} alt={b.alt} fill sizes="(max-width: 767px) 100vw, 50vw" style={{ objectFit: "cover" }} />
                    </div>
                  ))}
                </div>
              </>
            )}

            <SectionLabel index={SHOW_BENTO ? "02" : "01"} title="VR walkthrough" note="Revit → lit, walkable real-time · scroll through the moments" />
            {/* Sticky card stack of key moments. The component owns its own pinned
                scroll track: finished cards fan into slivers at the top as you
                scroll, then it releases to normal flow. Cards are centred and
                modestly sized, deliberately not full-bleed. */}
            <VrFlipDeck
              basePath="/projects/vr-frames/f-"
              keys={VR_KEYS}
              hintText="Scroll through the walkthrough"
              ariaLabel="VR walkthrough of a TMX automated logistics facility, from Revit data to a lit, walkable real-time environment, a flip book of its key moments"
              style={{ marginBottom: "1.5rem" }}
            />
            <div style={{ marginBottom: "3.5rem" }}>
              <CreditCard />
            </div>

            <SectionLabel index={SHOW_BENTO ? "03" : "02"} title="Capabilities" />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
              {skillChips.map((l) => (
                <span key={l} style={{ fontFamily: "var(--pk-mono)", textTransform: "uppercase", letterSpacing: "0.12em", fontSize: "13px", color: "var(--pk-accent)", border: "1px solid var(--pk-border-accent)", padding: "0.5rem 0.9rem", borderRadius: "2px" }}>
                  {l}
                </span>
              ))}
            </div>
          </div>
          <SharedStyles />
        </section>
      </>
    );
  }

  // ── Full motion: one pinned stage, five acts. ──────────────────────────────
  return (
    <section id="walkthrough" ref={sectionRef} style={{ position: "relative", background: "var(--pk-bg)" }}>
      <noscript>
        <style>{`.sc-cell, .cine-sub, .cine-bento { opacity: 1 !important; }`}</style>
      </noscript>

      <div ref={stageRef} style={{ height: "100svh", overflow: "hidden", position: "relative", background: "var(--pk-bg)", display: "flex", flexDirection: "column" }}>
        {/* Hard rule (PC + mobile): the video stage begins at the bottom edge of
            the fixed nav, so the clip (and its HUD overlay) is never clipped or
            hidden behind the nav bar. NAV_H must match nav.tsx height (60px). */}
        {/* Hero background video, poster underlay + cross-fading clip. zIndex 0. */}
        <div ref={heroVidWrapRef} aria-hidden="true" style={{ position: "absolute", top: NAV_H, left: 0, right: 0, bottom: 0, zIndex: 0 }}>
          {/* The poster frame has the same letterbox bars baked in as the clip,
              so it gets the clip's exact scale(1.3) crop, otherwise the first
              paint shows the black bars and the framing jumps when the video fades in. */}
          <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${HERO_POSTER})`, backgroundSize: "cover", backgroundPosition: "center", transform: "scale(1.3)" }} />
          {heroVideoEl}
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(105deg, rgba(16,20,30,0.68) 0%, rgba(16,20,30,0.42) 45%, rgba(16,20,30,0.14) 100%), linear-gradient(to bottom, rgba(16,20,30,0.08) 0%, rgba(16,20,30,0.30) 60%, rgba(16,20,30,0.82) 100%)" }} />
        </div>

        {/* VR footage stage, poster underlay + cross-fading clip + scrim. zIndex 1. */}
        {/* Starts hidden in the server HTML (matching the GSAP initial state), so
            the VR poster never flashes over the hero before hydration. */}
        <div ref={vrVidWrapRef} style={{ position: "absolute", top: NAV_H, left: 0, right: 0, bottom: 0, zIndex: 1, background: "var(--pk-bg)", opacity: 0, visibility: "hidden", transform: "scale(1.08)" }}>
          <div className="vr-poster" style={{ position: "absolute", inset: 0, backgroundImage: "url(/projects/hero-vr-poster.jpg)", backgroundSize: "cover", backgroundPosition: "center" }} aria-hidden="true" />
          {vrVideoEl}
          <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(16,20,30,0.30) 0%, rgba(16,20,30,0.12) 45%, rgba(16,20,30,0.55) 100%)" }} />
        </div>

        {/* Text group, eyebrow + headline + subhead, anchored bottom-left. zIndex 3. */}
        <div
          style={{
            position: "relative",
            zIndex: 3,
            flex: 1,
            minHeight: 0,
            width: "100%",
            maxWidth: "1200px",
            margin: "0 auto",
            padding: "7rem clamp(2rem, 5vw, 3rem) clamp(4rem, 10vh, 7rem)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            pointerEvents: "none",
          }}
        >
          {/* Server HTML starts at the timeline's initial offset (GSAP sets the
              same y: 14vh), so the headline doesn't jump down after hydration. */}
          <div ref={textGroupRef} style={{ transform: "translateY(14vh)" }}>
            <p ref={eyebrowRef} style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", color: "var(--pk-accent)", letterSpacing: "0.1em", marginBottom: "1.25rem", textShadow: "0 1px 6px rgba(16,20,30,0.92), 0 1px 2px rgba(16,20,30,0.9)" }}>
              Petrina Kinzel · Architectural Visualiser, Real-Time &amp; VR
            </p>
            <h1 ref={titleRef} style={{ fontSize: "clamp(2.75rem, 7vw, 5.5rem)", fontWeight: 400, letterSpacing: "-0.025em", lineHeight: 1.04, margin: "0 0 1.5rem", maxWidth: "820px", textWrap: "balance" } as React.CSSProperties}>
              Architecture, rendered in real time.
            </h1>
            <p ref={subheadRef} className="cine-sub" style={{ opacity: 0, fontSize: "clamp(14px, 1.5vw, 17px)", color: "var(--pk-text)", lineHeight: 1.75, maxWidth: "560px", textWrap: "pretty", textShadow: "0 1px 10px rgba(16,20,30,0.85), 0 1px 3px rgba(16,20,30,0.8)" }}>
              I turn Revit and CAD models into renders, animations and VR walkthroughs that help clients understand a building before it is built.
            </p>
          </div>
        </div>

        {/* Bento, rises over the hero video. zIndex 2 (under text, over video).
            Temporarily hidden via SHOW_BENTO; restore to re-enable Act 3/4. */}
        {SHOW_BENTO && (
          <div style={{ position: "absolute", inset: 0, zIndex: 2, display: "flex", alignItems: "center", justifyContent: "center", padding: "clamp(6.5rem, 12vh, 9rem) clamp(1.5rem, 4vw, 3rem) clamp(2rem, 5vh, 3.5rem)", pointerEvents: "none" }}>
            <div className="sc-bento cine-bento" ref={bentoRef} style={{ opacity: 0, width: "100%", maxWidth: "1200px", height: "100%", maxHeight: "760px" }}>
              {bento.map((b) => (
                <div key={b.src} className={`sc-cell sc-${b.area}`} style={{ position: "relative", overflow: "hidden", borderRadius: "4px", border: "1px solid var(--pk-border-accent)", background: "var(--pk-bg2)" }}>
                  <Image src={b.src} alt={b.alt} fill sizes="(max-width: 767px) 50vw, 33vw" style={{ objectFit: "cover" }} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Credit for the VR clip, in the style under review (CREDIT_STYLES).
            A: card top-right, the one corner clear across the whole film
            (Autodesk lock-up bottom-right, pillars bottom-left, VR HUD top-centre).
            B: slim bar under the nav. C: name super under the pillar headline.
            D: full-frame end card after the last pillar. E: C then D. */}
        {creditStyle === "card" && (
          <div className="vr-credit-wrap" style={{ position: "absolute", top: NAV_H, left: 0, right: 0, zIndex: 5, pointerEvents: "none", padding: "clamp(1rem, 3vh, 1.75rem) clamp(2rem, 5vw, 3rem) 0" }}>
            <div style={{ maxWidth: "1200px", margin: "0 auto", display: "flex", justifyContent: "flex-end" }}>
              <div ref={topCreditRef} style={{ opacity: 0, pointerEvents: "auto" }}>
                <CreditCard />
              </div>
            </div>
          </div>
        )}
        {creditStyle === "strip" && (
          <div ref={topCreditRef} style={{ position: "absolute", top: NAV_H, left: 0, right: 0, zIndex: 5, opacity: 0 }}>
            <CreditStrip />
          </div>
        )}
        {superOn && (
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 5, pointerEvents: "none", padding: "0 clamp(2rem, 5vw, 3rem) clamp(1.25rem, 4.5vh, 2.5rem)" }}>
            <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
              <div ref={superRef} style={{ opacity: 0, pointerEvents: "auto", display: "inline-block" }}>
                <CreditSuper />
              </div>
            </div>
          </div>
        )}
        {(creditStyle === "end" || creditStyle === "combo") && (
          <div ref={endRef} style={{ position: "absolute", top: NAV_H, left: 0, right: 0, bottom: 0, zIndex: 6, opacity: 0, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem clamp(1.5rem, 5vw, 3rem)", background: "radial-gradient(ellipse at center, rgba(16,20,30,0.78) 0%, rgba(16,20,30,0.62) 55%, rgba(16,20,30,0.5) 100%)" }}>
            <CreditEndCard />
          </div>
        )}

        {/* Pillar labels, hero-scale headlines pinned to the SAME bottom-left
            spot as the hero headline (same family, size, left alignment and
            1200px gutter), travelling over the VR footage. zIndex 4. */}
        <div ref={labelsWrapRef} style={{ position: "absolute", inset: 0, zIndex: 4, pointerEvents: "none" }}>
          {labels.map((l, i) => (
            <div key={l} className={superOn ? "pillar-slot pillar-slot--super" : "pillar-slot"} style={{ opacity: 0, position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: `7rem clamp(2rem, 5vw, 3rem) ${superOn ? "clamp(9rem, 20vh, 12.5rem)" : "clamp(6.5rem, 15vh, 10rem)"}` }}>
              <div style={{ width: "100%", maxWidth: "1200px", margin: "0 auto" }}>
                {/* Only the active pillar mounts, so remounting replays the
                    word-by-word reveal in step with the scrub checkpoint. */}
                {active === i && (
                  <ScrollReveal
                    key={i}
                    mode="enter"
                    effect="fade"
                    baseRotation={0}
                    baseOpacity={0}
                    baseOffset={28}
                    blurStrength={8}
                    stagger={0.08}
                    duration={0.9}
                    containerClassName="pillar-reveal"
                  >
                    {l}
                  </ScrollReveal>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Portalled to <body>: inside the pinned stage it would sit under the
          nav's frosted glass. showSwitcher only turns on after mount, so
          document exists here. */}
      {showSwitcher && createPortal(<CreditSwitcher current={creditStyle} onPick={pickCredit} />, document.body)}
      <SharedStyles />
    </section>
  );
}

/* The "that's me" credit: hook line first (the intrigue), then the name and
   title, then the proof links. Frosted ink panel so it reads over any frame. */
function CreditCard() {
  return (
    <aside
      aria-label="Credit: Autodesk customer story"
      className="vr-credit"
      style={{
        maxWidth: "360px",
        padding: "1rem 1.15rem 0.95rem",
        background: "rgba(16,20,30,0.62)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        border: "1px solid var(--pk-border-accent)",
        borderRadius: "4px",
      }}
    >
      <p style={{ fontFamily: "var(--pk-mono)", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--pk-accent)", margin: "0 0 0.6rem" }}>
        {CREDIT.eyebrow}
      </p>
      <p style={{ fontSize: "clamp(15px, 1.3vw, 17px)", lineHeight: 1.45, color: "var(--pk-heading)", margin: "0 0 0.7rem", textWrap: "pretty" } as React.CSSProperties}>
        {CREDIT.line}
      </p>
      <p style={{ fontSize: "13px", lineHeight: 1.5, color: "var(--pk-muted)", margin: "0 0 0.8rem" }}>
        <span style={{ color: "var(--pk-text)" }}>{CREDIT.name}</span> · {CREDIT.role}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem 1.1rem", paddingTop: "0.7rem", borderTop: "1px solid var(--pk-border)" }}>
        {CREDIT.links.map((l) => (
          <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="vr-credit-link">
            {l.label} <span aria-hidden="true">↗</span>
            <span className="vr-credit-sr"> (opens in a new tab)</span>
          </a>
        ))}
      </div>
    </aside>
  );
}

/* The two proof links, shared by every credit style. */
function CreditLinks({ labels }: { labels?: [string, string] }) {
  return (
    <>
      {CREDIT.links.map((l, i) => (
        <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="vr-credit-link">
          {labels?.[i] ?? l.label} <span aria-hidden="true">↗</span>
          <span className="vr-credit-sr"> (opens in a new tab)</span>
        </a>
      ))}
    </>
  );
}

/* B: one slim line under the nav. Reads like a broadcast credit bar. */
function CreditStrip() {
  return (
    <aside aria-label="Credit: Autodesk customer story" className="vr-strip" style={{ background: "rgba(16,20,30,0.72)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", borderBottom: "1px solid var(--pk-border-accent)", padding: "0.7rem clamp(2rem, 5vw, 3rem)" }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto", display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: "0.35rem 1.4rem" }}>
        <span className="vr-strip-eyebrow" style={{ fontFamily: "var(--pk-mono)", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--pk-accent)", whiteSpace: "nowrap" }}>
          Autodesk customer story
        </span>
        <span style={{ fontSize: "15px", lineHeight: 1.45, color: "var(--pk-heading)" }}>
          {CREDIT.line} <span className="vr-strip-name" style={{ color: "var(--pk-muted)" }}>{CREDIT.name}, {CREDIT.role}</span>
        </span>
        <span style={{ display: "flex", gap: "1.1rem", marginLeft: "auto" }}>
          <CreditLinks />
        </span>
      </div>
    </aside>
  );
}

/* C: documentary name super, sitting under the pillar headline in the same
   left gutter, the way a film names the person on screen. */
function CreditSuper() {
  return (
    <aside aria-label="Credit: Autodesk customer story" className="vr-super" style={{ borderLeft: "2px solid var(--pk-copper)", padding: "0.15rem 0 0.15rem 0.95rem", textShadow: "0 1px 10px rgba(16,20,30,0.9), 0 1px 3px rgba(16,20,30,0.85)" }}>
      <p className="vr-super-hook" style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--pk-accent)", margin: "0 0 0.4rem" }}>
        That&apos;s me in the headset · I took this world from Revit to VR
      </p>
      <p style={{ fontSize: "clamp(15px, 1.4vw, 18px)", lineHeight: 1.4, color: "var(--pk-heading)", margin: "0 0 0.5rem" }}>
        <span style={{ fontWeight: 500 }}>{CREDIT.name}</span>
        <span style={{ color: "var(--pk-text)" }}> · {CREDIT.role}</span>
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem 1.1rem" }}>
        <CreditLinks labels={["Autodesk customer story", "Watch the film"]} />
      </div>
    </aside>
  );
}

/* D: full-frame end card after the last pillar. The intrigue line at hero
   scale, the detail of what was built, then the proof as real buttons. */
function CreditEndCard() {
  return (
    <aside aria-label="Credit: Autodesk customer story" style={{ maxWidth: "760px", textAlign: "center", pointerEvents: "auto" }}>
      <p style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.14em", color: "var(--pk-accent)", margin: "0 0 1.1rem" }}>
        {CREDIT.eyebrow}
      </p>
      <p style={{ fontSize: "clamp(2.25rem, 5.5vw, 4.25rem)", fontWeight: 400, letterSpacing: "-0.025em", lineHeight: 1.05, color: "var(--pk-copper)", margin: "0 0 1.1rem", textWrap: "balance" } as React.CSSProperties}>
        That&apos;s me in the headset.
      </p>
      <p style={{ fontSize: "clamp(15px, 1.5vw, 18px)", lineHeight: 1.65, color: "var(--pk-text)", margin: "0 auto 0.9rem", maxWidth: "560px", textWrap: "pretty" } as React.CSSProperties}>
        I took this world from Revit to VR: optimised the model in Blender, textured, lit and baked it, then shipped it to the headset.
      </p>
      <p style={{ fontSize: "13px", color: "var(--pk-muted)", margin: "0 0 1.6rem" }}>
        <span style={{ color: "var(--pk-text)" }}>{CREDIT.name}</span> · {CREDIT.role}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.75rem" }}>
        <a href={CREDIT.links[0].href} target="_blank" rel="noopener noreferrer" className="vr-end-btn vr-end-btn--primary">
          Read the Autodesk story <span aria-hidden="true">↗</span><span className="vr-credit-sr"> (opens in a new tab)</span>
        </a>
        <a href={CREDIT.links[1].href} target="_blank" rel="noopener noreferrer" className="vr-end-btn">
          Watch the film <span aria-hidden="true">↗</span><span className="vr-credit-sr"> (opens in a new tab)</span>
        </a>
      </div>
    </aside>
  );
}

/* Review-only switcher (shown when ?credit= is in the URL). Sits in the empty
   centre of the nav bar, clear of every credit style; delete once a style is
   chosen. */
function CreditSwitcher({ current, onPick }: { current: CreditStyle; onPick: (id: CreditStyle) => void }) {
  const cur = CREDIT_STYLES.find((c) => c.id === current)!;
  return (
    <div role="group" aria-label="Credit style preview" style={{ position: "fixed", left: "50%", top: "11px", transform: "translateX(-50%)", zIndex: 110, background: "rgba(16,20,30,0.88)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", border: "1px solid var(--pk-border-accent)", borderRadius: "6px", padding: "0.2rem", fontFamily: "var(--pk-mono)" }}>
      <div style={{ display: "flex", gap: "0.3rem" }}>
        {CREDIT_STYLES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onPick(c.id)}
            aria-pressed={c.id === current}
            title={c.name}
            style={{ width: "32px", height: "32px", borderRadius: "4px", fontFamily: "inherit", fontSize: "14px", cursor: "pointer", border: "1px solid var(--pk-border-accent)", background: c.id === current ? "var(--pk-copper)" : "transparent", color: c.id === current ? "var(--pk-bg)" : "var(--pk-heading)" }}
          >
            {c.key}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="vr-credit-sr">Showing {cur.key}, {cur.name}</div>
    </div>
  );
}

/* Small mono section label for the reduced-motion stacked layout, an index
   number, a title, and an optional note, sitting on a hairline rule. */
function SectionLabel({ index, title, note }: { index: string; title: string; note?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: "0.9rem", padding: "0 0 0.9rem", marginBottom: "1.25rem", borderBottom: "1px solid var(--pk-border)" }}>
      <span style={{ fontFamily: "var(--pk-mono)", fontSize: "12px", color: "var(--pk-accent)", letterSpacing: "0.1em" }}>{index}</span>
      <span style={{ fontFamily: "var(--pk-mono)", fontSize: "13px", color: "var(--pk-heading)", letterSpacing: "0.04em", textTransform: "uppercase" }}>{title}</span>
      {note && (
        <span style={{ fontFamily: "var(--pk-mono)", fontSize: "11px", color: "var(--pk-muted)", letterSpacing: "0.06em", marginLeft: "auto", textAlign: "right" }}>{note}</span>
      )}
    </div>
  );
}

/* Bento grid geometry + reduced-motion fallbacks. */
function SharedStyles() {
  return (
    <style>{`
      .sc-bento {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        grid-auto-rows: 1fr;
        gap: clamp(0.5rem, 1.2vw, 0.9rem);
      }
      .sc-cell { aspect-ratio: 16 / 9; }
      .sc-feature { grid-column: span 2; grid-row: span 2; aspect-ratio: auto; }
      .sc-g { grid-column: span 2; }
      /* Stacked (reduced-motion) bento: with no parent forcing a height, the
         grid's 1fr rows collapse and each cell falls back to its own
         aspect-ratio, the double-wide .sc-g and 2-row .sc-feature then tower
         over the 16/9 tiles beside them, leaving empty bands. Give the grid a
         definite height via aspect-ratio so the 1fr rows resolve, then let every
         cell fill its track (same approach as .cine-bento). */
      .sc-bento:not(.cine-bento) { aspect-ratio: 64 / 27; }
      .sc-bento:not(.cine-bento) .sc-cell { aspect-ratio: auto; height: 100%; }
      /* Cinematic bento fills the nav-cleared stage exactly, fixed-height rows,
         no aspect-ratio overflow, so the grid never runs under the fixed nav. */
      .cine-bento { grid-auto-rows: 1fr; align-content: stretch; }
      .cine-bento .sc-cell { aspect-ratio: auto; height: 100%; }
      .cine-bento .sc-feature { aspect-ratio: auto; }
      @media (max-width: 767px) {
        .sc-bento { grid-template-columns: repeat(2, 1fr); }
        .sc-feature { grid-column: span 2; grid-row: span 1; aspect-ratio: 16 / 9; }
        .sc-g { grid-column: span 2; }
        /* Two-column stack: rows are content-sized, so clear the desktop aspect
           lock, drop the 1fr row stretch (it would pad short tiles up to the
           feature's height) and give every tile its own 16/9 ratio again. */
        .sc-bento:not(.cine-bento) { aspect-ratio: auto; grid-auto-rows: auto; }
        .sc-bento:not(.cine-bento) .sc-cell { aspect-ratio: 16 / 9; height: auto; }
        .cine-bento { height: 100% !important; }
        /* Phone: fill the stage height (video top meets the nav) and crop the
           landscape frame in on the right-hand subject, rather than centering
           the whole frame. Tune the X% to move the focal point left/right. */
        .vr-poster { background-size: cover !important; background-position: 67% center !important; }
        .vr-clip { object-fit: cover !important; object-position: 67% center !important; }
      }
      @media (prefers-reduced-motion: reduce) {
        .sc-cell, .cine-sub, .cine-bento { opacity: 1 !important; }
      }
      .vr-credit-link {
        font-family: var(--pk-mono);
        font-size: 12px;
        letter-spacing: 0.06em;
        color: var(--pk-copper);
        text-decoration: underline;
        text-decoration-color: var(--pk-border-accent);
        text-underline-offset: 4px;
        transition: text-decoration-color 200ms ease;
      }
      .vr-credit-link:hover, .vr-credit-link:focus-visible { text-decoration-color: var(--pk-copper); }
      .vr-credit-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
      .vr-credit-link:focus-visible { outline: 1px solid var(--pk-copper); outline-offset: 3px; }
      .vr-end-btn {
        display: inline-block;
        font-family: var(--pk-mono);
        font-size: 13px;
        letter-spacing: 0.06em;
        padding: 0.8rem 1.2rem;
        border-radius: 2px;
        border: 1px solid var(--pk-border-accent);
        color: var(--pk-copper);
        text-decoration: none;
        transition: border-color 200ms ease, background 200ms ease;
      }
      .vr-end-btn:hover, .vr-end-btn:focus-visible { border-color: var(--pk-copper); }
      .vr-end-btn--primary { background: var(--pk-copper); color: var(--pk-bg); border-color: var(--pk-copper); }
      .vr-end-btn--primary:hover, .vr-end-btn--primary:focus-visible { background: var(--pk-heading); }
      .vr-end-btn:focus-visible { outline: 1px solid var(--pk-copper); outline-offset: 3px; }
      @media (max-width: 1279px) { .vr-strip-name { display: none; } }
      @media (max-width: 767px) {
        /* Phone: the super wraps to more lines, so the pillar sits higher
           above it, and the super's text steps down a size. */
        .pillar-slot--super { padding-bottom: 15rem !important; }
        .vr-super-hook { font-size: 10.5px !important; }
        .vr-strip-name { display: inline; }
        .vr-strip { padding: 0.6rem 1.25rem !important; }
        .vr-strip-eyebrow { display: none; }
      }
      @media (max-width: 767px) {
        /* Phone: the card spans the gutter, tighter, so it stays clear of the
           pillar headlines that sit low in the frame. */
        .vr-credit-wrap { padding: 0.75rem 1.25rem 0 !important; }
        .vr-credit { max-width: none !important; padding: 0.8rem 0.95rem 0.75rem !important; }
      }
      /* Pillar headlines rendered through <ScrollReveal>. Match the hero
         headline treatment exactly, same family/scale/weight/letter-spacing,
         parchment colour, left-aligned, 820px measure, drop shadow. */
      .pillar-reveal.scroll-reveal { margin: 0; }
      .pillar-reveal .scroll-reveal-text {
        display: block;
        max-width: 820px;
        font-size: clamp(2.75rem, 7vw, 5.5rem);
        font-weight: 400;
        letter-spacing: -0.025em;
        line-height: 1.04;
        color: var(--pk-copper);
        text-align: left;
        text-wrap: balance;
        text-shadow: 0 2px 40px rgba(16,20,30,0.85), 0 1px 8px rgba(16,20,30,0.7);
      }
    `}</style>
  );
}
