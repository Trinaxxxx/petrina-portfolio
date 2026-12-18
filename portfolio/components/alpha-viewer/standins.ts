// Stand-in rack models, built in code until the real GLB exports arrive.
//
// Alpha Planes stand-in: quads cut from the real baked atlas
// (/projects/alphamass-baked.png), alpha-tested (glTF alphaMode MASK), all in
// one geometry with one material, so the whole unit is a single draw call.
//
// Detailed stand-in: the same rack silhouette modelled as separate elements
// (bevelled uprights, trays, bin fronts, bolts, casters), one mesh per element
// the way a CAD export arrives, at three LODs like the Revit model. Its
// triangle counts are whatever this geometry really has; the HUD measures
// them, nothing here is tuned to a target.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Lod, PartName } from "./types";
import {
  type UnitModel,
  type UnitLabel,
  padBounds,
  setExplodeDir,
  triangleCount,
  withExplode,
} from "./unit-model";

// ── Dimensions (metres), matched to the atlas proportions ─────────────────────
const W = 1.0; // width, x
const D = 1.0; // depth, z
const H = 1.75; // height, y
// Shelf heights and bin-front strips, measured from the ladder texture.
const SHELVES = [0.271, 0.691, 1.108, 1.527];
const STRIP_OFFSETS = [0.095, 0.17];
const STRIP_COLORS = [0xa31f0c, 0xaf6417, 0xb4ab4b, 0x5ab342]; // red, orange, yellow, green (bottom → top)
const EXPLODE_DISTANCE = 0.6;

// ── Atlas regions, in pixels of the 1024² atlas (top-left origin) ─────────────
type Rect = { x0: number; x1: number; y0: number; y1: number };
const ATLAS = 1024;
const INSET = 2; // keep bilinear sampling off neighbouring islands
const R = {
  ladder: { x0: 2, x1: 348, y0: 417, y1: 1021 }, // uprights, shelves, coloured bin fronts
  panelLegs: { x0: 352, x1: 697, y0: 417, y1: 1018 }, // solid side panel on legs
  square: { x0: 705, x1: 1020, y0: 386, y1: 698 }, // top tray
  tall: { x0: 5, x1: 135, y0: 12, y1: 361 }, // middle divider
  bin: { x0: 544, x1: 668, y0: 9, y1: 185 }, // shelf tray
} satisfies Record<string, Rect>;

function remapUv(geometry: THREE.BufferGeometry, r: Rect): void {
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  const u0 = (r.x0 + INSET) / ATLAS;
  const u1 = (r.x1 - INSET) / ATLAS;
  // TextureLoader flips Y, so v = 0 is the bottom row of the image.
  const vTop = 1 - (r.y0 + INSET) / ATLAS;
  const vBottom = 1 - (r.y1 - INSET) / ATLAS;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), vBottom + uv.getY(i) * (vTop - vBottom));
  }
  uv.needsUpdate = true;
}

function card(
  w: number,
  h: number,
  rect: Rect,
  dir: THREE.Vector3,
  place: (m: THREE.Matrix4) => THREE.Matrix4,
): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  remapUv(g, rect);
  g.applyMatrix4(place(new THREE.Matrix4()));
  setExplodeDir(g, dir);
  return g;
}

const at = (x: number, y: number, z: number, rotY = 0, rotX = 0) => (m: THREE.Matrix4) =>
  m
    .makeTranslation(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationY(rotY))
    .multiply(new THREE.Matrix4().makeRotationX(rotX));

const ZERO = new THREE.Vector3();
const DIRS = {
  top: new THREE.Vector3(0, 1, 0),
  front: new THREE.Vector3(0, 0, 1),
  back: new THREE.Vector3(0, 0, -1),
  right: new THREE.Vector3(1, 0, 0),
  left: new THREE.Vector3(-1, 0, 0),
};

