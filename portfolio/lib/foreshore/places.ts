// The words on the Aerial view: what each label says, and where it points. Heights
// and gradients are read from the design, so they stay right when it changes.

import { stairSlope } from "./analysis";
import { LANDINGS, PATHS, STAIRS, mix, pathAt, type View } from "./site";
import { MAX_PLACES, type OverlayId } from "./views";

type Label = {
  text: string;
  x: number;
  z: number;
  /** Height, if it is not on the ground. */
  y?: number;
  /** Set if it only applies to one side of the divider. */
  only?: View;
};

const between = (a: number, b: number) => ({
  x: mix(STAIRS[a].x, STAIRS[b].x, 0.5),
  y: mix(STAIRS[a].y, STAIRS[b].y, 0.5),
  z: mix(STAIRS[a].z, STAIRS[b].z, 0.5),
});
const [head, foot] = [STAIRS[0], STAIRS[STAIRS.length - 1]];
const [, middle, lower] = LANDINGS;
const flight = between(1, 2);
const path = { x: 11, z: 15.5 };
const metres = (y: number) => `${y.toFixed(1)} m`;
const oneIn = (slope: number) => `1:${(1 / slope).toFixed(1)}`;

/** Slope of the steepest length of footpath, the link to the stairs included. */
const steepest = Math.max(...PATHS.proposed.flatMap((line) => line.slice(1).map((b, i) => Math.abs(b.y - line[i].y) / Math.hypot(b.x - line[i].x, b.z - line[i].z))));

/** Most important first: where two would overlap, the later one loses its words. */
export const PLACES: Record<OverlayId, Label[]> = {
  none: [
    { text: "New stairs", x: 0.9, z: -10.5, only: "proposed" },
    { text: "Area affected", x: -29.7, z: 0.5 },
    { text: "Clifftop footpath", ...path },
    { text: "Beach", x: 14, z: -34 },
  ],
  types: [],
  slope: [
    { text: `Stairs, ${oneIn(stairSlope(flight.x, flight.z))}`, ...flight, only: "proposed" },
    { text: "Level landing", ...lower, only: "proposed" },
    { text: `Footpath, 1:${Math.floor(1 / steepest)} or gentler`, ...path },
  ],
  elevation: [
    { text: `Top, ${metres(head.y)}`, ...head, only: "proposed" },
    { text: `Foot, ${metres(foot.y)}`, ...foot, only: "proposed" },
    { text: `Landing, ${metres(middle.y)}`, ...middle, only: "proposed" },
    { text: `Footpath, ${metres(pathAt(path.x, path.z)!.y)}`, ...path },
  ],
  access: [
    { text: "Scramble to the beach", x: 1.5, z: -9, only: "existing" },
    { text: "Joins the footpath", ...head, only: "proposed" },
    { text: "Beach", ...foot, only: "proposed" },
    { text: "Clifftop footpath", ...path },
  ],
};
if (Object.values(PLACES).some((labels) => labels.length > MAX_PLACES)) throw new Error("Raise MAX_PLACES in views.ts");
