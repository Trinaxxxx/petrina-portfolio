// Server-only: resolves which Alpha Planes GLB exports exist in
// public/models/alpha-planes/. Pages call this at build time and pass the result
// to the viewer, so dropping a correctly named file into that folder swaps the
// matching stand-in for the real model with no code change. A missing file
// keeps its stand-in.
//
//   rack-heavy-lod0.glb   Revit model, near detail (before)
//   rack-heavy-lod1.glb   Revit model, mid detail
//   rack-heavy-lod2.glb   Revit model, far detail
//   rack-alpha.glb        the Alpha Planes asset (after); it has no LODs
//
// In the alpha file, name the plane meshes (or their parent objects) Top, Side,
// Middle and Front so the explode view can move them apart.

import fs from "node:fs";
import path from "node:path";
import type { AlphaPlanesModelUrls } from "@/components/alpha-viewer/types";

const DIR = "models/alpha-planes";

function url(file: string): string | null {
  const onDisk = path.join(process.cwd(), "public", DIR, file);
  return fs.existsSync(onDisk) ? `/${DIR}/${file}` : null;
}

export function getAlphaPlanesModelUrls(): AlphaPlanesModelUrls {
  return {
    heavy: [url("rack-heavy-lod0.glb"), url("rack-heavy-lod1.glb"), url("rack-heavy-lod2.glb")],
    alpha: url("rack-alpha.glb"),
  };
}
