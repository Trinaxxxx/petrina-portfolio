// Landscape overlays: measures the terrain in site.ts and paints it as maps that
// scene.ts drapes over everything in view. Built the first time one is opened.

import * as THREE from "three";
import {
  STAIRS,
  STAIR_HALF,
  coastAt,
  groundY,
  heathToday,
  mix,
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
} from "./views";

/** The mapped area in metres, and how finely it is measured. */
const AREA = { x: -90, z: -96, width: 180, depth: 171 };
const CELL = 0.3;
const COLUMNS = AREA.width / CELL;
const ROWS = AREA.depth / CELL;
const SURF_DEPTH = 2.4; // waves break in water shallower than this

export type Painted = "types" | "access";
export type Analysis = {
  /** Height and slope, for overlays coloured in the shader. */
  terrain: THREE.Texture;
  paint: Record<Painted, Record<View, THREE.Texture>>;
};

const vec3 = (hex: string) =>
  `vec3(${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(",")})`;

/**
 * overlayOn() tints a finished pixel. It runs after tone mapping, so colours
 * match the legend. uOver: 0 none, 1 painted map, 2 slope, 3 elevation.
 */
export const OVERLAY = /* glsl */ `
uniform sampler2D uTerrain,uPaint;uniform float uOver;
vec3 overlayOn(vec3 base,vec3 at){
  if(uOver<.5)return base;
  float l=dot(base,vec3(.3,.59,.11));
  vec2 u=(at.xz-vec2(${AREA.x.toFixed(1)},${AREA.z.toFixed(1)}))/vec2(${AREA.width.toFixed(1)},${AREA.depth.toFixed(1)});
  vec3 quiet=mix(base,vec3(l),.7);
  // The edge colours carry on a little way past the map.
  if(u.x<-.12||u.y<-.12||u.x>1.12||u.y>1.12)return quiet;
  vec4 tint=vec4(0.);
  if(uOver<1.5)tint=texture2D(uPaint,u);
  else{
    vec2 t=texture2D(uTerrain,u).rg;
    float land=smoothstep(-.05,.05,t.x);
    if(uOver<2.5){
      vec3 c=${vec3(SLOPE_COLOURS[0])};
      ${SLOPE_LIMITS.map((limit, i) => `c=mix(c,${vec3(SLOPE_COLOURS[i + 1])},step(${limit.toFixed(4)},t.y));`).join("\n      ")}
      tint=vec4(c,land);
    }else{
      float e=max(t.x,0.)/${ELEVATION_STEP.toFixed(1)};
      vec3 c=${vec3(ELEVATION_COLOURS[0])};
      ${ELEVATION_COLOURS.slice(1).map((colour, i) => `c=mix(c,${vec3(colour)},clamp(e-${i}.,0.,1.));`).join("\n      ")}
      // Distance to the nearest contour in metres on the ground.
      float grade=max(t.y,.03),px=length(at-cameraPosition)*.0011;
      float minor=abs(fract(t.x-.5)-.5)/grade,major=abs(fract(t.x*.2-.5)-.5)*5./grade;
      c*=1.-.45*smoothstep(px*1.6,px*.5,minor)-.35*smoothstep(px*3.2,px*1.6,major);
      tint=vec4(c,land);
    }
  }
  return mix(quiet,tint.rgb*mix(.7,1.1,smoothstep(.08,.75,l)),tint.a*.88);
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

/** Resolves to null if `cancelled` turns true part way through. */
export async function analyse(cancelled: () => boolean): Promise<Analysis | null> {
  const height = new Float32Array(COLUMNS * ROWS);
  const at = (c: number, r: number) =>
    height[Math.max(0, Math.min(ROWS - 1, r)) * COLUMNS + Math.max(0, Math.min(COLUMNS - 1, c))];
  const xOf = (c: number) => AREA.x + (c + 0.5) * CELL;
  const zOf = (r: number) => AREA.z + (r + 0.5) * CELL;

  // Work in short bursts, so the scene keeps moving.
  const breathe = pacer();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLUMNS; c++) height[r * COLUMNS + c] = groundY(xOf(c), zOf(r));
    await breathe();
    if (cancelled()) return null;
  }

  const packed = new Uint16Array(COLUMNS * ROWS * 2);
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const types = Object.fromEntries(
    Object.entries(TYPE_COLOURS).map(([name, hex]) => [name, rgb(hex)]),
  ) as Record<keyof typeof TYPE_COLOURS, number[]>;
  const access = {
    easy: rgb(ACCESS_COLOURS.easy),
    steep: rgb(ACCESS_COLOURS.steep),
    scramble: rgb(ACCESS_COLOURS.scramble),
  };
  const maps = {
    typesExisting: new ImageData(COLUMNS, ROWS),
    typesProposed: new ImageData(COLUMNS, ROWS),
    access: new ImageData(COLUMNS, ROWS),
  };

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLUMNS; c++) {
      const i = r * COLUMNS + c;
      const [x, z, y] = [xOf(c), zOf(r), height[i]];
      // Measured across 1.8 m, so it describes the ground and not single bumps.
      const slope =
        Math.hypot(at(c + 3, r) - at(c - 3, r), at(c, r + 3) - at(c, r - 3)) / (6 * CELL);
      packed[i * 2] = THREE.DataUtils.toHalfFloat(y);
      packed[i * 2 + 1] = THREE.DataUtils.toHalfFloat(slope);

      let today: number[];
      let after: number[];
      if (y < 0) {
        today = after = y > -SURF_DEPTH ? types.surf : types.water;
      } else if (coastAt(x, z).inland < 0.4) {
        today = after = types.sand;
      } else if (slope > 1.25) {
        today = after = types.cliff;
      } else if (rockAt(x, z) > 0.5) {
        today = after = types.rock;
      } else {
        after = types.heath;
        today = heathToday(x, z) > 0.5 ? types.heath : types.grass;
      }
      maps.typesExisting.data.set([...today, 255], i * 4);
      maps.typesProposed.data.set([...after, 255], i * 4);
      if (y >= 0) {
        const ease = slope < ACCESS_LIMITS[0] ? access.easy : slope < ACCESS_LIMITS[1] ? access.steep : access.scramble;
        maps.access.data.set([...ease, 255], i * 4);
      }
    }
    await breathe();
    if (cancelled()) return null;
  }

  const terrain = new THREE.DataTexture(packed, COLUMNS, ROWS, THREE.RGFormat, THREE.HalfFloatType);
  terrain.minFilter = terrain.magFilter = THREE.LinearFilter;
  terrain.needsUpdate = true;

  /** Enlarges a map, then draws the stairs over it at full sharpness. */
  const SCALE = 3;
  const toPixels = (p: { x: number; z: number }) =>
    [((p.x - AREA.x) / CELL) * SCALE, ((p.z - AREA.z) / CELL) * SCALE] as const;
  const metres = SCALE / CELL;
  const paintMap = (map: ImageData, overprint?: (g: CanvasRenderingContext2D) => void) => {
    const small = document.createElement("canvas");
    [small.width, small.height] = [COLUMNS, ROWS];
    small.getContext("2d")!.putImageData(map, 0, 0);
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [COLUMNS * SCALE, ROWS * SCALE];
    const g = canvas.getContext("2d")!;
    g.drawImage(small, 0, 0, canvas.width, canvas.height);
    overprint?.(g);
    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false;
    texture.anisotropy = 4;
    return texture;
  };
  const drawStairs = (g: CanvasRenderingContext2D, colour: string, width: number) => {
    g.strokeStyle = colour;
    g.lineWidth = width * metres;
    g.lineJoin = "round";
    g.beginPath();
    for (const p of STAIRS) g.lineTo(...toPixels(p));
    g.stroke();
  };
  const drawRoute = (g: CanvasRenderingContext2D) => {
    drawStairs(g, "#ffffff", 3);
    drawStairs(g, ACCESS_COLOURS.route, 2.1);
    // Landings, halfway along each level part below the clifftop.
    for (const [a, b] of [[STAIRS[2], STAIRS[3]], [STAIRS[4], STAIRS[5]]]) {
      g.beginPath();
      g.arc(...toPixels({ x: mix(a.x, b.x, 0.5), z: mix(a.z, b.z, 0.5) }), 1.25 * metres, 0, Math.PI * 2);
      g.fillStyle = ACCESS_COLOURS.landing;
      g.fill();
      g.strokeStyle = ACCESS_COLOURS.route;
      g.lineWidth = 0.45 * metres;
      g.stroke();
    }
  };

  return {
    terrain,
    paint: {
      types: {
        existing: paintMap(maps.typesExisting),
        proposed: paintMap(maps.typesProposed, (g) => drawStairs(g, TYPE_COLOURS.stairs, STAIR_HALF * 2 + 0.5)),
      },
      access: {
        existing: paintMap(maps.access),
        proposed: paintMap(maps.access, drawRoute),
      },
    },
  };
}
