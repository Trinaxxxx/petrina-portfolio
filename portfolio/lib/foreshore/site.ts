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

// Laid out to Australia's building code for public stairs, as published summaries
// give it. Outdoor stairs may fall under another standard, so a real design needs checking.
export const STAIR_RULES = {
  risers: 18, // most in one flight
  inARow: 36, // most before the stairs must turn by 30 degrees or more
  gap: 0.125, // no opening in the railing may let a ball this wide through
  barrier: 1, // height of the railing at landings
  handrail: [0.865, 1], // height of the handrail above the front of each step
};
const FLIGHT = { risers: 17, going: 0.35 };
const TURN = 36; // degrees
const RAIL_HEIGHT = 1.02;
const HANDRAIL_HEIGHT = 0.93;

/** Centre line of the deck, from the clifftop to the sand. Level parts are landings. */
export const STAIRS: Point[] = (() => {
  const points: Point[] = [{ x: -0.1, y: 12.75, z: 9 }];
  const drop = (12.75 - 1.4) / 4; // four equal flights, ending level with the sand
  const go = (length: number, down = 0, heading = 0) => {
    const from = points[points.length - 1];
    const angle = (heading * Math.PI) / 180;
    points.push({ x: from.x + Math.sin(angle) * length, y: from.y - down, z: from.z - Math.cos(angle) * length });
  };
  const flight = FLIGHT.risers * FLIGHT.going;
  go(7.6); // lookout
  go(flight, drop);
  go(2);
  go(flight, drop);
  go(1.2); // the middle landing, where the stairs turn towards the beach
  go(1.2, 0, TURN);
  go(flight, drop, TURN);
  go(1.8, 0, TURN);
  go(flight, drop, TURN);
  go(1.2, 0, TURN); // level pad on the sand
  return points;
})();
const CORNER = 5; // the point where they turn

/** Middle of each landing between flights, from the top down. */
export const LANDINGS: Point[] = [[2, 3], [CORNER, CORNER], [7, 8]].map(([a, b]) => ({
  x: mix(STAIRS[a].x, STAIRS[b].x, 0.5), y: STAIRS[a].y, z: mix(STAIRS[a].z, STAIRS[b].z, 0.5),
}));

/** The sloping parts, as pairs of points. */
export const FLIGHT_PARTS = STAIRS.slice(1).flatMap((b, i) => (b.y === STAIRS[i].y ? [] : [[STAIRS[i], b]]));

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
  let at = 1;
  let part = 0;
  for (let i = 1; i < COAST.length; i++) {
    const a = COAST[i - 1];
    const b = COAST[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.sqrt(dx * dx + dz * dz); // this runs hundreds of thousands of times, and Math.hypot is slow
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (length * length), 0, 1);
    const [awayX, awayZ] = [x - a.x - dx * t, z - a.z - dz * t];
    const d = Math.sqrt(awayX * awayX + awayZ * awayZ);
    const across = (dx * (z - a.z) - dz * (x - a.x)) / length;
    // At a corner two segments tie. The one seen more squarely knows the side.
    if (d < best - 1e-6 || (d < best + 1e-6 && Math.abs(across) > Math.abs(bestAcross))) {
      best = d;
      bestAcross = across;
      inland = across < 0 ? -d : d;
      at = i;
      part = t;
    }
  }
  const [a, b] = [COAST[at - 1], COAST[at]];
  return {
    inland,
    top: mix(a.top, b.top, part),
    run: mix(a.run, b.run, part),
    cliff: mix(a.cliff, b.cliff, part),
    beach: mix(a.beach, b.beach, part),
  };
}

const BEACH_BACK = 1.4; // height where the sand meets the slope
const LEDGE = { near: 11.8, far: 10.2, drop: 2 }; // rock step across the slope

