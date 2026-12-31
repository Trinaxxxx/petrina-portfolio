// Turns open map data for Bells Beach into the images used by the aerial view.
//
//   node scripts/build-bells-map.mjs        (takes a minute or two)
//
// Terrain: Geoscience Australia 5 m LiDAR elevation, CC BY 4.0.
// Roads, tracks, stairs and beach: OpenStreetMap contributors, ODbL.
// Both must be credited wherever the result is shown.
//
// Writes to public/projects/bells/:
//   height.webp  ground height: (red * 256 + green) * 0.02 metres
//   field.webp   red: distance from the waterline, -32 to 32 m, positive at sea
//                green: the same, 0 to 400 m; blue: rock platform
//   land-2048.webp, land-3072.webp   the painted land, for small and large screens
// If the land changes, retake cover.jpg and give it a new filename.

import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { paintLand } from "./paint-bells-land.mjs";

const BOX = { west: 144.2735, south: -38.3752, east: 144.295, north: -38.3602 };
const METRES = { lon: 87396, lat: 110998 }; // per degree, at this latitude
const GRID = { width: 391, height: 291 };
const MAP = { width: 3072, height: 2722 };
const OUT = new URL("../public/projects/bells/", import.meta.url);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

async function download(url, init) {
  const response = await fetch(url, { ...init, headers: { "User-Agent": "portfolio-map-build/1.0" } });
  if (!response.ok) throw new Error(`${response.status} from ${new URL(url).host}`);
  return Buffer.from(await response.arrayBuffer());
}

// ─── Terrain ─────────────────────────────────────────────────────────────────

/** Reads an uncompressed, tiled, 32-bit float GeoTIFF. Tiles with no data are left out of the file. */
function readTiff(b) {
  const u16 = (o) => b.readUInt16LE(o);
  const u32 = (o) => b.readUInt32LE(o);
  const tags = {};
  const start = u32(4);
  for (let i = 0; i < u16(start); i++) {
    const entry = start + 2 + i * 12;
    const short = u16(entry + 2) === 3;
    const count = u32(entry + 4);
    const at = count * (short ? 2 : 4) > 4 ? u32(entry + 8) : entry + 8;
    tags[u16(entry)] = { at, count, get: (k) => (short ? u16(at + k * 2) : u32(at + k * 4)) };
  }
  if (b.toString("ascii", 0, 2) !== "II" || tags[259].get(0) !== 1 || !tags[322]) throw new Error("Unexpected TIFF layout");
  const [width, height, tileW, tileH] = [256, 257, 322, 323].map((tag) => tags[tag].get(0));
  const across = Math.ceil(width / tileW);
  const values = new Float32Array(width * height);
  for (let i = 0; i < tags[324].count; i++) {
    if (!tags[325].get(i)) continue;
    for (let y = 0; y < tileH; y++) {
      for (let x = 0; x < tileW; x++) {
        const px = (i % across) * tileW + x;
        const py = Math.floor(i / across) * tileH + y;
        if (px >= width || py >= height) continue;
        const v = b.readFloatLE(tags[324].get(i) + (y * tileW + x) * 4);
        values[py * width + px] = v > -100 && v < 5000 ? v : 0;
      }
    }
  }
  return values;
}

const query = new URLSearchParams({
  service: "WCS", version: "1.0.0", request: "GetCoverage", coverage: "1", CRS: "EPSG:4283",
  BBOX: `${BOX.west},${BOX.south},${BOX.east},${BOX.north}`,
  WIDTH: GRID.width, HEIGHT: GRID.height, FORMAT: "GeoTIFF", interpolation: "bilinear",
});
const raw = readTiff(await download(`https://services.ga.gov.au/gis/services/DEM_LiDAR_5m_2025/MapServer/WCSServer?${query}`));

function blur(source, width, height, sigma) {
  const reach = Math.ceil(sigma * 3);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)));
  const total = weights.reduce((a, b) => a + b);
  const pass = (from, dx, dy) => from.map((_, i) => {
    const x = i % width;
    const y = (i - x) / width;
    let sum = 0;
    for (let k = -reach; k <= reach; k++) {
      sum += weights[k + reach] * from[clamp(y + k * dy, 0, height - 1) * width + clamp(x + k * dx, 0, width - 1)];
    }
    return sum / total;
  });
  return pass(pass(source, 1, 0), 0, 1);
}

// Takes out the fine stripes left by resampling, without rounding off the cliffs.
const height = blur(raw, GRID.width, GRID.height, 0.7);

// ─── Roads, tracks and beach outlines ────────────────────────────────────────

