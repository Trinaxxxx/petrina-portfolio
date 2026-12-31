// Paints the land for the Bells Beach aerial view, seen from straight above.
// Used by build-bells-map.mjs. Done here, not in the browser, because it is far
// too slow for a phone. Colours are red, green and blue from 0 to 1.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const fract = (v) => v - Math.floor(v);

// ─── Noise ───────────────────────────────────────────────────────────────────

function hash(x, y) {
  let a = fract(x * 0.1031);
  let b = fract(y * 0.103);
  const d = a * (b + 33.33) + b * (a + 33.33);
  a += d;
  b += d;
  return fract((a + b) * a);
}
function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = (x - i) ** 2 * (3 - 2 * (x - i));
  const v = (y - j) ** 2 * (3 - 2 * (y - j));
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
function cloud(x, y) {
  let sum = 0;
  for (let i = 0, size = 0.5; i < 5; i++, size /= 2) {
    sum += size * noise(x, y);
    [x, y] = [1.6 * x - 1.2 * y, 1.2 * x + 1.6 * y];
  }
  return sum;
}

// ─── Bush ────────────────────────────────────────────────────────────────────

/** One layer of rounded crowns, one plant per cell. */
function crownLayer(cell) {
  const plants = new Map();
  const plant = (i, j) => {
    const key = i * 65536 + j;
    let made = plants.get(key);
    if (!made) {
      made = [0.15 + 0.7 * hash(i + 3.7, j + 3.7), 0.15 + 0.7 * hash(i + 91.3, j + 47.1), (0.42 + 0.42 * hash(i + cell * 17, j + cell * 17)) ** 2, hash(i + 11.9, j + 71.3)];
      plants.set(key, made);
    }
    return made;
  };
  let tone = 0;
  const layer = (x, y) => {
    const gx = x / cell;
    const gy = y / cell;
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    let best = 0;
    tone = 0;
    for (let b = j - 1; b <= j + 1; b++) {
      for (let a = i - 1; a <= i + 1; a++) {
        const [px, py, reach, shade] = plant(a, b);
        const h = reach - (gx - a - px) ** 2 - (gy - b - py) ** 2;
        if (h > best) {
          best = h;
          tone = shade;
        }
      }
    }
    return Math.sqrt(best) * cell;
  };
  return { height: layer, toneAt: (x, y) => (layer(x, y), tone), forget: () => plants.size > 400_000 && plants.clear() };
}
const [large, medium, small] = [5.2, 2.9, 1.7].map(crownLayer);
const canopy = (x, y, thick) =>
  Math.max(large.height(x + 9, y + 9) * thick, medium.height(x + 31, y + 31) * 1.15, small.height(x + 77, y + 77) * 1.3);

// ─── Land ────────────────────────────────────────────────────────────────────

// Mid morning: the sun is in the north-east. Screen y runs south.
const SUN = (() => {
  const length = Math.hypot(0.5, 0.86, 0.52);
  const [x, up, y] = [0.5 / length, 0.86 / length, -0.52 / length];
  const flat = Math.hypot(x, y);
  return { x, y, up, awayX: x / flat, awayY: y / flat, climb: up / flat };
})();

/**
 * @param width, height  size of the picture, in pixels
 * @param metres  [east, south] size of the site
 * @param ground, shore  functions of a position in metres: height, and distance out to sea
 * @param map  function of a position in metres, returning [road, track, beach], 0 to 1
 */
