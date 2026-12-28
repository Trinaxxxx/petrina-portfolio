// The site design: headland, cove, planting, rocks and the beach stairs.
// Edit this file to change the design. scene.ts only draws what is described here.
//
// Units are metres. +X is right, +Y is up, the open sea is towards -Z and to
// the left, and sea level is y = 0.

export type View = "existing" | "proposed";

/** A box. Yaw turns it about the vertical, then pitch tips its long (z) axis. */
export type Box = {
  at: [number, number, number];
  size: [number, number, number];
  colour: number;
  yaw?: number;
  pitch?: number;
};

type Random = () => number;
type Point = { x: number; y: number; z: number };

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

// ─── Stairs ──────────────────────────────────────────────────────────────────

export const STAIR_HALF = 0.85; // half the deck width
const RAIL_HEIGHT = 1.02;

/** Centre line of the deck, from the clifftop to the sand. Level parts are landings. */
export const STAIRS: Point[] = [
  { x: -0.1, y: 12.75, z: 9 },
  { x: 0, y: 12.75, z: 2.6 },
  { x: 0.7, y: 8.75, z: -7 },
  { x: 0.85, y: 8.75, z: -9 },
  { x: 2.2, y: 4.6, z: -18.6 },
  { x: 2.6, y: 4.6, z: -20.6 },
  { x: 9.4, y: 1.5, z: -26.8 },
];

/** Distance from the stairs' centre line in plan, and the deck height there. */
export function nearestStair(x: number, z: number) {
  let distance = Infinity;
  let y = 0;
  for (let i = 1; i < STAIRS.length; i++) {
    const a = STAIRS[i - 1];
    const b = STAIRS[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < distance) {
      distance = d;
      y = mix(a.y, b.y, t);
    }
  }
  return { distance, y };
}

/** True where the proposed stairs cover the ground. */
export const builtOver = (x: number, z: number, margin = 0.05) =>
  nearestStair(x, z).distance < STAIR_HALF + margin;

// ─── Terrain ─────────────────────────────────────────────────────────────────

type CoastPoint = {
  x: number;
  z: number;
  /** Height of the land above the beach, and how far inland it takes to get there. */
  top: number;
  run: number;
  /** 0 is a walkable slope, 1 is a sheer cliff. */
  cliff: number;
  /** Width of dry sand. */
  beach: number;
};

/** The back of the beach, from left to right. Land is on the +Z and +X side. */
const COAST: CoastPoint[] = [
  { x: -160, z: 10, top: 12, run: 16, cliff: 0.6, beach: 1 },
  { x: -44, z: -9, top: 12, run: 17, cliff: 0.5, beach: 1 },
  { x: -15, z: -18, top: 12, run: 22, cliff: 0.25, beach: 2 },
  { x: -3, z: -22, top: 12, run: 25, cliff: 0, beach: 7 },
  { x: 9, z: -25, top: 12, run: 27, cliff: 0, beach: 13 },
  { x: 20, z: -31, top: 13, run: 26, cliff: 0, beach: 16 },
  { x: 27, z: -42, top: 15, run: 24, cliff: 0.05, beach: 15 },
  { x: 26, z: -54, top: 15, run: 14, cliff: 0.7, beach: 11 },
  { x: 17, z: -62, top: 14, run: 6, cliff: 1, beach: 5 },
  { x: 13, z: -72, top: 14, run: 5, cliff: 1, beach: 2 },
  { x: 22, z: -88, top: 13, run: 5, cliff: 1, beach: 1 },
  { x: 70, z: -112, top: 12, run: 6, cliff: 1, beach: 1 },
  { x: 260, z: -150, top: 12, run: 6, cliff: 1, beach: 1 },
];

/** Position relative to the coast. `inland` is negative on the beach and at sea. */
export function coastAt(x: number, z: number) {
  let best = Infinity;
  let bestAcross = 0;
  let inland = 0;
  let at = { top: 0, run: 1, cliff: 0, beach: 1 };
  for (let i = 1; i < COAST.length; i++) {
    const a = COAST[i - 1];
    const b = COAST[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (length * length), 0, 1);
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    const across = (dx * (z - a.z) - dz * (x - a.x)) / length;
    // At a corner two segments tie. The one seen more squarely knows the side.
    if (d < best - 1e-6 || (d < best + 1e-6 && Math.abs(across) > Math.abs(bestAcross))) {
      best = d;
      bestAcross = across;
      inland = across < 0 ? -d : d;
      at = {
        top: mix(a.top, b.top, t),
        run: mix(a.run, b.run, t),
        cliff: mix(a.cliff, b.cliff, t),
        beach: mix(a.beach, b.beach, t),
      };
    }
  }
  return { inland, ...at };
}

const BEACH_BACK = 1.4; // height where the sand meets the slope
const LEDGE = { near: 11.8, far: 10.2, drop: 2 }; // rock step across the slope

