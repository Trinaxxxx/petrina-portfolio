// Shapes for the illustrated site map, traced from the design in site.ts. The page
// draws them as SVG, and the map board in the 3D scene draws the same ones on its panel.

import {
  FLIGHT_PARTS, JUNCTION, PATHS, STAIRS, buildRocks, coastAt, groundY, heathAt, nearestStair, noise, onPath,
} from "./site";

/** The part of the site it shows, in metres. The sea is at the top. */
export const MAP = { x: -46, z: -62, width: 96, depth: 88 };

type Flat = [x: number, z: number];
const round = (v: number) => Math.round(v * 10) / 10;

/** Traces the edge of the ground where `value` is above `level`, as closed loops. */
function trace(value: (x: number, z: number) => number, level: number): Flat[][] {
  const STEP = 1.5;
  const EXTRA = 3; // cells beyond the map, so loops close out of sight
  const columns = Math.ceil(MAP.width / STEP) + EXTRA * 2;
  const rows = Math.ceil(MAP.depth / STEP) + EXTRA * 2;
  const at = (c: number, r: number): Flat => [MAP.x + (c - EXTRA) * STEP, MAP.z + (r - EXTRA) * STEP];
  const grid = Array.from({ length: (rows + 1) * (columns + 1) }, (_, i) => {
    const [c, r] = [i % (columns + 1), Math.floor(i / (columns + 1))];
    return c === 0 || r === 0 || c === columns || r === rows ? -1e6 : value(...at(c, r)) - level;
  });
  const get = (c: number, r: number) => grid[r * (columns + 1) + c];
  const next = new Map<string, string>();
  const points = new Map<string, Flat>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const corners: [number, number][] = [[c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1]];
      // Going round the cell, join each edge where we come inside to the next where we leave.
      const crossings = corners.flatMap((a, i) => {
        const b = corners[(i + 1) % 4];
        const [va, vb] = [get(...a), get(...b)];
        if (va > 0 === vb > 0) return [];
        const key = [a, b].map((p) => p.join()).sort().join("|");
        const t = va / (va - vb);
        const [pa, pb] = [at(...a), at(...b)];
        points.set(key, [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t]);
        return [{ key, entering: vb > 0 }];
      });
      crossings.forEach((crossing, i) => {
        if (crossing.entering) next.set(crossing.key, crossings[(i + 1) % crossings.length].key);
      });
    }
  }
  const loops: Flat[][] = [];
  while (next.size) {
    const loop: Flat[] = [];
    for (let key: string | undefined = next.keys().next().value; key !== undefined && next.has(key); ) {
      loop.push(points.get(key)!);
      const following: string = next.get(key)!;
      next.delete(key);
      key = following;
    }
    if (loop.length > 5) loops.push(loop);
  }
  return loops;
}

/** Closed loops as a path, rounded off at each corner. */
const smooth = (loops: Flat[][]) =>
  loops.map((loop) => {
    const middle = (i: number) => {
      const [a, b] = [loop[i % loop.length], loop[(i + 1) % loop.length]];
      return `${round((a[0] + b[0]) / 2)} ${round((a[1] + b[1]) / 2)}`;
    };
    return `M${middle(0)}${loop.map((_, i) => `Q${loop[(i + 1) % loop.length].map(round).join(" ")} ${middle(i + 1)}`).join("")}Z`;
  }).join("");

const line = (points: { x: number; z: number }[]) => `M${points.map((p) => `${round(p.x)} ${round(p.z)}`).join("L")}`;
const circle = (x: number, z: number, r: number) =>
  `M${round(x - r)} ${round(z)}a${round(r)} ${round(r)} 0 1 0 ${round(r * 2)} 0a${round(r)} ${round(r)} 0 1 0 ${round(-r * 2)} 0Z`;

/** Everything on the map as SVG path data, in metres. Worked out when first asked for. */
export function mapShapes() {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const shore = trace((x, z) => coastAt(x, z).inland - noise(x * 0.3, z * 0.3), 0);
  // Short strokes along the top of the cliffs.
  const cliffs = shore.flatMap((loop) => loop.map(([x, z], i) => {
    const [bx, bz] = loop[(i + 1) % loop.length];
    const length = Math.hypot(bx - x, bz - z) || 1;
    if (coastAt(x, z).cliff < 0.45) return "";
    // Whichever side is further inland.
    const [nx, nz] = [-(bz - z) / length, (bx - x) / length];
    const side = coastAt(x + nx, z + nz).inland > coastAt(x - nx, z - nz).inland ? 1 : -1;
    const reach = (i % 2 ? 1.6 : 2.6) * side;
    return `M${round(x)} ${round(z)}l${round(nx * reach)} ${round(nz * reach)}`;
  })).join("");

  // One round bush at a time, each clear of the last, so they read as drawn rather than scattered.
  const bushes: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < 5000 && bushes.length < 320; i++) {
    const [x, z] = [MAP.x + random() * MAP.width, MAP.z + random() * MAP.depth];
    const r = 0.65 + random() ** 1.5 * 1.25;
    if (random() > heathAt(x, z) || coastAt(x, z).inland < 2.5 || onPath(x, z, r + 0.9) || nearestStair(x, z).distance < r + 2) continue;
    if (bushes.some((b) => Math.hypot(b.x - x, b.z - z) < (b.r + r) * 0.95)) continue;
    bushes.push({ x, z, r });
  }
  const rocks = buildRocks(random).both.filter((rock) => rock.size[0] > 1.25 && nearestStair(rock.x, rock.z).distance > 2.2);

  return {
    sand: smooth(trace(groundY, 0.02)),
    land: smooth(shore),
    waves: smooth([-0.35, -1, -1.8].flatMap((level) =>
      trace((x, z) => groundY(x + Math.sin(z * 0.35) * 0.9, z + Math.sin(x * 0.3 + level) * 0.9) + (noise(x * 0.09, z * 0.09) - 0.5) * 0.35, level),
    )),
    contours: smooth([4, 6, 8, 10].flatMap((level) => trace((x, z) => (coastAt(x, z).inland > 0.5 ? groundY(x, z) : -1), level))),
    cliffs,
    bushes: bushes.map((b) => circle(b.x, b.z, b.r)).join(""),
    shade: bushes.map((b) => circle(b.x + b.r * 0.22, b.z + b.r * 0.28, b.r * 0.62)).join(""),
    rocks: rocks.map((rock) => circle(rock.x, rock.z, Math.min(1.3, rock.size[0] * 0.7))).join(""),
    path: PATHS.existing.map(line).join(""),
    link: PATHS.proposed.slice(1).map(line).join(""),
    paved: circle(JUNCTION.x, JUNCTION.z, JUNCTION.radius),
    stairs: line(STAIRS),
    flights: FLIGHT_PARTS.map(line).join(""),
  };
}