/** The land before the footpath was built. */
function naturalY(x: number, z: number) {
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

/** Height of the ground, with the paving in one version graded into it. They only differ around JUNCTION. */
export function groundY(x: number, z: number, view: View = "proposed") {
  const natural = naturalY(x, z);
  const path = pathAt(x, z, view);
  if (!path || path.edge > PATH_RULES.verge + 4) return natural;
  // Flush with the paving (20 mm under, so it never shows through), a level verge, then a bank back to the land.
  const bank = mix(2, 4, smoothstep(8, 11, z));
  return mix(path.y - 0.02, natural, smoothstep(PATH_RULES.verge, PATH_RULES.verge + bank, path.edge));
}

/** How much higher the ground is today than in the proposal, where the new paved area is built up. */
export const groundLift = (x: number, z: number) =>
  Math.hypot(x - JUNCTION.x, z - JUNCTION.z) > JUNCTION.radius + 8 ? 0 : groundY(x, z, "existing") - groundY(x, z);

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

// ─── Footpath ────────────────────────────────────────────────────────────────
// Laid out to the access limits below, which follow AS 1428.1 as summarised in
// published guides. A real path needs checking against the standard itself.

export const PATH_RULES = {
  steepest: 1 / 20, // along the path
  noLandings: 1 / 33, // no steeper than this, and rest landings are not needed
  crossfall: 1 / 40, // from side to side
  width: 1.8, // room for two wheelchairs to pass
  verge: 0.6, // level ground beside the paving, so a wheel can leave it safely
};
export const PATH_HALF = PATH_RULES.width / 2;
const CROSSFALL = 1 / 50; // enough to shed water

type PathPoint = { x: number; z: number; y: number };

/** New level paved area beside the path, at the top of the stairs, with room to turn a wheelchair and to rest. */
export const JUNCTION = { x: 0, z: 12.2, y: 12.72, radius: 2.6 };

/** The clifftop footpath, which is there today. It bends inland to stay off the hill. */
const CLIFFTOP: PathPoint[] = smoothLine([
  { x: -112, z: 33, y: 12.05 }, { x: -72, z: 24, y: 12.1 }, { x: -52, z: 21.5, y: 12.1 }, { x: -36, z: 17.8, y: 12.1 }, { x: -22, z: 16, y: 12.28 },
  { x: -10, z: 14.3, y: 12.55 }, { x: -2.6, z: 14, y: 12.72 }, { x: 2.6, z: 14, y: 12.72 }, { x: 10, z: 15, y: 12.55 }, { x: 16, z: 18.6, y: 12.45 },
  { x: 18.6, z: 26, y: 12.35 }, { x: 17, z: 38, y: 12.2 }, { x: 13, z: 56, y: 12.1 }, { x: 11, z: 78, y: 12.1 }, { x: 11, z: 100, y: 12.1 },
]);
/** From the new paved area to the top of the stairs. */
const LINK: PathPoint[] = [{ x: 0, z: 10.4, y: 12.72 }, { x: -0.1, z: 8.95, y: 12.75 }];

/** The paths in each version. The paved area at JUNCTION comes with the link. */
export const PATHS: Record<View, PathPoint[][]> = { existing: [CLIFFTOP], proposed: [CLIFFTOP, LINK] };

/** Rounds the corners of a line, passing through every point. Heights run straight between points. */
function smoothLine(points: PathPoint[], steps = 6): PathPoint[] {
  const at = (i: number) => points[clamp(i, 0, points.length - 1)];
  const curve = (a: number, b: number, c: number, d: number, t: number) =>
    b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const line = Array.from({ length: (points.length - 1) * steps + 1 }, (_, k) => {
    const i = Math.floor(k / steps);
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const t = (k % steps) / steps;
    return { x: curve(a.x, b.x, c.x, d.x, t), z: curve(a.z, b.z, c.z, d.z, t), y: b.y };
  });
  // Spread each change in height evenly over the distance walked, not over the steps of the curve.
  for (let i = 0; i + 1 < points.length; i++) {
    const part = line.slice(i * steps, (i + 1) * steps + 1);
    const walked = part.map((_, k) => part.slice(1, k + 1).reduce((sum, p, j) => sum + Math.hypot(p.x - part[j].x, p.z - part[j].z), 0));
    part.forEach((p, k) => (p.y = mix(points[i].y, points[i + 1].y, walked[k] / walked[steps])));
  }
  return line;
}

/** Sideways tilt of the main path, easing to level at the junction. */
export const crossfallAt = (x: number) => CROSSFALL * smoothstep(4, 9, Math.abs(x - JUNCTION.x));

/**
 * The footpath nearest to a point, or null if none is near: distance from the edge
 * of the paving (negative on it), surface height, and slope along the way you walk.
 */
export function pathAt(x: number, z: number, view: View = "proposed") {
  if (z < 4) return null;
  let best = view === "proposed" ? Math.hypot(x - JUNCTION.x, z - JUNCTION.z) - JUNCTION.radius : Infinity;
  let found = best < 8 ? { edge: best, y: JUNCTION.y, slope: 0 } : null;
  best = Math.min(best, 8);
  for (const line of PATHS[view]) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1];
      const b = line[i];
      const reach = best + PATH_HALF;
      if (z < Math.min(a.z, b.z) - reach || z > Math.max(a.z, b.z) + reach) continue;
      if (x < Math.min(a.x, b.x) - reach || x > Math.max(a.x, b.x) + reach) continue;
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const length = Math.hypot(dx, dz);
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (length * length), 0, 1);
      const edge = Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - PATH_HALF;
      if (edge >= best) continue;
      best = edge;
      // Positive on the inland side, which sits higher.
      const across = clamp((dx * (z - a.z) - dz * (x - a.x)) / length, -PATH_HALF, PATH_HALF);
      const tilt = line === CLIFFTOP ? crossfallAt(x) * across : 0;
      found = { edge, y: mix(a.y, b.y, t) + tilt, slope: Math.abs(b.y - a.y) / length };
    }
  }
  return found;
}

