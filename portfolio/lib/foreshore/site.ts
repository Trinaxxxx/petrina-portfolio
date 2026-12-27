// The site design: terrain, planting, the existing features and the bridge.
// Edit this file to change the design. scene.ts only draws what is listed here.
//
// Units are metres. +X is right, +Y is up, and the sea is towards -Z.

export type View = "existing" | "proposed";

export type PlantKind = "palm" | "youngPalm" | "cabbageTree" | "youngCabbageTree" | "shrub";

export type Plant = {
  kind: PlantKind;
  x: number;
  z: number;
  /** Scale of the model. */
  s: number;
  /** Rotation in radians. */
  a: number;
};

export type Box = {
  at: [number, number, number];
  size: [number, number, number];
  colour: number;
  rotate?: [number, number, number];
};

type Random = () => number;

// ─── Maths helpers ───────────────────────────────────────────────────────────

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const noise = (x: number, y: number) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smoothstep(0, 1, x - i);
  const v = smoothstep(0, 1, y - j);
  return mix(
    mix(hash(i, j), hash(i + 1, j), u),
    mix(hash(i, j + 1), hash(i + 1, j + 1), u),
    v,
  );
};

// ─── Bridge and boardwalk dimensions ─────────────────────────────────────────

export const DECK_X = 1.2; // centre line
export const DECK_HALF = 0.95; // half the clear width
const DECK_Y = 0.2; // height above the flat ground
const DECK_START = 8.6;
const DECK_END = -10.2;

const BRIDGE = { start: 1.4, end: -7, rise: 0.18 };
const BRIDGE_LENGTH = BRIDGE.start - BRIDGE.end;

/** Seating platform beside the boardwalk, overlooking the creek. */
const LOOKOUT = { left: -1.55, right: DECK_X - DECK_HALF, near: 5.2, far: 2.3 };

/** Deck surface height. The bridge is a gentle camber, no steeper than 1 in 14. */
export function deckY(z: number) {
  if (z >= BRIDGE.start || z <= BRIDGE.end) return DECK_Y;
  return DECK_Y + BRIDGE.rise * Math.sin((Math.PI * (BRIDGE.start - z)) / BRIDGE_LENGTH) ** 2;
}

/** True where the proposed boardwalk or lookout covers the ground. */
export const builtOver = (x: number, z: number, margin = 0.05) =>
  Math.abs(x - DECK_X) < DECK_HALF + margin ||
  (x > LOOKOUT.left - margin &&
    x < LOOKOUT.right &&
    z > LOOKOUT.far - margin &&
    z < LOOKOUT.near + margin);

// ─── Terrain ─────────────────────────────────────────────────────────────────

export const CREEK_LEVEL = -0.42;

/** Centre line of the tidal creek, which bends out to sea on the far left. */
const creekZ = (x: number) =>
  -3.4 + 0.7 * Math.sin(x * 0.28 + 0.9) - 11 * smoothstep(-13, -32, x);
const creekDistance = (x: number, z: number) => Math.abs(z - creekZ(x));

/** Ground height: flat under the path, dunes to the sides, cut by the creek. */
export function groundY(x: number, z: number) {
  const fromDeck = Math.abs(x - DECK_X);
  const creek = creekDistance(x, z);
  const bumps = smoothstep(1.1, 3.2, fromDeck) * (noise(x * 0.42 + 9, z * 0.42) - 0.45) * 0.3;
  const dunes =
    smoothstep(6, 17, fromDeck) *
    (0.25 + noise(x * 0.16, z * 0.16 + 4) * 1.1) *
    smoothstep(-13, -7, z);
  return (
    (bumps + dunes) * smoothstep(0.8, 5, creek) -
    1.05 * (1 - smoothstep(0.5, 2.5, creek)) -
    smoothstep(-10.5, -19, z) * 1.25
  );
}

// ─── Grass ───────────────────────────────────────────────────────────────────