/** Alpha Planes stand-in. One model: the Alpha Planes asset has no LODs. */
export function buildAlphaStandIn(atlas: THREE.Texture): UnitModel {
  const parts: THREE.BufferGeometry[] = [
    // Front: the open shelf face with its coloured bin fronts.
    card(W, H, R.ladder, DIRS.front, at(0, H / 2, D / 2)),
    // Side: solid panels on legs, both faces of the pod.
    card(D, H, R.panelLegs, DIRS.right, at(W / 2, H / 2, 0, Math.PI / 2)),
    card(D, H, R.panelLegs, DIRS.left, at(-W / 2, H / 2, 0, -Math.PI / 2)),
    // Middle: the divider that gives the open face its depth.
    card(W, H, R.tall, ZERO, at(0, H / 2, 0)),
    // Top: the tray, seen from above.
    card(W, D, R.square, DIRS.top, at(0, H, 0, 0, -Math.PI / 2)),
    // Back face, so the unit reads from behind.
    card(W, H, R.ladder, DIRS.back, at(0, H / 2, -D / 2, Math.PI)),
  ];
  // A tray card at each shelf, so oblique views read as shelving.
  for (const y of SHELVES) parts.push(card(W * 0.96, D * 0.96, R.bin, ZERO, at(0, y, 0, 0, -Math.PI / 2)));

  const geometry = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  padBounds(geometry, EXPLODE_DISTANCE);

  const explodeUniform = { value: 0 };
  const material = withExplode(
    new THREE.MeshStandardMaterial({
      map: atlas,
      alphaTest: 0.5, // glTF alphaMode MASK: no sorting, no blending
      side: THREE.DoubleSide,
      roughness: 0.55,
      metalness: 0.25,
    }),
    explodeUniform,
  );

  return {
    pieces: [{ geometry, material }],
    labels: standInLabels(),
    size: new THREE.Vector3(W, H, D),
    trianglesPerUnit: triangleCount(geometry),
    explodable: true,
    explodeDistance: EXPLODE_DISTANCE,
    explodeUniform,
  };
}

function standInLabels(): UnitLabel[] {
  const l = (name: PartName, anchor: THREE.Vector3, dir: THREE.Vector3) => ({ name, anchor, dir });
  return [
    l("Top", new THREE.Vector3(0, H, 0), DIRS.top),
    l("Side", new THREE.Vector3(W / 2, H * 0.62, 0), DIRS.right),
    l("Middle", new THREE.Vector3(0, H * 0.5, 0), ZERO),
    l("Front", new THREE.Vector3(0, H * 0.38, D / 2), DIRS.front),
  ];
}

// ── Detailed stand-in ─────────────────────────────────────────────────────────

/** Box with rounded, bevelled edges, centred on the origin. */
function roundedBox(w: number, h: number, d: number, r: number, segs = 3): THREE.BufferGeometry {
  if (segs <= 0) return new THREE.BoxGeometry(w, h, d);
  const rr = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const shape = new THREE.Shape();
  const x = -w / 2 + rr;
  const y = -h / 2 + rr;
  const iw = w - 2 * rr;
  const ih = h - 2 * rr;
  shape.moveTo(x, y - rr);
  shape.lineTo(x + iw, y - rr);
  shape.absarc(x + iw, y, rr, -Math.PI / 2, 0, false);
  shape.lineTo(x + iw + rr, y + ih);
  shape.absarc(x + iw, y + ih, rr, 0, Math.PI / 2, false);
  shape.lineTo(x, y + ih + rr);
  shape.absarc(x, y + ih, rr, Math.PI / 2, Math.PI, false);
  shape.lineTo(x - rr, y);
  shape.absarc(x, y, rr, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(d - 2 * rr, 1e-4),
    bevelEnabled: true,
    bevelThickness: rr,
    bevelSize: rr * 0.999,
    bevelSegments: segs,
    curveSegments: segs,
  });
  g.translate(0, 0, -(d - 2 * rr) / 2);
  return g;
}

/** Roll-formed C-channel upright, open side facing `open` (radians about y). */
function cChannel(size: number, t: number, len: number, open: number, slotted: boolean, bevel: boolean): THREE.BufferGeometry {
  const s = size / 2;
  const lip = size * 0.28;
  const shape = new THREE.Shape();
  shape.moveTo(-s, -s);
  shape.lineTo(s, -s);
  shape.lineTo(s, -s + lip);
  shape.lineTo(s - t, -s + lip);
  shape.lineTo(s - t, -s + t);
  shape.lineTo(-s + t, -s + t);
  shape.lineTo(-s + t, s - t);
  shape.lineTo(s - t, s - t);
  shape.lineTo(s - t, s - lip);
  shape.lineTo(s, s - lip);
  shape.lineTo(s, s);
  shape.lineTo(-s, s);
  shape.closePath();
  // Perforation slots down the web, the way racking uprights are punched.
  const slots = slotted ? 34 : 0;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: len,
    bevelEnabled: bevel,
    bevelThickness: t * 0.3,
    bevelSize: t * 0.3,
    bevelSegments: 2,
  });
  g.rotateX(-Math.PI / 2); // extrude along +y
  g.rotateY(open);
  const holes: THREE.BufferGeometry[] = [g];
  for (let i = 0; i < slots; i++) {
    const slot = new THREE.BoxGeometry(size * 0.18, (len / slots) * 0.42, t * 1.6);
    slot.translate(-s + t / 2, (i + 0.5) * (len / slots), 0);
    slot.rotateY(open);
    holes.push(slot);
  }
  const merged = mergeGeometries(holes.map(toNonIndexed))!;
  holes.forEach((h) => h.dispose());
  return merged;
}

