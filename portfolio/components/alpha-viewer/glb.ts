// Loads a Blender/Revit GLB export into a UnitModel. Draco, KTX2 and meshopt
// compressed files all work; their decoders are self-hosted under /decoders/
// to satisfy the site's CSP.

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { PartName } from "./types";
import { type UnitLabel, type UnitModel, padBounds, setExplodeDir, triangleCount, withExplode } from "./unit-model";

let loader: GLTFLoader | null = null;
let ktx2: KTX2Loader | null = null;

function getLoader(renderer: THREE.WebGLRenderer): GLTFLoader {
  if (loader) return loader;
  const draco = new DRACOLoader().setDecoderPath("/decoders/draco/");
  ktx2 = new KTX2Loader().setTranscoderPath("/decoders/basis/").detectSupport(renderer);
  loader = new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/** Releases the shared decoder workers. Call when the last viewer closes. */
export function disposeGlbLoaders(): void {
  loader?.dracoLoader?.dispose();
  ktx2?.dispose();
  loader = null;
  ktx2 = null;
}

type Tag = PartName | "Back";

/** Finds Top / Side / Middle / Front (or Back) in the mesh or parent names. */
function tagOf(obj: THREE.Object3D): Tag | null {
  for (let o: THREE.Object3D | null = obj; o; o = o.parent) {
    const m = /^(top|side|middle|mid|front|back)/i.exec(o.name.trim());
    if (m) {
      const k = m[1].toLowerCase();
      return k === "mid" ? "Middle" : ((k[0].toUpperCase() + k.slice(1)) as Tag);
    }
  }
  return null;
}

export async function loadGlbUnit(
  url: string,
  renderer: THREE.WebGLRenderer,
  opts: { explodable: boolean },
): Promise<UnitModel> {
  const gltf = await getLoader(renderer).loadAsync(url);
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  if (!meshes.length) throw new Error(`${url} has no meshes`);

  // Sit the unit on the floor, centred on x/z, whatever the export's origin.
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  const offset = new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z);
  const size = box.getSize(new THREE.Vector3());
  const explodeDistance = 0.6 * Math.max(size.x, size.z);
  const explodeUniform = { value: 0 };

  const pieces: UnitModel["pieces"] = [];
  const partBoxes = new Map<string, { box: THREE.Box3; dir: THREE.Vector3; name: PartName }>();
  let anyDir = false;

  for (const mesh of meshes) {
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(offset, mesh.matrixWorld));
    geometry.computeBoundingBox();
    // Unpadded bounds: label anchors must sit on the part, not on the culling
    // bounds that padBounds() grows below for the explode.
    const partBox = geometry.boundingBox!.clone();
    const c = partBox.getCenter(new THREE.Vector3());

    const tag = tagOf(mesh);
    const dir = new THREE.Vector3();
    let name: PartName | null = null;
    if (tag === "Top") { dir.set(0, 1, 0); name = "Top"; }
    else if (tag === "Side") { dir.set(Math.sign(c.x) || 1, 0, 0); name = "Side"; }
    else if (tag === "Front") { dir.set(0, 0, Math.sign(c.z) || 1); name = "Front"; }
    else if (tag === "Back") { dir.set(0, 0, -1); }
    else if (tag === "Middle") { name = "Middle"; }
    if (dir.lengthSq() > 0) anyDir = true;

    const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    let material: THREE.Material = source;
    if (opts.explodable) {
      setExplodeDir(geometry, dir);
      material = withExplode(source, explodeUniform);
    }
    padBounds(geometry, opts.explodable ? explodeDistance : 0);
    pieces.push({ geometry, material });

    // One label per part; for Side and Front keep the +x / +z face.
    if (name && (name === "Top" || name === "Middle" || dir.x > 0 || dir.z > 0)) {
      const entry = partBoxes.get(name) ?? { box: new THREE.Box3(), dir, name };
      entry.box.union(partBox);
      partBoxes.set(name, entry);
    }
  }

  const labels: UnitLabel[] = [...partBoxes.values()].map(({ box: b, dir, name }) => {
    const anchor = b.getCenter(new THREE.Vector3());
    if (name === "Top") anchor.y = b.max.y;
    if (name === "Side") anchor.x = b.max.x;
    if (name === "Front") anchor.z = b.max.z;
    return { name, anchor, dir };
  });

  return {
    pieces,
    labels,
    size,
    trianglesPerUnit: pieces.reduce((n, p) => n + triangleCount(p.geometry), 0),
    explodable: opts.explodable && anyDir,
    explodeDistance,
    explodeUniform,
  };
}