export function paintLand({ width, height, metres, ground, shore, map }) {
  const out = Buffer.alloc(width * height * 3);
  const [spanX, spanY] = metres;
  for (let py = 0; py < height; py++) {
    [large, medium, small].forEach((layer) => layer.forget());
    for (let px = 0; px < width; px++) {
      const x = ((px + 0.5) / width) * spanX;
      const y = ((py + 0.5) / height) * spanY;
      const out32 = clamp(shore(x, y), -32, 32);
      const at = (py * width + px) * 3;
      if (out32 > 6) {
        // Always under water: one flat colour, which takes up no room in the file.
        out[at] = 120;
        out[at + 1] = 104;
        out[at + 2] = 78;
        continue;
      }
      let col = [0, 0, 0];
      const blend = (r, g, b, t) => { col = [mix(col[0], r, t), mix(col[1], g, t), mix(col[2], b, t)]; };

      // Slope, and shadows thrown by the cliffs.
      const h = ground(x, y);
      const e = 4.5;
      const dx = (ground(x + e, y) - ground(x - e, y)) / (2 * e);
      const dy = (ground(x, y + e) - ground(x, y - e)) / (2 * e);
      const slope = Math.hypot(dx, dy);
      let lit = clamp((SUN.up - dx * SUN.x - dy * SUN.y) / Math.hypot(1, slope) / SUN.up, 0.25, 1.35);
      let sunlit = 1;
      for (let t = 5; t <= 40; t += 5) {
        sunlit = Math.min(sunlit, 1 - smooth(0, 2.5, ground(x + SUN.awayX * t, y + SUN.awayY * t) - h - t * SUN.climb));
      }
      lit *= mix(0.45, 1, sunlit);

      const big = cloud(x * 0.006 + 3, y * 0.006 + 3);
      const mid = cloud(x * 0.03 + 9, y * 0.03 + 9);
      const fine = noise(x * 0.9, y * 0.9) * 0.6 + noise(x * 2.1, y * 2.1) * 0.4;
      const ragged = cloud(x * 0.12, y * 0.12) - 0.5;
      const coast = smooth(-32, -22, out32);
      const [red, green, blue] = map(x, y);
      const built = Math.min(red, green);
      const road = red - built;
      const track = green - built;

      // Bush, lit from the side, with plants shading each other.
      const thick = mix(0.35, 1.05, smooth(0.45, 0.75, noise(x * 0.045 + 40, y * 0.045 + 40)));
      const c = canopy(x, y, thick);
      const s = 0.8;
      const lean = ((canopy(x + s, y, thick) - c) * SUN.x + (canopy(x, y + s, thick) - c) * SUN.y) / s;
      let leaf = clamp(0.62 - lean * 0.55, 0.12, 1.25);
      let shade = 0;
      for (let t = 1.1; t < 4.5; t += 1.1) {
        shade = Math.max(shade, smooth(0, 1.4, canopy(x + SUN.x * t, y + SUN.y * t, thick) - c - t * SUN.up * 0.8));
      }
      leaf *= 1 - 0.6 * shade;
      const tone = medium.toneAt(x + 31, y + 31);
      const old = smooth(0.46, 0.72, big) * 0.6;
      const bright = (0.78 + 0.38 * tone + 0.25 * (fine - 0.5)) * (0.42 + 0.95 * leaf);
      col = [
        mix(mix(0.12, 0.205, mid), 0.285, old) * bright,
        mix(mix(0.172, 0.245, mid), 0.285, old) * bright,
        mix(mix(0.11, 0.15, mid), 0.185, old) * bright,
      ];
      blend(0.09, 0.11, 0.068, (1 - smooth(0.2, 1.1, c)) * 0.55);

      // Openings in the scrub: dry grass and bare ground.
      const open = Math.max(
        smooth(0.56, 0.7, cloud(x * 0.011 + 21, y * 0.011 + 21)) * smooth(0.35, 0.6, mid),
        0.75 * smooth(0.66, 0.74, cloud(x * 0.05 + 70, y * 0.05 + 70)),
      );
      const dry = noise(x * 0.12, y * 0.12);
      const grain = 0.85 + 0.3 * fine;
      blend(mix(0.4, 0.33, dry) * grain, mix(0.35, 0.33, dry) * grain, mix(0.23, 0.19, dry) * grain, open * 0.7 * (1 - smooth(1.4, 3, c) * 0.6));

      let sand = 0;
      if (coast > 0) {
        const cliff = smooth(0.62, 1.05, slope + (cloud(x * 0.09, y * 0.09) - 0.5) * 0.5) * coast;
        const band = noise(h * 0.9, x * 0.02);
        const rough = 0.72 + 0.5 * cloud(x * 0.35, y * 0.35);
        blend(mix(0.66, 0.78, band) * rough, mix(0.52, 0.68, band) * rough, mix(0.36, 0.52, band) * rough, cliff * 0.85);
      }
      if (blue > 0) {
        // The mapped beach, then down to the water, darker where it is wet.
        sand = smooth(0.25, 0.6, blue + ragged * 0.9) * smooth(6.5, 4, h + ragged * 4);
        const pale = cloud(x * 0.045, y * 0.045);
        const dry2 = (0.95 + 0.1 * fine) * (1 - 0.1 * smooth(0.55, 0.75, noise(x * 0.05 + 4, y * 0.09 + 4)));
        const wet = smooth(-15, -1, out32 + ragged * 8) * 0.6;
        blend(mix(mix(0.8, 0.87, pale) * dry2, 0.6, wet), mix(mix(0.665, 0.755, pale) * dry2, 0.49, wet), mix(mix(0.48, 0.58, pale) * dry2, 0.35, wet), sand);
      }
      // Rubble at the foot of the cliffs, away from the beach.
      const foot = smooth(3.6, 1.6, h + ragged * 2) * (1 - sand) * coast;
      if (foot > 0) {
        const stones = cloud(x * 0.5, y * 0.5);
        blend(mix(0.38, 0.6, stones), mix(0.33, 0.52, stones), mix(0.26, 0.4, stones), foot);
      }

      // Roads with a worn verge, tracks, stairs and buildings.
      const edge = (noise(x * 0.6, y * 0.6) - 0.5) * 0.35;
      let verge = 0;
      for (let i = 0; i < 6; i++) verge = Math.max(verge, map(x + Math.cos(i * 1.047) * 3, y + Math.sin(i * 1.047) * 3)[0]);
      const paved = smooth(0.3, 0.6, road);
      blend(0.46 * grain, 0.4 * grain, 0.29 * grain, smooth(0.3, 0.9, verge + edge) * 0.55 * (1 - sand));
      const gravel = 0.88 + 0.24 * fine;
      blend(0.66 * gravel, 0.54 * gravel, 0.38 * gravel, smooth(0.25, 0.6, track + edge * 0.6) * (1 - sand) * 0.92);
      const tar = 0.93 + 0.14 * fine;
      blend(0.44 * tar, 0.425 * tar, 0.395 * tar, paved);
      blend(0.7, 0.64, 0.54, smooth(0.3, 0.6, built));

      lit = mix(lit, 1, 0.75 * Math.max(sand, paved)) * 1.12;
      for (let k = 0; k < 3; k++) out[at + k] = clamp(Math.round(col[k] * lit * 255), 0, 255);
    }
  }
  return out;
}