function bolt(): THREE.BufferGeometry {
  const head = new THREE.CylinderGeometry(0.007, 0.007, 0.005, 6);
  head.translate(0, 0.0045, 0);
  const washer = new THREE.CylinderGeometry(0.01, 0.01, 0.002, 16);
  const shank = new THREE.CylinderGeometry(0.0035, 0.0035, 0.02, 10);
  shank.translate(0, -0.01, 0);
  const g = mergeGeometries([head, washer, shank].map(toNonIndexed))!;
  g.rotateX(Math.PI / 2); // point along +z
  return g;
}

function caster(d: Detail): THREE.BufferGeometry {
  if (d.casterRadial === 0) {
    // Far LOD: the caster is a block.
    const block = new THREE.BoxGeometry(0.06, 0.11, 0.06);
    block.translate(0, 0.055, 0);
    return toNonIndexed(block);
  }
  const plate = roundedBox(0.09, 0.008, 0.09, 0.006, d.segs);
  plate.translate(0, 0.105, 0);
  const forkL = roundedBox(0.006, 0.07, 0.04, 0.002, Math.min(d.segs, 2));
  forkL.translate(-0.022, 0.06, 0);
  const forkR = forkL.clone();
  forkR.translate(0.044, 0, 0);
  const wheel = new THREE.CylinderGeometry(0.035, 0.035, 0.028, d.casterRadial);
  wheel.rotateZ(Math.PI / 2);
  wheel.translate(0, 0.035, 0);
  const parts = [plate, forkL, forkR, wheel];
  if (d.bolts) {
    const swivel = new THREE.CylinderGeometry(0.022, 0.022, 0.012, 24);
    swivel.translate(0, 0.094, 0);
    const hub = new THREE.CylinderGeometry(0.014, 0.014, 0.036, 16);
    hub.rotateZ(Math.PI / 2);
    hub.translate(0, 0.035, 0);
    parts.push(swivel, hub);
  }
  return mergeGeometries(parts.map(toNonIndexed))!;
}

/** What each detailed LOD keeps, near (0) to far (2). */
type Detail = {
  /** Bevel and curve segments on rounded parts; 0 = plain boxes. */
  segs: number;
  /** C-channel uprights (else box posts), with punched slots and bevels. */
  channel: boolean;
  slots: boolean;
  bevel: boolean;
  /** Bolts, plus the caster swivel and hub. */
  bolts: boolean;
  ribs: boolean;
  trayWalls: boolean;
  rims: boolean;
  /** Caster wheel segments; 0 = a block. */
  casterRadial: number;
  braceRadial: number;
};

const DETAIL: Record<Lod, Detail> = {
  0: { segs: 3, channel: true, slots: true, bevel: true, bolts: true, ribs: true, trayWalls: true, rims: true, casterRadial: 28, braceRadial: 14 },
  1: { segs: 1, channel: true, slots: false, bevel: false, bolts: false, ribs: false, trayWalls: true, rims: true, casterRadial: 12, braceRadial: 6 },
  2: { segs: 0, channel: false, slots: false, bevel: false, bolts: false, ribs: false, trayWalls: false, rims: false, casterRadial: 0, braceRadial: 4 },
};

function toNonIndexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  // ExtrudeGeometry and the primitives disagree on groups; drop them so merging works.
  out.clearGroups();
  for (const name of Object.keys(out.attributes)) {
    if (!["position", "normal", "uv"].includes(name)) out.deleteAttribute(name);
  }
  return out;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts.map(toNonIndexed))!;
  padBounds(g, 0);
  return g;
}

