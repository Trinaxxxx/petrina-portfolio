// Camera positions and landscape overlays. Kept free of Three.js, because the
// viewer's buttons and legends need this before the 3D scene has loaded.

type Vec = [x: number, y: number, z: number];

export type ViewpointId = "clifftop" | "landing" | "beach" | "side" | "aerial";

export type Viewpoint = {
  id: ViewpointId;
  label: string;
  eye: Vec;
  target: Vec;
  /** How far the visitor can turn, tilt (radians from straight down) and zoom from here. */
  turn: number;
  tilt: [least: number, most: number];
  zoom: [closest: number, furthest: number];
};

export const VIEWPOINTS: Viewpoint[] = [
  {
    id: "clifftop", label: "Clifftop",
    eye: [-0.07, 15.1, 5.85], target: [2.4, 11, -14.6],
    turn: 1.15, tilt: [0.7, 1.5], zoom: [0.45, 1.15],
  },
  {
    id: "landing", label: "Landing",
    eye: [0.8, 10.45, -7.3], target: [6, 6.4, -27],
    turn: 1.1, tilt: [0.8, 1.52], zoom: [0.5, 1.2],
  },
  {
    id: "beach", label: "Beach",
    eye: [15.5, 2.3, -36.5], target: [2.8, 6.2, -14],
    turn: 0.75, tilt: [1.1, 1.78], zoom: [0.45, 1.1],
  },
  {
    id: "side", label: "Side",
    eye: [-15.5, 18.4, -2.2], target: [2.4, 9.6, -15.5],
    turn: 0.9, tilt: [0.6, 1.5], zoom: [0.45, 1.3],
  },
  {
    id: "aerial", label: "Aerial",
    // Right of centre, so the stairs fall on the proposed side of the divider and above the buttons.
    eye: [-3, 94, -2.2], target: [-3, 4, -4],
    turn: 1.2, tilt: [0.02, 1], zoom: [0.35, 1],
  },
];

export type OverlayId = "none" | "types" | "slope" | "elevation" | "access";

/** Colours are exactly what appears on screen, so the legend always matches. */
export const TYPE_COLOURS = {
  grass: "#d3cb6b",
  heath: "#4e9150",
  rock: "#9a8878",
  cliff: "#b9552f",
  sand: "#f3dfae",
  surf: "#a5d8df",
  water: "#3d7ea8",
  stairs: "#d42a72",
};
export const SLOPE_COLOURS = ["#f6f0c4", "#f3c75a", "#e6853a", "#c43f3c", "#6c1f4c"];
/** Upper limit of each slope class but the last, as rise over run. */
export const SLOPE_LIMITS = [1 / 20, 1 / 8, 1 / 3, 1];
export const ELEVATION_COLOURS = ["#2f7377", "#86b36c", "#e8d98b", "#cb8b4b", "#8a4a31"];
export const ELEVATION_STEP = 5; // metres between those colours
export const ACCESS_COLOURS = { easy: "#7dbf7c", steep: "#f3c75a", scramble: "#c43f3c", route: "#d42a72", landing: "#ffffff" };
export const ACCESS_LIMITS = [1 / 8, 1 / 2];

type Key = { colour: string; label: string };
export const OVERLAYS: { id: OverlayId; label: string; key: Key[]; note?: string }[] = [
  { id: "none", label: "None", key: [] },
  {
    id: "types", label: "Types",
    key: [
      { colour: TYPE_COLOURS.grass, label: "Rough grass" },
      { colour: TYPE_COLOURS.heath, label: "Coastal heath" },
      { colour: TYPE_COLOURS.rock, label: "Rock" },
      { colour: TYPE_COLOURS.cliff, label: "Cliff" },
      { colour: TYPE_COLOURS.sand, label: "Sand" },
      { colour: TYPE_COLOURS.surf, label: "Surf zone" },
      { colour: TYPE_COLOURS.water, label: "Open water" },
      { colour: TYPE_COLOURS.stairs, label: "Stairs" },
    ],
  },
  {
    id: "slope", label: "Slope",
    key: ["Under 1:20", "1:20 to 1:8", "1:8 to 1:3", "1:3 to 1:1", "Over 1:1"].map((label, i) => ({
      colour: SLOPE_COLOURS[i],
      label,
    })),
  },
  {
    id: "elevation", label: "Elevation",
    key: ELEVATION_COLOURS.map((colour, i) => ({
      colour,
      label: i === ELEVATION_COLOURS.length - 1 ? `${i * ELEVATION_STEP} m and up` : `${i * ELEVATION_STEP} m`,
    })),
    note: "Contours every 1 m, heavier every 5 m.",
  },
  {
    id: "access", label: "Access",
    key: [
      { colour: ACCESS_COLOURS.route, label: "Stair route" },
      { colour: ACCESS_COLOURS.landing, label: "Landing" },
      { colour: ACCESS_COLOURS.easy, label: "Gentle, under 1:8" },
      { colour: ACCESS_COLOURS.steep, label: "Steep, 1:8 to 1:2" },
      { colour: ACCESS_COLOURS.scramble, label: "Scramble, over 1:2" },
    ],
  },
];