export function groundY(x: number, z: number) {
  const { inland, top, run, cliff, beach } = coastAt(x, z);
  if (inland < 0) {
    const out = -inland;
    const ripple = (noise(x * 0.25, z * 0.25) - 0.5) * 0.12;
    if (out < beach) return BEACH_BACK * (1 - out / beach) + ripple * (out / beach);
    return Math.max(-5, -(out - beach) * 0.07 + ripple * smoothstep(8, 0, out - beach));
  }
  // Walkable slope, with a rock ledge partway up.
  const ramp = clamp(inland / run, 0, 1);
  const step =
    LEDGE.drop *
    (smoothstep(LEDGE.far, LEDGE.near, inland) - smoothstep(5, 17, inland)) *
    (0.55 + 0.9 * noise(x * 0.12 + 7, z * 0.05)) *
    smoothstep(26, 15, x);
  const slope = BEACH_BACK + (top - BEACH_BACK) * (ramp * 0.75 + smoothstep(0, 1, ramp) * 0.25) + step;
  // Cliff, with buttresses cut into the face.
  const cut = inland - 3.4 * noise(x * 0.24, z * 0.24) - 1.5 * noise(x * 0.7 + 5, z * 0.7);
  const face =
    BEACH_BACK +
    (top - BEACH_BACK) * (0.6 * smoothstep(-0.8, 1.2, cut) + 0.4 * smoothstep(1.7, 4, cut));
  const hill = Math.min(9, 0.16 * Math.max(0, inland - run)) * smoothstep(12, 30, x);
  const nearStairs = smoothstep(1, 4, nearestStair(x, z).distance);
  const bumps =
    (noise(x * 0.3 + 9, z * 0.3) - 0.5) * 1.1 * mix(0.15, 1, nearStairs) +
    (noise(x * 0.9, z * 0.9 + 4) - 0.5) * 0.3 * mix(0.3, 1, nearStairs);
  return mix(slope, face, smoothstep(0.1, 0.8, cliff)) + hill + bumps * smoothstep(0, 4, inland);
}

/** Steepness of the ground: rise over run. */
export function slopeAt(x: number, z: number, e = 0.4) {
  return Math.hypot(
    groundY(x + e, z) - groundY(x - e, z),
    groundY(x, z + e) - groundY(x, z - e),
  ) / (2 * e);
}

/** Bare rock showing through the slope, 0 to 1. */
export function rockAt(x: number, z: number) {
  const { inland } = coastAt(x, z);
  if (inland < 0) return 0;
  const ledge = smoothstep(9.2, 10.4, inland) * smoothstep(12.8, 11.6, inland);
  const patches = smoothstep(0.62, 0.78, noise(x * 0.32 + 30, z * 0.32));
  return Math.max(ledge * 0.9, patches * 0.8);
}

// ─── Vegetation ──────────────────────────────────────────────────────────────

/** Rough headland grass: density at a point, and height. */
export function grassAt(x: number, z: number) {
  const { inland } = coastAt(x, z);
  const edge = smoothstep(0.2, 2.4, inland + (noise(x * 0.6, z * 0.6) - 0.5) * 2);
  const cover = 0.5 + 0.5 * smoothstep(0.2, 0.45, noise(x * 0.5 + 40, z * 0.5));
  return {
    density: edge * cover * (1 - 0.85 * rockAt(x, z)),
    height:
      (0.6 + 0.4 * cover) *
      (0.7 + 0.7 * noise(x * 0.7 + 3, z * 0.7)) *
      // Trodden short around the clifftop viewpoint.
      mix(0.35, 1, smoothstep(2, 8, Math.hypot(x, z - 6))),
  };
}

/** Where coastal heath can grow, 0 to 1. The near slope only fills in once planted. */
export function heathAt(x: number, z: number) {
  const { inland } = coastAt(x, z);
  return smoothstep(0.6, 2.2, inland) * (0.72 + 0.28 * smoothstep(0.3, 0.5, noise(x * 0.22, z * 0.22 + 60)));
}

/** Share of the proposed heath that grows here today. Distant slopes are untouched. */
export const heathToday = (x: number, z: number) => mix(0.05, 1, smoothstep(24, 40, Math.hypot(x - 2, z + 6)));

