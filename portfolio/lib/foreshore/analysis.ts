// Landscape overlays: measures the design in site.ts and paints it as maps that
// scene.ts drapes over the site. Built the first time one is opened.

import * as THREE from "three";
import {
  STAIRS,
  STAIR_HALF,
  JUNCTION,
  LANDINGS,
  PATHS,
  PATH_HALF,
  builtOver,
  coastAt,
  groundLift,
  groundY,
  heathToday,
  mix,
  nearestStair,
  pathAt,
  rockAt,
  type View,
} from "./site";
import {
  ACCESS_COLOURS,
  ACCESS_LIMITS,
  ELEVATION_COLOURS,
  ELEVATION_STEP,
  SLOPE_COLOURS,
  SLOPE_LIMITS,
  TYPE_COLOURS,
  type OverlayId,
} from "./views";

/** The mapped area in metres, and how finely it is measured. */
const AREA = { x: -90, z: -96, width: 180, depth: 171 };
const CELL = 0.3;
const COLUMNS = AREA.width / CELL;
const ROWS = AREA.depth / CELL;
const SCALE = 3; // map pixels per cell

export type Overlay = Exclude<OverlayId, "none">;
export type Pair = Record<View, THREE.Texture>;
export type Analysis = {
  /** Height and slope of whatever you would stand on: ground, footpath or stairs. */
  terrain: Pair;
  /** Draws one overlay's map. The caller frees it. */
  paint: (overlay: Overlay) => Pair;
};

/** Values of uOver in the shader. From BARE up, planting is hidden and the ground is plain. */
export const OVERLAY_CODES: Record<OverlayId, number> = { none: 0, types: 1, access: 2, slope: 3, elevation: 4 };
export const BARE = 1.5;

const vec3 = (hex: string) =>
  `vec3(${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(",")})`;

/**
 * overlayOn() tints a finished pixel, and needs FOCUS before it. It runs after
 * tone mapping, so colours match the legend. Beyond the affected area the tint fades.
 */
export const OVERLAY = /* glsl */ `
uniform sampler2D uTerrain,uPaint;
vec3 overlayOn(vec3 base,vec3 at){
  if(uOver<.5)return base;
  float l=dot(base,vec3(.3,.59,.11));
  vec2 u=(at.xz-vec2(${AREA.x.toFixed(1)},${AREA.z.toFixed(1)}))/vec2(${AREA.width.toFixed(1)},${AREA.depth.toFixed(1)});
  vec3 quiet=mix(base,vec3(l),.75);
  vec4 drawn=texture2D(uPaint,u),tint=drawn;
  // The edge colours carry on a little way past the map. Returning early here instead
  // would leave a stray line, because the graphics card reads textures in blocks.
  vec2 past=abs(u-.5);
  float mapped=step(max(past.x,past.y),.62);
  if(uOver>2.5){
    vec2 t=texture2D(uTerrain,u).rg;
    vec3 c;
    if(uOver<3.5){
      c=${vec3(SLOPE_COLOURS[0])};
      ${SLOPE_LIMITS.map((limit, i) => `c=mix(c,${vec3(SLOPE_COLOURS[i + 1])},step(${limit.toFixed(4)},t.y));`).join("\n      ")}
    }else{
      float e=max(t.x,0.)/${ELEVATION_STEP.toFixed(1)};
      c=${vec3(ELEVATION_COLOURS[0])};
      ${ELEVATION_COLOURS.slice(1).map((colour, i) => `c=mix(c,${vec3(colour)},clamp(e-${i}.,0.,1.));`).join("\n      ")}
      // Distance to the nearest contour in metres on the ground.
      float grade=max(t.y,.03),px=length(at-cameraPosition)*.0011;
      float minor=abs(fract(t.x-.5)-.5)/grade,major=abs(fract(t.x*.2-.5)-.5)*5./grade;
      c*=1.-.35*smoothstep(px*1.7,px*.5,minor)-.45*smoothstep(px*3.4,px*1.7,major);
    }
    tint=vec4(mix(c,drawn.rgb,drawn.a),smoothstep(-.05,.05,t.x));
  }
  // Plain ground is lit evenly, so a gentler curve is enough to show its relief.
  float shade=uOver>${BARE.toFixed(1)}?mix(.6,1.04,smoothstep(.12,.62,l)):mix(.62,1.05,smoothstep(.05,.5,l));
  return mix(quiet,tint.rgb*shade,tint.a*mapped*mix(.92,.5,outsideSite(at.xz)));
}`;