const overpass = `[out:json][timeout:60];way(${BOX.south},${BOX.west},${BOX.north},${BOX.east})(if:count_tags()>0);out geom;`;
const { elements } = JSON.parse(await download("https://overpass-api.de/api/interpreter", {
  method: "POST",
  body: new URLSearchParams({ data: overpass }),
}));
const perMetre = MAP.width / ((BOX.east - BOX.west) * METRES.lon);
const path = (way) => "M" + way.geometry.map((p) =>
  `${(((p.lon - BOX.west) / (BOX.east - BOX.west)) * MAP.width).toFixed(1)} ${(((BOX.north - p.lat) / (BOX.north - BOX.south)) * MAP.height).toFixed(1)}`).join("L");
const area = (way, colour) => `<path d="${path(way)}Z" fill="${colour}"/>`;
const line = (way, colour, metres) => `<path d="${path(way)}" fill="none" stroke="${colour}" stroke-width="${(metres * perMetre).toFixed(1)}" stroke-linejoin="round" stroke-linecap="round"/>`;
const is = (key, ...values) => elements.filter((way) => values.includes(way.tags[key]));

// ─── Waterline ───────────────────────────────────────────────────────────────

const FIELD = { width: 782, height: 693 }; // square cells, 2.4 m across
const sample = (grid, u, v) => {
  const x = clamp(u * GRID.width - 0.5, 0, GRID.width - 1.001);
  const y = clamp(v * GRID.height - 0.5, 0, GRID.height - 1.001);
  const i = Math.floor(y) * GRID.width + Math.floor(x);
  const [fx, fy] = [x % 1, y % 1];
  return (grid[i] * (1 - fx) + grid[i + 1] * fx) * (1 - fy) + (grid[i + GRID.width] * (1 - fx) + grid[i + GRID.width + 1] * fx) * fy;
};
// Metres. High enough to put the rock platforms under water, but lower on beaches, which slope gently.
const WATERLINE = { rock: 1.05, beach: 0.25 };
const level = new Float32Array(FIELD.width * FIELD.height).map((_, i) =>
  sample(height, ((i % FIELD.width) + 0.5) / FIELD.width, (Math.floor(i / FIELD.width) + 0.5) / FIELD.height));

const beaches = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP.width} ${MAP.height}" width="${FIELD.width}" height="${FIELD.height}" preserveAspectRatio="none">
  <rect width="100%" height="100%" fill="#000"/>
  ${is("natural", "beach").map((way) => area(way, "#fff") + line(way, "#fff", 50)).join("")}
</svg>`)).greyscale().raw().toBuffer();
const waterline = blur(Float32Array.from(beaches, (v) => (v > 127 ? WATERLINE.beach : WATERLINE.rock)), FIELD.width, FIELD.height, 5);

// Only water joined to the open sea counts, so farm dams and hollows stay land.
const sea = new Uint8Array(level.length);
const queue = [level.length - 1];
sea[level.length - 1] = 1;
while (queue.length) {
  const i = queue.pop();
  const x = i % FIELD.width;
  for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < FIELD.width - 1], [i - FIELD.width, true], [i + FIELD.width, true]]) {
    if (ok && j >= 0 && j < level.length && !sea[j] && level[j] < waterline[j]) {
      sea[j] = 1;
      queue.push(j);
    }
  }
}

const cell = ((BOX.east - BOX.west) * METRES.lon) / FIELD.width;
/** Distance in metres from every cell to the nearest cell where inside() is true. */
function distanceTo(inside) {
  const line = (values, n, step, offset, out) => {
    const hull = [];
    const edge = [];
    const f = (i) => values[offset + i * step];
    for (let q = 0; q < n; q++) {
      if (f(q) === Infinity) continue;
      let s = -Infinity;
      while (hull.length) {
        const p = hull[hull.length - 1];
        s = (f(q) + q * q - f(p) - p * p) / (2 * q - 2 * p);
        if (s > edge[edge.length - 1]) break;
        hull.pop();
        edge.pop();
        s = -Infinity;
      }
      hull.push(q);
      edge.push(s);
    }
    for (let q = 0, k = 0; q < n; q++) {
      if (!hull.length) { out[offset + q * step] = Infinity; continue; }
      while (k + 1 < hull.length && edge[k + 1] < q) k++;
      out[offset + q * step] = (q - hull[k]) ** 2 + f(hull[k]);
    }
  };
  const { width: w, height: h } = FIELD;
  const a = new Float64Array(w * h).map((_, i) => (inside(i) ? 0 : Infinity));
  const b = new Float64Array(w * h);
  for (let x = 0; x < w; x++) line(a, h, w, x, b);
  for (let y = 0; y < h; y++) line(b, w, 1, y * w, a);
  return Float32Array.from(a, (v) => Math.sqrt(v) * cell);
}
const toLand = distanceTo((i) => !sea[i]);
const toSea = distanceTo((i) => sea[i]);
const shore = blur(toLand.map((v, i) => v - toSea[i]), FIELD.width, FIELD.height, 1);
const platform = blur(level.map((v, i) => (sea[i] && v > 0.06 ? 1 : 0)), FIELD.width, FIELD.height, 1.6);

// ─── Land ────────────────────────────────────────────────────────────────────

// Red: sealed road. Green: track. Blue: beach and the low ground beside it.
// Stairs and buildings are red and green together.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${MAP.width}" height="${MAP.height}">
  <rect width="100%" height="100%" fill="#000"/>
  <filter id="soft"><feGaussianBlur stdDeviation="${7 * perMetre}"/></filter>
  <g filter="url(#soft)">${is("natural", "beach").map((way) => area(way, "#00f") + line(way, "#00f", 40)).join("")}</g>
  ${is("highway", "path", "footway").map((way) => line(way, "#0f0", way.tags.name === "Surf Coast Walk" ? 2.4 : 2)).join("")}
  ${is("amenity", "parking").map((way) => area(way, "#f00")).join("")}
  ${is("highway", "service").map((way) => line(way, "#f00", 5.5)).join("")}
  ${is("highway", "secondary").map((way) => line(way, "#f00", 6.8)).join("")}
  ${is("highway", "steps").map((way) => line(way, "#ff0", 2.4)).join("")}
  ${elements.filter((way) => way.tags.building).map((way) => area(way, "#ff0")).join("")}
</svg>`;

