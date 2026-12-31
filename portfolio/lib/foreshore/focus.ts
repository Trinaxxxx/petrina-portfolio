// The Aerial view's site plan: an outline around the ground the proposal
// changes, quieter colours beyond it, and the paving in each version.

import * as THREE from "three";
import { JUNCTION, PATHS, SITE_EDGE, clamp, crossfallAt, groundY, pathAt, PATH_HALF, type View } from "./site";

/** The mapped area in metres, and how finely it is measured. */
const AREA = { x: -90, z: -96, width: 210, depth: 171 };
const CELL = 0.5;
const FAR = 20; // metres: further than this from a line all counts the same

type Flat = { x: number; z: number };

function distanceTo(line: Flat[], x: number, z: number) {
  let best = FAR * FAR;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    // Skip straights whose bounding box is already further away than the best so far.
    const besideX = Math.max(Math.min(a.x, b.x) - x, x - Math.max(a.x, b.x), 0);
    const besideZ = Math.max(Math.min(a.z, b.z) - z, z - Math.max(a.z, b.z), 0);
    if (besideX * besideX + besideZ * besideZ >= best) continue;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2);
  }
  return Math.sqrt(best);
}

function within(outline: Flat[], x: number, z: number) {
  let inside = false;
  for (let i = 1; i < outline.length; i++) {
    const a = outline[i - 1];
    const b = outline[i];
    if (a.z > z !== b.z > z && x < a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x)) inside = !inside;
  }
  return inside;
}

/** Red: metres outside the affected ground, negative within. Green and blue: metres from the edge of the paving, proposed and existing. */
export function siteTexture() {
  const columns = AREA.width / CELL;
  const rows = AREA.depth / CELL;
  const data = new Uint16Array(columns * rows * 4);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const x = AREA.x + (c + 0.5) * CELL;
      const z = AREA.z + (r + 0.5) * CELL;
      const edge = distanceTo(SITE_EDGE, x, z) * (within(SITE_EDGE, x, z) ? -1 : 1);
      const paving = (["proposed", "existing"] as const).map((view) => pathAt(x, z, view)?.edge ?? FAR);
      data.set([edge, ...paving, 1].map(THREE.DataUtils.toHalfFloat), (r * columns + c) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, columns, rows, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Paving as a slab along each length of path, with joints that follow aAlong. "existing" is the clifftop
 * footpath. "proposed" is only what is added to it: the round paved area and the link to the stairs.
 */
export function pavingGeometry(view: View) {
  const position: number[] = [];
  const along: number[] = [];
  const index: number[] = [];
  const DEEP = 0.3; // the edges run down into the ground
  for (const line of PATHS[view]) {
    if (view === "proposed" && PATHS.existing.includes(line)) continue;
    let walked = 0;
    const start = position.length / 3;
    line.forEach((p, i) => {
      const before = line[Math.max(0, i - 1)];
      const after = line[Math.min(line.length - 1, i + 1)];
      const length = Math.hypot(after.x - before.x, after.z - before.z);
      const [nx, nz] = [-(after.z - before.z) / length, (after.x - before.x) / length]; // points inland on the main path
      if (i) walked += Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z);
      const tilt = view === "existing" ? crossfallAt(p.x) * PATH_HALF : 0;
      for (const [side, drop] of [[-1, DEEP], [-1, 0], [1, 0], [1, DEEP]]) {
        position.push(p.x + nx * side * PATH_HALF, p.y + tilt * side - drop, p.z + nz * side * PATH_HALF);
        along.push(walked);
      }
      if (!i) return;
      const b = start + i * 4;
      for (let k = 0; k < 3; k++) index.push(b - 4 + k, b - 3 + k, b + k, b + k, b - 3 + k, b + 1 + k);
    });
  }
  const centre = position.length / 3;
  const AROUND = view === "proposed" ? 48 : 0;
  if (AROUND) {
    position.push(JUNCTION.x, JUNCTION.y + 0.004, JUNCTION.z);
    along.push(-1);
  }
  for (let i = 0; i < AROUND; i++) {
    const angle = (i / AROUND) * Math.PI * 2;
    const [x, z] = [JUNCTION.x + Math.cos(angle) * JUNCTION.radius, JUNCTION.z + Math.sin(angle) * JUNCTION.radius];
    position.push(x, JUNCTION.y + 0.004, z, x, JUNCTION.y - DEEP, z);
    along.push(-1, -1);
    const [a, b] = [centre + 1 + i * 2, centre + 1 + ((i + 1) % AROUND) * 2];
    index.push(centre, b, a, a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 1));
  geometry.setIndex(index);
  const flat = geometry.toNonIndexed(); // hard edges
  geometry.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** The outline itself: a ribbon laid over the ground and drawn on top of the planting. */
export function outlineMesh(width = 0.3) {
  const vertices: number[] = [];
  const index: number[] = [];
  const last = SITE_EDGE.length - 1;
  // Four points along each straight, so the ribbon follows the ground.
  const points = SITE_EDGE.slice(0, last).flatMap((a, i) =>
    [0, 0.25, 0.5, 0.75].map((t) => ({ x: a.x + (SITE_EDGE[i + 1].x - a.x) * t, z: a.z + (SITE_EDGE[i + 1].z - a.z) * t })),
  );
  points.forEach((p, i) => {
    const before = points[(i + points.length - 3) % points.length];
    const after = points[(i + 3) % points.length];
    const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
    const across = { x: ((after.z - before.z) / length) * width * 0.5, z: (-(after.x - before.x) / length) * width * 0.5 };
    const y = Math.max(0, groundY(p.x, p.z)) + 0.4;
    vertices.push(p.x - across.x, y, p.z - across.z, p.x + across.x, y, p.z + across.z);
    const [a, b] = [i * 2, ((i + 1) % points.length) * 2];
    index.push(a, a + 1, b, b, a + 1, b + 1);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color: 0xf7efed, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
  }));
  mesh.renderOrder = 10;
  return mesh;
}

/** focusOn() finishes a pixel. uOver says which overlay is showing: see OVERLAY_CODES. uFocus runs from 0, off, to 1 in the Aerial view. */
export const FOCUS = /* glsl */ `
uniform sampler2D uSite;uniform float uFocus,uOver;
vec3 siteAt(vec2 p){return texture2D(uSite,(p-vec2(${AREA.x.toFixed(1)},${AREA.z.toFixed(1)}))/vec2(${AREA.width.toFixed(1)},${AREA.depth.toFixed(1)})).rgb;}
float outsideSite(vec2 p){return smoothstep(0.,1.2,siteAt(p).r);}
vec3 focusOn(vec3 c,vec3 at){
  // Map overlays keep their full colours, to match the legend.
  if(uFocus<.01||uOver>.5)return c;
  float outside=outsideSite(at.xz)*uFocus;
  return mix(c,mix(vec3(dot(c,vec3(.3,.59,.11))),c,.62)*.82,outside);
}`;
