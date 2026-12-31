import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { easing } from "@/lib/motion";

gsap.registerPlugin(CustomEase);

/** The site's glide curve (--ease-glide) as a GSAP ease. Call it in an effect. */
export function glideEase() {
  if (!CustomEase.get("glide")) {
    const points = easing("--ease-glide").match(/\(([^)]+)\)/)?.[1];
    if (!points) return "power4.out";
    CustomEase.create("glide", points);
  }
  return "glide";
}