/** Full grass cover, ignoring structures: density at a point, and height. */
export function grassAt(x: number, z: number) {
  const shore = smoothstep(-10.4, -7.4, z + (noise(x * 0.5, z * 0.5) - 0.5) * 3);
  const cover = 0.45 + 0.55 * smoothstep(0.1, 0.3, noise(x * 0.55 + 40, z * 0.55));
  const dry = smoothstep(CREEK_LEVEL - 0.04, CREEK_LEVEL + 0.12, groundY(x, z));
  // Sedges stand taller along the water.
  const sedge = 1 + 0.45 * (1 - smoothstep(1.7, 3, creekDistance(x, z)));
  return {
    density: shore * cover * dry,
    height:
      (0.55 + 0.45 * shore) *
      (0.6 + 0.4 * cover) *
      mix(0.55, 1, smoothstep(DECK_HALF, DECK_HALF + 1.1, Math.abs(x - DECK_X))) *
      (0.75 + 0.6 * noise(x * 0.8 + 3, z * 0.8)) *
      sedge,
  };
}

/** Share of the proposed grass that exists today, after erosion and foot traffic. */
export function survivingGrass(x: number, z: number) {
  const wander = 0.35 * Math.sin(z * 0.7);
  const mainTrack = smoothstep(0.75, 1.5, Math.abs(x - DECK_X + 0.1 - wander));
  const sideTrack = smoothstep(0.3, 0.9, Math.abs(x + 2.3 + 0.55 * Math.sin(z * 0.5 + 1)));
  const banks = smoothstep(2, 3.6, creekDistance(x, z) + noise(x * 0.9, z * 0.9) - 0.5);
  const patchy = 0.12 + 0.88 * smoothstep(0.34, 0.6, noise(x * 0.38 + 20, z * 0.38 + 7));
  return mainTrack * mix(0.25, 1, sideTrack) * banks * patchy;
}

/** Ground colour (linear RGB) for one view. */
export function groundColour(x: number, z: number, view: View): [number, number, number] {
  const existing = view === "existing";
  const share = existing ? survivingGrass(x, z) : builtOver(x, z) ? 0 : 1;
  const grass = grassAt(x, z).density * share;
  const y = groundY(x, z);
  const wetSand = smoothstep(-12.6, -14.2, z);
  const mud = smoothstep(-0.08, CREEK_LEVEL, y) * smoothstep(-13, -11, z);
  const vary = 0.85 + 0.3 * noise(x * 1.3, z * 1.3);
  const sand = [mix(0.62, 0.33, wetSand), mix(0.47, 0.25, wetSand), mix(0.29, 0.17, wetSand)];
  const soil = [0.135, 0.125, 0.05];
  const bank = existing ? [0.23, 0.155, 0.09] : [0.12, 0.1, 0.055];
  return [0, 1, 2].map((i) => mix(mix(sand[i], soil[i], grass), bank[i], mud) * vary) as [
    number,
    number,
    number,
  ];
}

// ─── Planting ────────────────────────────────────────────────────────────────

const plants = (kind: PlantKind, list: [x: number, z: number, s: number, a: number][]): Plant[] =>
  list.map(([x, z, s, a]) => ({ kind, x, z, s, a }));

/** Established plants kept in the proposal, so they appear in both views. */
export const RETAINED: Plant[] = [
  ...plants("cabbageTree", [[-7.2, -7.4, 1.9, 0.4], [8.2, -6.9, 1.8, 2.6]]),
  ...plants("shrub", [
    [-5.4, -7.6, 0.4, 0.3], [6.4, -7.7, 0.36, 1.9], [9.6, -1.1, 0.42, 4.1],
    [-9.4, -0.2, 0.45, 2.2], [-8.6, -8.2, 0.42, 5.2], [11, -7.2, 0.45, 0.9],
  ]),
];

