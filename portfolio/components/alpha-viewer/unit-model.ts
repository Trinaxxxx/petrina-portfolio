// One rack unit, ready to instance. Stand-ins and GLB exports both end up in
// this shape, so the engine never needs to know where a model came from.

import * as THREE from "three";
import type { PartName } from "./types";

export type UnitPiece = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
};

export type UnitLabel = {
  name: PartName;
  /** Where the label sits with the model assembled, in unit space. */
  anchor: THREE.Vector3;
  /** Unit direction the part travels when exploded (zero for Middle). */
  dir: THREE.Vector3;
};

export type UnitModel = {
  pieces: UnitPiece[];
  labels: UnitLabel[];
  /** Bounding size of one unit, metres. The unit sits on y = 0, centred on x/z. */
  size: THREE.Vector3;
  trianglesPerUnit: number;
  /** True when every piece carries an aExplode attribute and patched material. */
  explodable: boolean;
  /** How far, in metres, a part travels at full explode. */
  explodeDistance: number;
  /** Shared by every patched material of this model; the engine animates it. */
  explodeUniform: { value: number };
};

export function triangleCount(geometry: THREE.BufferGeometry): number {
  const index = geometry.getIndex();
  return Math.round((index ? index.count : geometry.getAttribute("position").count) / 3);
}

/** Gives a geometry a constant per-vertex explode direction. */
export function setExplodeDir(geometry: THREE.BufferGeometry, dir: THREE.Vector3): void {
  const n = geometry.getAttribute("position").count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    data[i * 3] = dir.x;
    data[i * 3 + 1] = dir.y;
    data[i * 3 + 2] = dir.z;
  }
  geometry.setAttribute("aExplode", new THREE.BufferAttribute(data, 3));
}

/**
 * Clones a material and offsets each vertex by aExplode * uExplode in the
 * vertex shader, before the instance matrix is applied. One uniform drives
 * every instance, so exploding 1,000 racks costs nothing extra on the CPU.
 */
export function withExplode<T extends THREE.Material>(material: T, uniform: { value: number }): T {
  const m = material.clone() as T;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uExplode = uniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aExplode;\nuniform float uExplode;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += aExplode * uExplode;");
  };
  m.customProgramCacheKey = () => "alpha-planes-explode";
  return m;
}

/** Grows a geometry's bounds so frustum culling still sees exploded parts. */
export function padBounds(geometry: THREE.BufferGeometry, pad: number): void {
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  if (pad > 0) {
    geometry.boundingBox!.expandByScalar(pad);
    geometry.boundingSphere!.radius += pad;
  }
}

export function disposeModel(model: UnitModel): void {
  for (const p of model.pieces) {
    p.geometry.dispose();
    for (const v of Object.values(p.material)) {
      if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose();
    }
    p.material.dispose();
  }
}