export const onPath = (x: number, z: number, margin = 0, view: View = "proposed") => {
  const path = pathAt(x, z, view);
  return path !== null && path.edge < margin;
};

/** Boxes for the bench on the paved area, facing the open sea. It has a back and arms, and a clear space for a wheelchair beside it. */
export const BENCH = { x: 1.55, z: 11.65, yaw: 1.05 };
export function buildBench(): Box[] {
  const [sin, cos] = [Math.sin(BENCH.yaw), Math.cos(BENCH.yaw)];
  const box = (dx: number, dy: number, dz: number, size: Box["size"], colour = DECKING, pitch = 0): Box => ({
    at: [BENCH.x + dx * cos + dz * sin, JUNCTION.y + dy, BENCH.z - dx * sin + dz * cos], size, colour, pitch, yaw: BENCH.yaw,
  });
  return [
    ...[-0.17, 0, 0.17].map((dz) => box(0, 0.435, dz, [1.6, 0.03, 0.15])),
    ...[0.6, 0.78].map((dy) => box(0, dy, 0.27 + (dy - 0.6) * 0.25, [1.6, 0.14, 0.03], DECKING, -0.24)),
    ...[-0.72, 0.72].flatMap((dx) => [
      box(dx, 0.33, -0.2, [0.07, 0.68, 0.07], BEARER),
      box(dx, 0.42, 0.26, [0.07, 0.86, 0.07], BEARER),
      box(dx, 0.68, 0.02, [0.07, 0.04, 0.54], RAIL),
    ]),
  ];
}