/** Ground colour (linear RGB) for one view. */
export function groundColour(x: number, z: number, view: View): [number, number, number] {
  const { inland } = coastAt(x, z);
  const y = groundY(x, z);
  const wet = smoothstep(0.55, 0.12, y);
  const sand = [mix(0.72, 0.3, wet), mix(0.5, 0.215, wet), mix(0.29, 0.14, wet)];
  const rock = [0.27, 0.215, 0.15];
  const turf = view === "existing" ? [0.2, 0.185, 0.065] : [0.1, 0.1, 0.035];
  const bare = rockAt(x, z) * (view === "existing" ? 1 : 0.6);
  const vary = inland < 0 ? 0.94 + 0.12 * noise(x * 0.5, z * 0.5) : 0.82 + 0.36 * noise(x * 1.1, z * 1.1);
  const land = smoothstep(-0.4, 1.4, inland + (noise(x * 0.8, z * 0.8) - 0.5) * 2);
  return [0, 1, 2].map((i) => mix(sand[i], mix(turf[i], rock[i], bare), land) * vary) as [
    number,
    number,
    number,
  ];
}

// ─── Rocks ───────────────────────────────────────────────────────────────────

export type Rock = { x: number; y: number; z: number; size: [number, number, number]; yaw: number; tone: number };

const OUTCROPS: [x: number, z: number, size: number][] = [
  [-3.2, -1.4, 1.5], [3.6, -2, 1.7], [0.3, -4.4, 1.4], [-5.6, -5.4, 1.6], [6.4, -6.4, 1.7],
  [2.4, -8.6, 1.3], [-2.2, -9.4, 1.5], [9.8, -3.6, 1.5],
];

/** Boulders on the slope, along the ledge and at the water's edge. */
export function buildRocks(random: Random): { both: Rock[]; existingOnly: Rock[] } {
  const both: Rock[] = [];
  const existingOnly: Rock[] = [];
  const add = (x: number, z: number, s: number, flat = 0.7) => {
    const size: Rock["size"] = [s * (0.8 + random() * 0.6), s * flat * (0.7 + random() * 0.5), s * (0.8 + random() * 0.5)];
    const rock = { x, y: groundY(x, z) - size[1] * 0.25, z, size, yaw: random() * 6.283, tone: 0.75 + random() * 0.5 };
    const stair = nearestStair(x, z);
    const reach = Math.max(size[0], size[2]);
    // Keep the clifftop viewpoint open.
    if (z > 1.5 && stair.distance < 1.6 + reach) return;
    // The stairs stand above the rock. Only what would hit the deck is cleared.
    const hitsDeck = stair.distance < STAIR_HALF + reach && rock.y + size[1] > stair.y - 0.35;
    (hitsDeck ? existingOnly : both).push(rock);
  };
  // Outcrops: one large rock with smaller ones gathered around it.
  const outcrop = (x: number, z: number, s: number) => {
    add(x, z, s, 0.75);
    for (let i = 0, n = 3 + Math.floor(random() * 5); i < n; i++) {
      const angle = random() * 6.283;
      const reach = s * (0.9 + random() * 1.5);
      add(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach, s * (0.18 + random() * 0.45));
    }
  };
  // Placed by hand, for the view down the slope.
  for (const [x, z, s] of OUTCROPS) outcrop(x, z, s);
  for (let i = 0; i < 46; i++) {
    const x = mix(-24, 26, random());
    const z = mix(-26, 8, random());
    if (coastAt(x, z).inland > 2) outcrop(x, z, 0.4 + random() ** 1.8 * 1.2);
  }
  for (let i = 0; i < 160; i++) {
    const x = mix(-24, 26, random());
    const z = mix(-26, 8, random());
    if (coastAt(x, z).inland > 1) add(x, z, 0.14 + random() ** 3 * 0.6);
  }
  // Broken rock along the ledge.
  for (let i = 0; i < 1500; i++) {
    const x = mix(-22, 18, random());
    const z = mix(-24, 2, random());
    const { inland } = coastAt(x, z);
    if (inland < 9.4 || inland > 11.8) continue;
    // Gaps between groups, so it does not read as a wall.
    if (noise(x * 0.35 + 11, 3) < 0.36) continue;
    add(x, z, 0.25 + random() ** 2 * 1.35, 0.85);
  }
  // Fallen rock around the headland and along the left-hand shore.
  for (let i = 0; i < 700; i++) {
    const left = i % 2 === 0;
    const x = left ? mix(-60, -8, random()) : mix(6, 32, random());
    const z = left ? mix(-34, -6, random()) : mix(-84, -52, random());
    const { inland, beach } = coastAt(x, z);
    if (inland > 0.8 || inland < -beach - 5 || beach > 11) continue;
    add(x, z, 0.35 + random() ** 2 * 1.7);
  }
  return { both, existingOnly };
}

// ─── Stair structure ─────────────────────────────────────────────────────────

const DECKING = 0xc9bfb1;
const RAIL = 0xc6beb3;
const POST = 0xb3aa9e;
const BEARER = 0x7d7266;

/** A straight timber between two points. */
function beam(a: Point, b: Point, w: number, h: number, colour: number, lift = 0): Box {
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const length = Math.hypot(dx, dy, dz);
  return {
    at: [(a.x + b.x) / 2, (a.y + b.y) / 2 + lift, (a.z + b.z) / 2],
    size: [w, h, length + w * 0.5],
    colour,
    yaw: Math.atan2(dx, dz),
    pitch: -Math.asin(dy / length),
  };
}