export const PROPOSED_PLANTS: Plant[] = [
  ...plants("palm", [
    [-4.3, -7.3, 0.92, 0.2], [-5.5, -6.4, 0.74, 2.4], [-3.3, -8.3, 0.66, 4.4],
    [4.9, -6.9, 1, 1.3], [6.1, -5.9, 0.8, 3.6], [3.9, -8.1, 0.7, 5.5],
  ]),
  ...plants("youngPalm", [
    [3.5, 1.3, 1.05, 0.8], [-4.6, 0.6, 1.1, 3.9], [5.5, 0.4, 0.9, 5.1], [-3.5, 3.9, 0.85, 1.7],
  ]),
  ...plants("cabbageTree", [[7.1, 0.9, 1.5, 4], [-6.6, 1.3, 1.45, 1.1]]),
  ...plants("youngCabbageTree", [
    [-1.7, -0.2, 1.3, 0], [-0.8, 0.4, 1, 1.4], [3.1, 0.1, 1.25, 2.2], [-2.9, -5.9, 1.35, 3.3],
    [-0.9, -6.6, 1.1, 5.4], [3.2, -5.6, 1.4, 4.6], [4.4, 0.5, 1, 0.6], [-3.9, -0.6, 1.2, 2.9],
    [3, 4.2, 1.1, 3.8], [-2.4, 5.6, 1.15, 5],
  ]),
  ...plants("shrub", [
    [-1.9, -7.4, 0.32, 1.2], [3, -7.2, 0.3, 3.1], [4.4, 2.6, 0.3, 4.7], [-5.8, 3.2, 0.36, 0.5],
    [6.6, 3.1, 0.36, 2.8], [-2.7, 1.4, 0.22, 5.9],
  ]),
];

/** Background palms: x, z, scale. Drawn as flat cards. */
export const BACKGROUND_PALMS: [number, number, number][] = [
  [-12.5, -8.8, 0.8], [-14, -7.9, 0.95], [-18, -7, 0.85], [-19.4, -8.2, 1], [-24, -2, 1],
  [-27, -3.4, 0.85], [13.5, -8.6, 0.85], [15.2, -7.7, 1], [18.5, -8.8, 0.9], [23, -8, 1.05],
  [25, -9, 0.85], [31, -8, 1], [36, -9, 1.05],
];

// ─── Structures ──────────────────────────────────────────────────────────────

const TIMBER = 0xa3917a;
const DECKING = 0xb7a78f;
const BEARER = 0x5d4936;
const STEEL = 0xc4c8c6;
const WEATHERED = 0x8a8378;

/** A box running along the deck between two points on its curve. */
function along(x: number, z0: number, z1: number, lift: number, w: number, h: number, colour: number): Box {
  const y0 = deckY(z0) + lift;
  const y1 = deckY(z1) + lift;
  return {
    at: [x, (y0 + y1) / 2, (z0 + z1) / 2],
    size: [w, h, Math.hypot(z1 - z0, y1 - y0) + 0.01],
    colour,
    rotate: [-Math.atan2(y1 - y0, z1 - z0) + (z1 < z0 ? Math.PI : 0), 0, 0],
  };
}

function range(from: number, to: number, count: number) {
  return Array.from({ length: count + 1 }, (_, i) => mix(from, to, i / count));
}