const drawn = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
const metres = [(BOX.east - BOX.west) * METRES.lon, (BOX.north - BOX.south) * METRES.lat];
/** Reads a grid at a position in metres, blending the four nearest cells. */
const reader = (values, size, channels = 1) => (x, y) => {
  const px = clamp((x / metres[0]) * size.width - 0.5, 0, size.width - 1.001);
  const py = clamp((y / metres[1]) * size.height - 0.5, 0, size.height - 1.001);
  const [fx, fy] = [px % 1, py % 1];
  const i = (Math.floor(py) * size.width + Math.floor(px)) * channels;
  const down = size.width * channels;
  const at = (k) => (values[i + k] * (1 - fx) + values[i + k + channels] * fx) * (1 - fy) + (values[i + k + down] * (1 - fx) + values[i + k + down + channels] * fx) * fy;
  return channels === 1 ? at(0) : [at(0) / 255, at(1) / 255, at(2) / 255];
};
// Painted larger than needed, then shrunk, so that small plants stay smooth.
const PAINT = { width: 4096, height: 3630 };
const land = paintLand({ ...PAINT, metres, ground: reader(height, GRID), shore: reader(shore, FIELD), map: reader(drawn, MAP, 3) });

// ─── Write ───────────────────────────────────────────────────────────────────

const byte = (v) => clamp(Math.round(v), 0, 255);
const heights = Buffer.alloc(height.length * 3);
height.forEach((v, i) => {
  const steps = Math.round(Math.max(0, v) / 0.02);
  heights[i * 3] = steps >> 8;
  heights[i * 3 + 1] = steps & 255;
});
const field = Buffer.alloc(shore.length * 3);
shore.forEach((v, i) => {
  field[i * 3] = byte(127.5 + (v / 32) * 127.5);
  field[i * 3 + 1] = byte((v / 400) * 255);
  field[i * 3 + 2] = byte(platform[i] * 255);
});

await mkdir(OUT, { recursive: true });
const image = (data, size) => sharp(data, { raw: { ...size, channels: 3 } });
const files = {
  "height.webp": await image(heights, GRID).webp({ lossless: true, effort: 6 }).toBuffer(),
  "field.webp": await image(field, FIELD).webp({ lossless: true, effort: 6 }).toBuffer(),
  "land-2048.webp": await image(land, PAINT).resize(2048).webp({ quality: 72, effort: 6 }).toBuffer(),
  "land-3072.webp": await image(land, PAINT).resize(3072).webp({ quality: 72, effort: 6 }).toBuffer(),
};
for (const [name, data] of Object.entries(files)) {
  await writeFile(new URL(name, OUT), data);
  console.log(name, `${Math.round(data.length / 1000)} KB`);
}

for (const [name, lat, lon] of [["Bells stairs", -38.3691, 144.28195], ["Winki stairs", -38.36687, 144.28583], ["Rocky Point", -38.36835, 144.2852]]) {
  console.log(name, `${reader(height, GRID)((lon - BOX.west) * METRES.lon, (BOX.north - lat) * METRES.lat).toFixed(1)} m`);
}
