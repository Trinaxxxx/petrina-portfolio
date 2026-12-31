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
    eye: [-0.45, 15.1, 4.2], target: [-0.6, 10.2, -14.6],
    turn: 1.15, tilt: [0.7, 1.5], zoom: [0.45, 1.15],
  },
  {
    id: "landing", label: "Landing",
    eye: [0, 11.6, -4.9], target: [4, 6.8, -22],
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
    // Close in and tilted, so the slope reads. Left of the stairs, so they fall on the proposed side of the divider.
    eye: [-5, 56, 37], target: [-2, 6, 2],
    turn: 1.2, tilt: [0.02, 1], zoom: [0.4, 1.35],
  },
];

/** Most labels the aerial view shows at once. places.ts holds the labels themselves. */
export const MAX_PLACES = 5;
/** What each label says and where it sits, as shares of the width and height, or null while hidden. */
export type PlacesOnScreen = ({ text: string; across: number; down: number } | null)[];

export type OverlayId = "none" | "types" | "slope" | "elevation" | "access";

/** Colours are exactly what appears on screen, so the legend always matches. */
export const TYPE_COLOURS = {
  grass: "#d3cb6b",
  heath: "#3f7a4a",
  planting: "#93c46c",
  rock: "#9a8878",
  cliff: "#b9552f",
  sand: "#f3dfae",
  sea: "#6fb1cf",
  path: "#3a3340",
  stairs: "#d42a72",
};
export const SLOPE_COLOURS = ["#f6f0c4", "#f3c75a", "#e6853a", "#c43f3c", "#6c1f4c"];
/** Upper limit of each slope class but the last, as rise over run. */
export const SLOPE_LIMITS = [1 / 20, 1 / 8, 1 / 3, 1];
export const ELEVATION_COLOURS = ["#2f7377", "#86b36c", "#e8d98b", "#cb8b4b", "#8a4a31"];
export const ELEVATION_STEP = 4; // metres between those colours
export const ACCESS_COLOURS = { easy: "#a9d3a0", steep: "#efcf7e", scramble: "#cf6a58", path: "#3a3340", route: "#d42a72", landing: "#ffffff" };
export const ACCESS_LIMITS = [1 / 8, 1 / 2];

type Key = { colour: string; label: string };
export const OVERLAYS: { id: OverlayId; label: string; key: Key[]; note?: string }[] = [
  { id: "none", label: "None", key: [] },
  {
    id: "types", label: "Types",
    key: [
      { colour: TYPE_COLOURS.grass, label: "Rough grass" },
      { colour: TYPE_COLOURS.heath, label: "Existing heath" },
      { colour: TYPE_COLOURS.planting, label: "New planting" },
      { colour: TYPE_COLOURS.rock, label: "Rock" },
      { colour: TYPE_COLOURS.cliff, label: "Cliff" },
      { colour: TYPE_COLOURS.sand, label: "Sand" },
      { colour: TYPE_COLOURS.sea, label: "Sea" },
      { colour: TYPE_COLOURS.path, label: "Footpath" },
      { colour: TYPE_COLOURS.stairs, label: "Stairs" },
    ],
  },
  {
    id: "slope", label: "Slope",
    key: ["Under 1:20", "1:20 to 1:8", "1:8 to 1:3", "1:3 to 1:1", "Over 1:1"].map((label, i) => ({
      colour: SLOPE_COLOURS[i],
      label,
    })),
    note: "Arrows point downhill.",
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
      { colour: ACCESS_COLOURS.path, label: "Footpath" },
      { colour: ACCESS_COLOURS.route, label: "New stairs" },
      { colour: ACCESS_COLOURS.landing, label: "Landing" },
      { colour: ACCESS_COLOURS.easy, label: "Ground under 1:8" },
      { colour: ACCESS_COLOURS.steep, label: "1:8 to 1:2" },
      { colour: ACCESS_COLOURS.scramble, label: "Scramble, over 1:2" },
    ],
    note: "The footpath is step-free. The new stairs are not.",
  },
];