/**
 * Returns a function that gives the page a turn after each burst of work. A burst
 * lasts as long as the last turn took, so a slow device still finishes promptly.
 */
function pacer() {
  let began = performance.now();
  let burst = 24;
  return async () => {
    const paused = performance.now();
    if (paused - began < burst) return;
    await new Promise<void>((resolve) => setTimeout(resolve));
    began = performance.now();
    burst = Math.max(24, began - paused);
  };
}

/** Averages a grid over a square, `reach` cells each way. */
function blur(values: Float32Array, reach: number) {
  const pass = (from: Float32Array, step: number, length: number, lines: number, lineStep: number) => {
    const to = new Float32Array(from.length);
    for (let line = 0; line < lines; line++) {
      const at = (i: number) => from[line * lineStep + Math.max(0, Math.min(length - 1, i)) * step];
      let sum = 0;
      for (let i = -reach; i <= reach; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        to[line * lineStep + i * step] = sum / (reach * 2 + 1);
        sum += at(i + reach + 1) - at(i - reach);
      }
    }
    return to;
  };
  return pass(pass(values, 1, COLUMNS, ROWS, COLUMNS), COLUMNS, ROWS, COLUMNS, 1);
}

/** Steepness of the stairs at a point on them. Landings are level. */
export function stairSlope(x: number, z: number) {
  let best = Infinity;
  let slope = 0;
  for (let i = 1; i < STAIRS.length; i++) {
    const [a, b] = [STAIRS[i - 1], STAIRS[i]];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best) [best, slope] = [d, Math.abs(b.y - a.y) / Math.hypot(dx, dz)];
  }
  return slope;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Resolves to null if `cancelled` turns true part way through. */
