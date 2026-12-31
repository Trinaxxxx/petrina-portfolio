// The growth and sun views. Free of Three.js, because the viewer's controls
// need this before the 3D scene has loaded.

// ─── Growth ──────────────────────────────────────────────────────────────────

export const YEARS = [1, 5, 15] as const;
export type Year = (typeof YEARS)[number];

type Growth = {
  /** Width and height of the new plants, as shares of their size at year 15. */
  fast: [width: number, height: number];
  slow: [width: number, height: number];
  /** How far the slope has turned from rough grass to heath, 0 to 1. */
  cover: number;
};

/**
 * Estimates, not nursery data. What they rest on:
 *   Full size, and which plants are fast or slow: Surf Coast Shire's planting guide for urban coastal
 *   areas, July 2003. Coast Saltbush is listed as fast growing (1-2 m) and Coast Beard Heath as slow (2-4 m).
 *   Width ahead of height: heath at Anglesea had 74% of its shrub cover back three years after a fire,
 *   but 46% of its height (Wark and others, 1987). New planting has no old roots to grow from, so it is slower.
 * The guide gives no sizes by year. Ask a local nursery before relying on them.
 */
export const GROWTH: Record<Year, Growth> = {
  1: { fast: [0.3, 0.28], slow: [0.2, 0.2], cover: 0.08 },
  5: { fast: [0.85, 0.75], slow: [0.55, 0.45], cover: 0.6 },
  15: { fast: [1, 1], slow: [1, 1], cover: 1 },
};

// ─── Sun ─────────────────────────────────────────────────────────────────────

const RAD = Math.PI / 180;
const BELLS_BEACH = { latitude: -38.37, longitude: 144.28 };
/** Compass direction from the clifftop out to sea, which is -Z in the scene. The real beach faces south-east. */
export const SEAWARD = 135;

/** Day of the year, and hours ahead of UTC (Victoria changes its clocks for summer). */
export const DATES = [
  { id: "winter", label: "21 June", day: 172, utc: 10 },
  { id: "spring", label: "22 September", day: 265, utc: 10 },
  { id: "summer", label: "21 December", day: 355, utc: 11 },
] as const;
export type DateId = (typeof DATES)[number]["id"];
export type SunAt = { date: DateId; hour: number };
export const FIRST_SUN: SunAt = { date: "winter", hour: 10 };

/** Where the sun is, in the scene's axes, and its height in degrees. Uses NOAA's formulas. */
export function sunAt({ date, hour }: SunAt) {
  const { day, utc } = DATES.find((each) => each.id === date)!;
  const g = ((2 * Math.PI) / 365) * (day - 1 + (hour - 12) / 24);
  const minutes = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const declination = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const angle = (hour + minutes / 60 + BELLS_BEACH.longitude / 15 - utc - 12) * 15 * RAD;
  const latitude = BELLS_BEACH.latitude * RAD;
  const east = -Math.cos(declination) * Math.sin(angle);
  const north = Math.sin(declination) * Math.cos(latitude) - Math.cos(declination) * Math.sin(latitude) * Math.cos(angle);
  const up = Math.sin(latitude) * Math.sin(declination) + Math.cos(latitude) * Math.cos(declination) * Math.cos(angle);
  const turned = Math.atan2(east, north) - SEAWARD * RAD;
  const flat = Math.hypot(east, north);
  return { direction: [Math.sin(turned) * flat, up, -Math.cos(turned) * flat] as [number, number, number], height: Math.asin(up) / RAD };
}

/** Sunrise and sunset, and the quarter hours when the sun is at least 5 degrees up. */
export function daylight(date: DateId) {
  const crossing = (from: number, to: number, height: number) => {
    let [a, b] = [from, to];
    const rising = sunAt({ date, hour: to }).height > height;
    for (let i = 0; i < 20; i++) {
      const middle = (a + b) / 2;
      if (sunAt({ date, hour: middle }).height > height === rising) b = middle;
      else a = middle;
    }
    return a;
  };
  return {
    sunrise: crossing(3, 12.5, -0.833),
    sunset: crossing(12.5, 23, -0.833),
    first: Math.ceil(crossing(3, 12.5, 5) * 4) / 4,
    last: Math.floor(crossing(12.5, 23, 5) * 4) / 4,
  };
}

export function clockTime(hour: number) {
  const minutes = Math.round(hour * 60);
  const h = Math.floor(minutes / 60);
  return `${h > 12 ? h - 12 : h}:${String(minutes % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