/** Detailed rack at a given LOD: the same silhouette, as separate CAD-style elements. */
export function buildDetailedStandIn(lod: Lod): UnitModel {
  const d = DETAIL[lod];
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a404c, metalness: 0.75, roughness: 0.38 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.35, roughness: 0.55 });
  const zinc = new THREE.MeshStandardMaterial({ color: 0xa7adb6, metalness: 0.9, roughness: 0.28 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0, roughness: 0.9 });
  const strips = STRIP_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.1, roughness: 0.5 }));

  const pieces: UnitModel["pieces"] = [];
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material) => pieces.push({ geometry, material });

  const post = 0.045;
  const t = 0.0035;
  const base = 0.11; // caster height
  const postLen = H - base;
  const corners: [number, number][] = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

  // Uprights, each with its own bolts (a separate element per upright).
  for (const [sx, sz] of corners) {
    const x = sx * (W / 2 - post / 2);
    const z = sz * (D / 2 - post / 2);
    let upright: THREE.BufferGeometry;
    if (d.channel) {
      upright = cChannel(post, t, postLen, sx > 0 ? Math.PI : 0, d.slots, d.bevel);
    } else {
      upright = new THREE.BoxGeometry(post, postLen, post);
      upright.translate(0, postLen / 2, 0);
    }
    upright.translate(x, base, z);
    add(merge([upright]), metal);

    if (!d.bolts) continue;
    const bolts: THREE.BufferGeometry[] = [];
    for (const y of [base + 0.02, ...SHELVES, H - 0.02]) {
      for (const dy of [-0.012, 0.012]) {
        const b = bolt();
        b.rotateY(sz > 0 ? 0 : Math.PI);
        b.translate(x, y + dy, z + sz * (post / 2 + 0.002));
        bolts.push(b);
      }
    }
    add(merge(bolts), zinc);
  }

  // Shelf trays: base plate, rear and side upstands.
  const tw = W - post * 2;
  const td = D - post * 2;
  for (const y of [base + 0.01, ...SHELVES]) {
    const plate = roundedBox(tw, 0.012, td, 0.004, d.segs);
    plate.translate(0, y, 0);
    const tray = [plate];
    if (d.trayWalls) {
      const rear = roundedBox(tw, 0.05, 0.008, 0.003, d.segs);
      rear.translate(0, y + 0.025, -td / 2 + 0.004);
      const sideL = roundedBox(0.008, 0.05, td, 0.003, d.segs);
      sideL.translate(-tw / 2 + 0.004, y + 0.025, 0);
      const sideR = sideL.clone();
      sideR.translate(tw - 0.008, 0, 0);
      tray.push(rear, sideL, sideR);
    }
    add(merge(tray), panel);
  }

  // Coloured bin fronts above each shelf, two strips per level.
  SHELVES.forEach((y, i) => {
    const pair = STRIP_OFFSETS.map((dy) => {
      const s = roundedBox(tw - 0.02, 0.03, 0.014, 0.005, d.segs);
      s.translate(0, y + dy, D / 2 - post / 2);
      return s;
    });
    add(merge(pair), strips[i]);
  });

  // Side panels with pressed stiffening ribs.
  for (const sx of [1, -1]) {
    const sheet = roundedBox(0.01, postLen - 0.06, td, 0.004, d.segs);
    sheet.translate(sx * (W / 2 - post / 2), base + postLen / 2, 0);
    const ribs = (d.ribs ? [0.25, 0.5, 0.75] : []).map((f) => {
      const r = roundedBox(0.008, 0.025, td - 0.08, 0.004, d.segs);
      r.translate(sx * (W / 2 - post / 2 + 0.008), base + postLen * f, 0);
      return r;
    });
    add(merge([sheet, ...ribs]), panel);
  }

  // Top tray with a raised rim.
  {
    const top = roundedBox(W, 0.016, D, 0.005, d.segs);
    top.translate(0, H - 0.008, 0);
    const rims = (d.rims ? [
      [W, 0.04, 0.01, 0, D / 2 - 0.005],
      [W, 0.04, 0.01, 0, -D / 2 + 0.005],
      [0.01, 0.04, D, W / 2 - 0.005, 0],
      [0.01, 0.04, D, -W / 2 + 0.005, 0],
    ] : []).map(([w, h, dd, x, z]) => {
      const r = roundedBox(w, h, dd, 0.004, d.segs);
      r.translate(x, H + 0.02, z);
      return r;
    });
    add(merge([top, ...rims]), panel);
  }

  // Rear cross bracing.
  {
    const span = Math.hypot(tw, postLen - 0.1);
    const angle = Math.atan2(tw, postLen - 0.1);
    const braces = [angle, -angle].map((a) => {
      const c = new THREE.CylinderGeometry(0.008, 0.008, span, d.braceRadial);
      c.rotateZ(a);
      c.translate(0, base + postLen / 2, -D / 2 + post / 2);
      return c;
    });
    add(merge(braces), metal);
  }

  // Casters and the base frame.
  for (const [sx, sz] of corners) {
    const c = caster(d);
    c.translate(sx * (W / 2 - 0.06), 0, sz * (D / 2 - 0.06));
    add(merge([c]), rubber);
  }
  {
    const rails = [
      [W, 0.03, 0.04, 0, D / 2 - 0.02],
      [W, 0.03, 0.04, 0, -D / 2 + 0.02],
      [0.04, 0.03, D, W / 2 - 0.02, 0],
      [0.04, 0.03, D, -W / 2 + 0.02, 0],
    ].map(([w, h, dd, x, z]) => {
      const r = roundedBox(w, h, dd, 0.006, d.segs);
      r.translate(x, base + 0.015, z);
      return r;
    });
    add(merge(rails), metal);
  }

  return {
    pieces,
    labels: [],
    size: new THREE.Vector3(W, H + 0.04, D),
    trianglesPerUnit: pieces.reduce((n, p) => n + triangleCount(p.geometry), 0),
    explodable: false,
    explodeDistance: 0,
    explodeUniform: { value: 0 },
  };
}

export const STAND_IN_ATLAS = "/projects/alphamass-baked.png";