/** Raised dots across the deck, 300 mm before the first step down, to warn people with low vision. */
export function buildWarningStrip(): Box[] {
  const [top, step] = [STAIRS[0], STAIRS[1]];
  const length = Math.hypot(step.x - top.x, step.z - top.z);
  const [ux, uz] = [(top.x - step.x) / length, (top.z - step.z) / length]; // back from the step
  const yaw = Math.atan2(ux, uz);
  const at = (back: number, side: number, up: number): Box["at"] => [step.x + ux * back + uz * side, step.y + up, step.z + uz * back - ux * side];
  const across = Math.floor((STAIR_HALF - 0.12) * 40); // dots 50 mm apart
  const boxes: Box[] = [{ at: at(0.6, 0, 0.003), size: [across * 0.05, 0.006, 0.6], colour: WARNING, yaw }];
  for (let row = 0; row < 12; row++) {
    for (let k = 0; k < across; k++) {
      boxes.push({ at: at(0.325 + row * 0.05, (k - (across - 1) / 2) * 0.05, 0.008), size: [0.026, 0.006, 0.026], colour: WARNING, yaw });
    }
  }
  return boxes;
}

// ─── Affected ground ─────────────────────────────────────────────────────────

/** Where the new planting stops inland: the footpath, then level with it where the path bends away. */
const BACK_LINE = [...CLIFFTOP.filter((p) => p.x < 10 && p.z < 40), { x: 24, z: 14 }, { x: 38, z: 8 }, { x: 54, z: 4.5 }, { x: 130, z: -29 }];
function behindSite(x: number, z: number) {
  const i = BACK_LINE.findIndex((p) => p.x > x);
  if (i < 1) return false;
  const [a, b] = [BACK_LINE[i - 1], BACK_LINE[i]];
  return z > mix(a.z, b.z, (x - a.x) / (b.x - a.x));
}

/** Middle of the ground that changes, and how far the new planting reaches from it. */
const CHANGED = { x: 2, z: -6 };
const PLANTED = 32;

/** Outline of the ground that changes: the stairs, their landing on the sand, the paved area at the top, and the new heath up to the footpath. */
export const SITE_EDGE: { x: number; z: number }[] = Array.from({ length: 97 }, (_, i) => {
  const angle = (i / 96) * Math.PI * 2;
  let reach = 4;
  while (reach < PLANTED) {
    const x = CHANGED.x + Math.cos(angle) * reach;
    const z = CHANGED.z + Math.sin(angle) * reach;
    if (coastAt(x, z).inland < 0 && nearestStair(x, z).distance > 3) break;
    if (behindSite(x, z) || onPath(x, z, 0.4, "existing")) break;
    reach += 0.25;
  }
  return { x: CHANGED.x + Math.cos(angle) * reach, z: CHANGED.z + Math.sin(angle) * reach };
});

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

