import { useEffect, type RefObject } from "react";

/* Motion helpers for the few places JavaScript drives movement. The curves and
   durations themselves live in tokens/tokens.json; these read the CSS variables
   built from it, so there is one source of truth. */

const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export const easing = (name: `--ease-${string}`) => token(name);

/** A duration token in milliseconds. Minifiers may rewrite 500ms as .5s. */
export const duration = (name: `--dur-${string}`) => {
  const value = token(name);
  return parseFloat(value) * (value.endsWith("ms") ? 1 : 1000);
};

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Keeps `--p` on the element at the page's scroll progress, 0 to 1. Written
    straight to the DOM so scrolling never re-renders the component. */
export function useScrollProgress(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
      const max = scrollHeight - clientHeight;
      ref.current?.style.setProperty("--p", String(max > 0 ? scrollTop / max : 0));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}