export function buildBridge(random: Random): Box[] {
  const boxes: Box[] = [];
  const left = DECK_X - DECK_HALF;
  const right = DECK_X + DECK_HALF;

  // Decking boards.
  for (let z = DECK_START; z > DECK_END; z -= 0.15) {
    const slope = (deckY(z + 0.05) - deckY(z - 0.05)) / 0.1;
    boxes.push({
      at: [DECK_X + (random() - 0.5) * 0.02, deckY(z) - 0.02, z],
      size: [DECK_HALF * 2, 0.04, 0.138],
      colour: DECKING,
      rotate: [-Math.atan(slope), 0, 0],
    });
  }
  // Edge joists on the ground sections.
  for (const x of [left + 0.08, right - 0.08]) {
    boxes.push(
      along(x, DECK_START, BRIDGE.start, -0.13, 0.07, 0.18, BEARER),
      along(x, BRIDGE.end, DECK_END, -0.13, 0.07, 0.18, BEARER),
    );
  }

  // Bridge: bearers, kerbs, handrails and wires follow the camber.
  const stations = range(BRIDGE.start, BRIDGE.end, 8);
  for (let i = 0; i < stations.length - 1; i++) {
    const [z0, z1] = [stations[i], stations[i + 1]];
    for (const x of [left + 0.18, right - 0.18]) {
      boxes.push(along(x, z0, z1, -0.18, 0.14, 0.28, BEARER));
    }
    for (const x of [left + 0.04, right - 0.04]) {
      boxes.push(
        along(x, z0, z1, 0.06, 0.07, 0.1, TIMBER),
        along(x, z0, z1, 1.02, 0.13, 0.05, TIMBER),
        ...[0.3, 0.54, 0.78].map((lift) => along(x, z0, z1, lift, 0.014, 0.014, STEEL)),
      );
    }
  }
  for (const z of stations) {
    for (const x of [left + 0.04, right - 0.04]) {
      boxes.push({ at: [x, deckY(z) + 0.42, z], size: [0.085, 1.16, 0.085], colour: TIMBER });
    }
  }
  // Two pairs of piles, set back on the banks so nothing stands in the water.
  const crossing = creekZ(DECK_X);
  for (const z of [crossing + 2.15, crossing - 2.15]) {
    boxes.push({
      at: [DECK_X, deckY(z) - 0.38, z],
      size: [DECK_HALF * 2 + 0.1, 0.16, 0.2],
      colour: BEARER,
    });
    for (const x of [left + 0.18, right - 0.18]) {
      boxes.push({ at: [x, -0.4, z], size: [0.2, 1.1, 0.2], colour: BEARER });
    }
  }

  // Lookout platform.
  const width = LOOKOUT.right - LOOKOUT.left;
  const middle = (LOOKOUT.right + LOOKOUT.left) / 2;
  for (let z = LOOKOUT.near; z > LOOKOUT.far; z -= 0.15) {
    boxes.push({ at: [middle, DECK_Y - 0.02, z], size: [width, 0.04, 0.138], colour: DECKING });
  }
  boxes.push(
    { at: [middle, 0.07, LOOKOUT.near], size: [width, 0.18, 0.07], colour: BEARER },
    { at: [middle, 0.07, LOOKOUT.far + 0.07], size: [width, 0.18, 0.07], colour: BEARER },
    {
      at: [LOOKOUT.left + 0.04, 0.07, (LOOKOUT.near + LOOKOUT.far) / 2],
      size: [0.07, 0.18, LOOKOUT.near - LOOKOUT.far],
      colour: BEARER,
    },
  );

  // Bench facing the creek and the sea.
  const benchZ = 4.3;
  for (let i = 0; i < 4; i++) {
    boxes.push({
      at: [middle, DECK_Y + 0.44, benchZ - 0.17 + i * 0.115],
      size: [1.45, 0.045, 0.1],
      colour: 0xb39a7a,
    });
  }
  for (const lift of [0.66, 0.8]) {
    boxes.push({
      at: [middle, DECK_Y + lift, benchZ + 0.27 + (lift - 0.66) * 0.25],
      size: [1.45, 0.1, 0.035],
      colour: 0xb39a7a,
      rotate: [0.22, 0, 0],
    });
  }
  for (const x of [middle - 0.58, middle + 0.58]) {
    boxes.push(
      { at: [x, DECK_Y + 0.21, benchZ], size: [0.09, 0.42, 0.42], colour: 0x8d8f88 },
      {
        at: [x, DECK_Y + 0.62, benchZ + 0.25],
        size: [0.05, 0.52, 0.04],
        colour: 0x8d8f88,
        rotate: [0.22, 0, 0],
      },
    );
  }
  return boxes;
}

/** Today's site: loose planks over the creek and what is left of a dune fence. */
export function buildExisting(random: Random): Box[] {
  const crossing = creekZ(DECK_X);
  const boxes: Box[] = [
    { at: [0.98, -0.01, crossing], size: [0.24, 0.05, 4.9], colour: WEATHERED, rotate: [0.012, 0.05, 0.02] },
    { at: [1.29, 0, crossing + 0.15], size: [0.22, 0.05, 4.7], colour: WEATHERED, rotate: [-0.01, -0.03, -0.03] },
  ];
  const posts: [number, number][] = [
    [-0.9, 6.4], [-1.1, 4.7], [-0.8, 3], [-1, 1.2], [3.3, 5.6], [3.5, 3.8], [3.2, 2], [3.4, 0.4],
    [-0.7, -7], [3.2, -7.3], [-0.9, -8.6],
  ];
  posts.forEach(([x, z], i) => {
    const fallen = i === 2 || i === 6;
    boxes.push({
      at: [x, groundY(x, z) + (fallen ? 0.05 : 0.36), z],
      size: [0.085, 0.95, 0.085],
      colour: WEATHERED,
      rotate: fallen
        ? [Math.PI / 2, 0, random() * 3]
        : [(random() - 0.5) * 0.5, random(), (random() - 0.5) * 0.5],
    });
  });
  return boxes;
}