/** Share of the proposed heath that grows here today. Distant slopes, and everything inland of the footpath, are untouched. */
export const heathToday = (x: number, z: number) =>
  behindSite(x, z) ? 1 : mix(0.05, 1, smoothstep(PLANTED - 8, PLANTED + 8, Math.hypot(x - CHANGED.x, z - CHANGED.z)));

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
    if (onPath(x, z, reach + 0.3) || groundLift(x, z)) return;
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
const WARNING = 0x2e2a2b; // dark, to stand out from the pale deck
const NOSING = 0x6e6156; // softer, but still well over the 30% contrast that guides ask for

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
    const count = level ? Math.round(run / 0.15) : FLIGHT.risers;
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
        // Closed at the back, with a dark strip along the front edge so each step stands out.
        const edge = (back: number, y: number): Box["at"] => [mix(a.x, b.x, s / count) - Math.sin(yaw) * back, y, mix(a.z, b.z, s / count) - Math.cos(yaw) * back];
        const front = mix(a.y, b.y, s / count);
        const riser = (a.y - b.y) / count;
        boxes.push({ at: edge(0.02, front - riser / 2 - 0.022), size: [STAIR_HALF * 2, riser - 0.044, 0.02], colour: DECKING, yaw });
        boxes.push({ at: edge(0.035, front + 0.001), size: [STAIR_HALF * 2 - 0.02, 0.008, 0.055], colour: NOSING, yaw });
      }
    }
  }
  // Square platform where the stairs turn towards the beach.
  const turn = STAIRS[CORNER];
  for (let s = -5; s <= 5; s++) {
    const yaw = Math.PI - (TURN * Math.PI) / 360; // halfway between the two headings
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
    const grip = offsetLine(side * (STAIR_HALF - 0.05));
    for (let i = 1; i < STAIRS.length; i++) {
      const drop = STAIRS[i].y === STAIRS[i - 1].y ? -0.15 : -0.2;
      boxes.push(
        beam(edge[i - 1], edge[i], 0.07, 0.24, BEARER, drop),
        // A board along the outside covers the ends of the steps and holds the uprights.
        beam(rail[i - 1], rail[i], 0.04, 0.3, RAIL, -0.1),
        beam(rail[i - 1], rail[i], 0.15, 0.045, RAIL, RAIL_HEIGHT),
        beam(rail[i - 1], rail[i], 0.045, 0.1, RAIL, RAIL_HEIGHT - 0.07),
        // A separate handrail, narrow enough to grip, that runs on past the last step.
        beam(grip[i - 1], grip[i], 0.045, 0.045, BEARER, HANDRAIL_HEIGHT),
      );
      // Posts run from the ground to the top rail.
      const [a, b] = [rail[i - 1], rail[i]];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const bays = Math.max(1, Math.round(length / 2.1));
      for (let s = i === 1 ? 0 : 1; s <= bays; s++) {
        const t = s / bays;
        const [x, y, z] = [mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t)];
        const foot = groundY(x, z) - 0.4;
        const head = y + RAIL_HEIGHT - 0.02;
        boxes.push({ at: [x, (foot + head) / 2, z], size: [POST_WIDE, head - foot, POST_WIDE], colour: POST, yaw });
        // The bracket that holds the handrail off the post.
        const [gx, gz] = [mix(grip[i - 1].x, grip[i].x, t), mix(grip[i - 1].z, grip[i].z, t)];
        boxes.push({ at: [(x + gx) / 2, y + HANDRAIL_HEIGHT - 0.035, (z + gz) / 2], size: [0.1, 0.02, 0.03], colour: BEARER, yaw });
      }
      // Uprights between the posts, with no crossbars for a child to climb.
      for (const t of uprights(length, bays)) {
        const y = mix(a.y, b.y, t);
        const [low, high] = [y - 0.2, y + RAIL_HEIGHT - 0.06];
        boxes.push({ at: [mix(a.x, b.x, t), (low + high) / 2, mix(a.z, b.z, t)], size: [0.02, high - low, UPRIGHT_WIDE], colour: RAIL, yaw });
      }
    }
  }
  return boxes;
}

const POST_WIDE = 0.1;
const UPRIGHT_WIDE = 0.04;

/** Where the uprights go along a length of railing, from 0 to 1, so that no gap is wider than 105 mm. */
export function uprights(length: number, bays: number) {
  const clear = length / bays - POST_WIDE;
  const count = Math.ceil((clear - 0.105) / (0.105 + UPRIGHT_WIDE));
  const gap = (clear - count * UPRIGHT_WIDE) / (count + 1);
  return Array.from({ length: bays * count }, (_, k) => {
    const [bay, n] = [Math.floor(k / count), k % count];
    return (bay * (length / bays) + POST_WIDE / 2 + gap * (n + 1) + UPRIGHT_WIDE * (n + 0.5)) / length;
  });
}

/** Figures quoted in the case study. */
export function stairFacts() {
  let plan = 0;
  let treads = 0;
  for (let i = 1; i < STAIRS.length; i++) {
    const [a, b] = [STAIRS[i - 1], STAIRS[i]];
    plan += Math.hypot(b.x - a.x, b.z - a.z);
    if (a.y !== b.y) treads += FLIGHT.risers;
  }
  return { plan, treads, drop: STAIRS[0].y - STAIRS[STAIRS.length - 1].y };
}