export async function analyse(cancelled: () => boolean): Promise<Analysis | null> {
  const heights: Record<View, Float32Array> = { existing: new Float32Array(COLUMNS * ROWS), proposed: new Float32Array(COLUMNS * ROWS) };
  const xOf = (c: number) => AREA.x + (c + 0.5) * CELL;
  const zOf = (r: number) => AREA.z + (r + 0.5) * CELL;

  // Work in short bursts, so the scene keeps moving.
  const breathe = pacer();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLUMNS; c++) {
      const [i, x, z] = [r * COLUMNS + c, xOf(c), zOf(r)];
      heights.proposed[i] = groundY(x, z);
      heights.existing[i] = heights.proposed[i] + groundLift(x, z);
    }
    await breathe();
    if (cancelled()) return null;
  }

  // Evened out over about 3 m, so it describes the slope and not single bumps.
  const even: Record<View, Float32Array> = { existing: blur(blur(heights.existing, 5), 5), proposed: blur(blur(heights.proposed, 5), 5) };
  const at = (c: number, r: number, view: View) =>
    even[view][Math.max(0, Math.min(ROWS - 1, r)) * COLUMNS + Math.max(0, Math.min(COLUMNS - 1, c))];
  const steepness = (c: number, r: number, view: View) =>
    Math.hypot(at(c + 2, r, view) - at(c - 2, r, view), at(c, r + 2, view) - at(c, r - 2, view)) / (4 * CELL);

  const packed = { existing: new Uint16Array(COLUMNS * ROWS * 2), proposed: new Uint16Array(COLUMNS * ROWS * 2) };
  const types = Object.fromEntries(
    Object.entries(TYPE_COLOURS).map(([name, hex]) => [name, rgb(hex)]),
  ) as Record<keyof typeof TYPE_COLOURS, number[]>;
  const ease = [ACCESS_COLOURS.easy, ACCESS_COLOURS.steep, ACCESS_COLOURS.scramble].map(rgb);
  const maps = {
    typesExisting: new ImageData(COLUMNS, ROWS),
    typesProposed: new ImageData(COLUMNS, ROWS),
    accessExisting: new ImageData(COLUMNS, ROWS),
    accessProposed: new ImageData(COLUMNS, ROWS),
  };
  const half = THREE.DataUtils.toHalfFloat;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLUMNS; c++) {
      const i = r * COLUMNS + c;
      const [x, z, y] = [xOf(c), zOf(r), heights.proposed[i]];
      const slopes = { existing: steepness(c, r, "existing"), proposed: steepness(c, r, "proposed") };
      const underfoot = (view: View) => {
        const path = pathAt(x, z, view);
        return path && path.edge < 0.1 ? [half(path.y), half(path.slope)] : [half(mix(heights[view][i], even[view][i], 0.7)), half(slopes[view])];
      };
      packed.existing.set(underfoot("existing"), i * 2);
      packed.proposed.set(builtOver(x, z) ? [half(nearestStair(x, z).y), half(stairSlope(x, z))] : underfoot("proposed"), i * 2);

      let today: number[];
      let after: number[];
      if (y < 0) today = after = types.sea;
      else if (coastAt(x, z).inland < 0.4) today = after = types.sand;
      else if (slopes.proposed > 1.1) today = after = types.cliff;
      else if (heathToday(x, z) > 0.5) today = after = types.heath; // grows over the rock here
      else if (rockAt(x, z) > 0.5) today = after = types.rock;
      else [today, after] = [types.grass, types.planting];
      maps.typesExisting.data.set([...today, 255], i * 4);
      maps.typesProposed.data.set([...after, 255], i * 4);
      if (y < 0) continue;
      for (const [map, slope] of [[maps.accessExisting, slopes.existing], [maps.accessProposed, slopes.proposed]] as const) {
        map.data.set([...ease[ACCESS_LIMITS.filter((limit) => slope >= limit).length], 255], i * 4);
      }
    }
    await breathe();
    if (cancelled()) return null;
  }

  const terrain = (data: Uint16Array<ArrayBuffer>) => {
    const texture = new THREE.DataTexture(data, COLUMNS, ROWS, THREE.RGFormat, THREE.HalfFloatType);
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  };

  // ── Drawing ───────────────────────────────────────────────────────────────
  type Pen = CanvasRenderingContext2D;
  const metres = SCALE / CELL;
  const pixels = (p: { x: number; z: number }) => [(p.x - AREA.x) * metres, (p.z - AREA.z) * metres] as const;
  const line = (g: Pen, points: { x: number; z: number }[], colour: string, width: number) => {
    g.strokeStyle = colour;
    g.lineWidth = width * metres;
    g.lineJoin = "round";
    g.beginPath();
    for (const p of points) g.lineTo(...pixels(p));
    g.stroke();
  };
  const drawPath = (g: Pen, view: View, colour: string, extra = 0) => {
    PATHS[view].forEach((part) => line(g, part, colour, (PATH_HALF + extra) * 2));
    if (view === "existing") return;
    g.beginPath();
    g.arc(...pixels(JUNCTION), (JUNCTION.radius + extra) * metres, 0, Math.PI * 2);
    g.fillStyle = colour;
    g.fill();
  };
  const drawStairs = (g: Pen, colour: string, width = STAIR_HALF * 2) => line(g, STAIRS, colour, width);
  /** Outlines the footpath, and the stairs if they are built, leaving the colours inside them clear. */
  const drawEdges = (g: Pen, view: View) => {
    const [edge, inner] = [0.35, "#000"];
    drawPath(g, view, EDGE, edge);
    if (view === "proposed") drawStairs(g, EDGE, STAIR_HALF * 2 + edge * 2);
    g.globalCompositeOperation = "destination-out";
    drawPath(g, view, inner);
    if (view === "proposed") drawStairs(g, inner);
    g.globalCompositeOperation = "source-over";
  };
  /** Arrows pointing downhill, clear of anything built. */
  const drawArrows = (g: Pen, view: View) => {
    g.strokeStyle = "rgba(24,20,30,0.72)";
    g.lineWidth = 0.22 * metres;
    g.lineCap = "round";
    for (let z = -26; z < 26; z += 5) {
      for (let x = -38; x < 48; x += 5) {
        const [c, r] = [Math.round((x - AREA.x) / CELL), Math.round((z - AREA.z) / CELL)];
        const [dx, dz] = [at(c - 4, r, view) - at(c + 4, r, view), at(c, r - 4, view) - at(c, r + 4, view)];
        const fall = Math.hypot(dx, dz);
        if (coastAt(x, z).inland < 2 || (pathAt(x, z, view)?.edge ?? 9) < 1.6 || fall / (8 * CELL) < SLOPE_LIMITS[0]) continue;
        if (view === "proposed" && builtOver(x, z, 1.8)) continue;
        const [ux, uz] = [dx / fall, dz / fall];
        const tip = { x: x + ux * 1.1, z: z + uz * 1.1 };
        g.beginPath();
        g.moveTo(...pixels({ x: x - ux * 1.1, z: z - uz * 1.1 }));
        g.lineTo(...pixels(tip));
        for (const side of [-1, 1]) {
          g.moveTo(...pixels(tip));
          g.lineTo(...pixels({ x: tip.x - ux * 0.75 + side * uz * 0.55, z: tip.z - uz * 0.75 - side * ux * 0.55 }));
        }
        g.stroke();
      }
    }
  };
  const drawRoute = (g: Pen, view: View) => {
    drawPath(g, view, EDGE, 0.45);
    if (view === "proposed") drawStairs(g, EDGE, STAIR_HALF * 2 + 0.9);
    drawPath(g, view, ACCESS_COLOURS.path);
    if (view === "existing") return;
    drawStairs(g, ACCESS_COLOURS.route);
    for (const landing of LANDINGS) {
      g.beginPath();
      g.arc(...pixels(landing), 0.62 * metres, 0, Math.PI * 2);
      g.fillStyle = ACCESS_COLOURS.landing;
      g.fill();
    }
  };

  /** Enlarges a measured map, if there is one, then draws over it at full sharpness. */
  const paintMap = (map: ImageData | null, overprint: (g: Pen) => void) => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [COLUMNS * SCALE, ROWS * SCALE];
    const g = canvas.getContext("2d")!;
    if (map) {
      const small = document.createElement("canvas");
      [small.width, small.height] = [COLUMNS, ROWS];
      small.getContext("2d")!.putImageData(map, 0, 0);
      g.drawImage(small, 0, 0, canvas.width, canvas.height);
    }
    overprint(g);
    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false;
    texture.anisotropy = 4;
    return texture;
  };
  const both = (make: (view: View) => THREE.Texture): Pair => ({ existing: make("existing"), proposed: make("proposed") });
  const painters: Record<Overlay, (view: View) => THREE.Texture> = {
    types: (view) =>
      paintMap(view === "existing" ? maps.typesExisting : maps.typesProposed, (g) => {
        drawPath(g, view, TYPE_COLOURS.path);
        if (view === "proposed") drawStairs(g, TYPE_COLOURS.stairs, STAIR_HALF * 2 + 0.5);
      }),
    access: (view) => paintMap(view === "existing" ? maps.accessExisting : maps.accessProposed, (g) => drawRoute(g, view)),
    slope: (view) => paintMap(null, (g) => { drawArrows(g, view); drawEdges(g, view); }),
    elevation: (view) => paintMap(null, (g) => drawEdges(g, view)),
  };

  return {
    terrain: { existing: terrain(packed.existing), proposed: terrain(packed.proposed) },
    paint: (overlay) => both(painters[overlay]),
  };
}

const EDGE = "#f7efed";
