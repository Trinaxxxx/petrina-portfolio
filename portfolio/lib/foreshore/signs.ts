// Wayfinding signs: what they say and where they stand. The 3D scene builds them
// and the site map marks them, so both always match. Figures come from the stairs.

import { JUNCTION, LANDINGS, STAIRS, stairFacts } from "./site";

const { plan, treads } = stairFacts();
const foot = STAIRS[STAIRS.length - 1];
const last = STAIRS[STAIRS.length - 2];
const length = Math.hypot(foot.x - last.x, foot.z - last.z);
const out = { x: (foot.x - last.x) / length, z: (foot.z - last.z) / length }; // the way you face as you step onto the sand
const metres = Math.round(plan / 10) * 10;

/** Line drawings on a 24 by 24 grid, shared by the map, its key and the signs. */
export const ICONS = {
  path: "M13 4.5a1.4 1.4 0 1 0-.1 0M9.5 20l2-5.5M15.5 20l-2.5-5-1.5-1.5.8-5M8.5 12l1.5-3 2.3-.5L14.5 11l2.5 1",
  seat: "M6 5v14M6 13h12v6M6 9h1M18 13v-3h-5",
  lookout: "M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6ZM12 9.5a2.5 2.5 0 1 0 .1 0",
  stairs: "M4 19h4v-4h4v-4h4V7h4",
  landing: "M8 6v12M16 6v12",
  plant: "M12 20V10M12 14C7 14 5 11 5 7c4 0 7 2 7 7ZM12 11c0-4 3-6 7-6 0 4-2 7-7 7",
  beach: "M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0",
  cliff: "M12 4 21 19H3ZM12 10v4M12 16.4v.2",
  here: "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11ZM12 8a2 2 0 1 0 .1 0",
  arrow: "M12 20V4.5M5.5 11 12 4.5 18.5 11",
};

export type Sign = {
  letter: string;
  name: string;
  /** Where to find it, for the key beside the map. */
  place: string;
  icon: keyof typeof ICONS;
  title: string;
  lines: string[];
  /** Which way its arrow points, in degrees: 0 is straight ahead, and negative is left. */
  arrow?: number;
  /** Draws the site map on the sign. */
  map?: boolean;
  at: { x: number; y: number; z: number };
  /** Direction the face looks: 0 is inland, and it turns towards the right. */
  yaw: number;
  /** Width and height of the panel, and the height of its middle above the ground, in metres. */
  size: [number, number];
  up: number;
};

export const SIGNS: Sign[] = [
  {
    letter: "A", name: "Map board", place: "On the paved area, before the stairs",
    icon: "here", title: "You are here", lines: ["Beach stairs and clifftop footpath"], map: true,
    at: { x: JUNCTION.x - 1.95, y: JUNCTION.y, z: JUNCTION.z - 0.35 }, yaw: 1.1, size: [1.2, 1], up: 1.35,
  },
  {
    letter: "B", name: "Direction sign", place: "Beside the footpath, where the stairs begin",
    icon: "beach", title: "Beach", lines: [`${treads} steps, about ${metres} m`], arrow: -45,
    at: { x: 3.6, y: JUNCTION.y, z: 12.35 }, yaw: 0.35, size: [0.95, 0.42], up: 1.75,
  },
  {
    letter: "C", name: "Stair notice", place: "At the top of the stairs",
    icon: "stairs", title: "Steps only", lines: [`${treads} steps, ${LANDINGS.length} landings`, "Handrails on both sides", "Footpath is step-free"],
    at: { x: 1.3, y: JUNCTION.y, z: 9.25 }, yaw: 0, size: [0.62, 0.62], up: 1.35,
  },
  {
    letter: "D", name: "Beach marker", place: "At the foot of the stairs, facing the beach",
    icon: "stairs", title: "Way up", lines: [`${treads} steps to the footpath`], arrow: 45,
    at: { x: foot.x + out.x * 0.3 - out.z * 1.35, y: foot.y, z: foot.z + out.z * 0.3 + out.x * 1.35 },
    yaw: Math.atan2(out.x, out.z), size: [0.75, 0.42], up: 2.1,
  },
];