/** The centre line moved sideways, with mitred corners. */
function offsetLine(offset: number): Point[] {
  const headings = STAIRS.slice(1).map((b, i) => Math.atan2(b.x - STAIRS[i].x, b.z - STAIRS[i].z));
  return STAIRS.map((p, i) => {
    const before = headings[Math.max(0, i - 1)];
    const after = headings[Math.min(headings.length - 1, i)];
    const middle = Math.atan2(Math.sin(before) + Math.sin(after), Math.cos(before) + Math.cos(after));
    const reach = offset / Math.cos((after - before) / 2);
    return { x: p.x + Math.cos(middle) * reach, y: p.y, z: p.z - Math.sin(middle) * reach };
  });
}

export function buildStairs(random: Random): Box[] {
  const boxes: Box[] = [];

  for (let i = 1; i < STAIRS.length; i++) {
    const a = STAIRS[i - 1];
    const b = STAIRS[i];
    const run = Math.hypot(b.x - a.x, b.z - a.z);
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const level = a.y === b.y;
    // Level parts are close-boarded. Flights have one tread per step.
    const count = level ? Math.round(run / 0.15) : Math.round(Math.abs(b.y - a.y) / 0.165);
    const going = run / count;
    for (let s = 0; s < count; s++) {
      const t = (s + 0.5) / count;
      const y = level ? a.y : mix(a.y, b.y, (s + 1) / (count + 0.0001));
      const colour = DECKING;
      const at: Box["at"] = [
        mix(a.x, b.x, t) + (random() - 0.5) * 0.02,
        y - 0.022,
        mix(a.z, b.z, t),
      ];
      if (level) {
        boxes.push({ at, size: [STAIR_HALF * 2, 0.044, going - 0.012], colour, yaw });
      } else {
        // Two boards per tread, with a dark gap between.
        for (const side of [-0.25, 0.25]) {
          boxes.push({
            at: [at[0] + Math.sin(yaw) * going * side, at[1], at[2] + Math.cos(yaw) * going * side],
            size: [STAIR_HALF * 2, 0.044, going * 0.5 - 0.012],
            colour,
            yaw,
          });
        }
      }
    }
  }
  // Square platform where the stairs turn towards the beach.
  const turn = STAIRS[5];
  for (let s = -5; s <= 5; s++) {
    const yaw = Math.PI - 0.51; // halfway between the two headings
    boxes.push({
      at: [turn.x + Math.sin(yaw) * s * 0.15, turn.y - 0.03, turn.z + Math.cos(yaw) * s * 0.15],
      size: [STAIR_HALF * 2, 0.044, 0.138],
      colour: DECKING,
      yaw,
    });
  }

  for (const side of [-1, 1]) {
    const edge = offsetLine(side * (STAIR_HALF - 0.1));
    const rail = offsetLine(side * (STAIR_HALF + 0.05));
    for (let i = 1; i < STAIRS.length; i++) {
      const drop = STAIRS[i].y === STAIRS[i - 1].y ? -0.15 : -0.2;
      boxes.push(
        beam(edge[i - 1], edge[i], 0.07, 0.24, BEARER, drop),
        beam(rail[i - 1], rail[i], 0.15, 0.045, RAIL, RAIL_HEIGHT),
        beam(rail[i - 1], rail[i], 0.045, 0.13, RAIL, RAIL_HEIGHT - 0.09),
        beam(rail[i - 1], rail[i], 0.045, 0.13, RAIL, 0.5),
      );
      // Posts run from the ground to the handrail.
      const [a, b] = [rail[i - 1], rail[i]];
      const bays = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 2.1));
      for (let s = i === 1 ? 0 : 1; s <= bays; s++) {
        const t = s / bays;
        const [x, y, z] = [mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t)];
        const foot = groundY(x, z) - 0.4;
        const head = y + RAIL_HEIGHT - 0.02;
        boxes.push({
          at: [x, (foot + head) / 2, z],
          size: [0.1, head - foot, 0.1],
          colour: POST,
          yaw: Math.atan2(b.x - a.x, b.z - a.z),
        });
      }
    }
  }
  return boxes;
}

/** Figures quoted in the case study. */
export function stairFacts() {
  let plan = 0;
  let treads = 0;
  for (let i = 1; i < STAIRS.length; i++) {
    const [a, b] = [STAIRS[i - 1], STAIRS[i]];
    plan += Math.hypot(b.x - a.x, b.z - a.z);
    treads += Math.round(Math.abs(b.y - a.y) / 0.165);
  }
  return { plan, treads, drop: STAIRS[0].y - STAIRS[STAIRS.length - 1].y };
}
