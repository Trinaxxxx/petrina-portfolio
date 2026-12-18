// Shared, three-free types for the Alpha Planes viewer. Kept separate from the
// engine so the page bundle never pulls in three.js until the viewer launches.

export type Variant = "heavy" | "alpha";
export type Lod = 0 | 1 | 2;
export type PartName = "Top" | "Side" | "Middle" | "Front";

export type AlphaPlanesModelUrls = {
  /** Revit model, LOD0 (near) to LOD2 (far). */
  heavy: [string | null, string | null, string | null];
  /** Alpha Planes asset: one model, no LODs. */
  alpha: string | null;
};

export type ViewerStats = {
  /** Triangles drawn in the last frame, across every visible instance. */
  triangles: number;
  /** Triangles in a single unit of the current model (and LOD, for Revit). */
  trianglesPerUnit: number;
  /** Draw calls in the last frame. */
  drawCalls: number;
  /** Whether the current model has named parts the explode view can move. */
  explodable: boolean;
};

export type ViewerState = {
  variant: Variant;
  lod: Lod;
  count: number;
  exploded: boolean;
};

export const UNIT_COUNTS = [1, 10, 100, 500, 1000] as const;

/** Most units of the detailed model a phone or small tablet is asked to draw. */
export const HEAVY_MOBILE_CAP = 100;
