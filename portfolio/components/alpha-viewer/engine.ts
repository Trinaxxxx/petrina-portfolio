// Alpha Planes viewer engine: plain three.js, loaded on demand by the React
// shell. Renders only when something changes (orbit, explode, state), so an
// idle viewer costs nothing, and stops entirely while scrolled out of view.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { AlphaPlanesModelUrls, Lod, PartName, Variant, ViewerState, ViewerStats } from "./types";
import { type UnitModel, disposeModel } from "./unit-model";
import { STAND_IN_ATLAS, buildAlphaStandIn, buildDetailedStandIn } from "./standins";

type Entry = { model: UnitModel; group: THREE.Group; meshes: THREE.InstancedMesh[] };

export type EngineOptions = {
  container: HTMLElement;
  models: AlphaPlanesModelUrls;
  /** Instance capacity; the stress test never asks for more than this. */
  maxCount: number;
  labelEls?: Partial<Record<PartName, HTMLElement | null>>;
  onStats: (s: ViewerStats) => void;
  onLoading: (loading: boolean) => void;
  onError: (message: string) => void;
};

const VIEW_DIR = new THREE.Vector3(0.95, 0.62, 1.35).normalize();
const BG = 0x181d29; // --pk-bg2

export class AlphaViewerEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(35, 1, 0.01, 1000);
  private controls: OrbitControls;
  private floor: THREE.Mesh;
  /** Floor and grid; rendered in their own pass so the HUD counts only the asset. */
  private furniture = new THREE.Group();
  private assets = new THREE.Group();
  private grid: THREE.GridHelper | null = null;
  private atlas: THREE.Texture | null = null;
  private entries = new Map<string, Entry>();
  private current: Entry | null = null;
  private state: ViewerState | null = null;
  private dirty = true;
  private visible = true;
  private explodeT = 0;
  private explodeTarget = 0;
  private lastTick = 0;
  private lastStats = "";
  private loadToken = 0;
  /** Footprint the camera was last framed for (size + explode reach). */
  private framedFor: THREE.Vector4 | null = null;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private disposed = false;

  constructor(private opts: EngineOptions) {
    const { container } = opts;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(BG);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0xdfe6ef, 0x1a1d26, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 5, 4);
    const rim = new THREE.DirectionalLight(0xb9d0c7, 1.1); // --pk-accent rim
    rim.position.set(-4, 3, -3);
    this.scene.add(key, rim);

    this.floor = new THREE.Mesh(
      new THREE.CircleGeometry(1, 64),
      new THREE.MeshStandardMaterial({ color: 0x1d2230, roughness: 0.95, metalness: 0 }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.001;
    this.furniture.add(this.floor);
    this.scene.add(this.furniture, this.assets);
    this.renderer.info.autoReset = false;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.reducedMotion;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495; // stay above the floor
    this.controls.addEventListener("change", () => (this.dirty = true));

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      if (this.visible) this.dirty = true;
    });
    this.io.observe(container);
    this.resize();

    this.renderer.setAnimationLoop((t) => this.tick(t));
  }

  /** Applies a full viewer state. Loads models on first use. */
  async setState(next: ViewerState): Promise<void> {
    const prev = this.state;
    this.state = next;
    const key = this.keyOf(next.variant, next.lod);
    const token = ++this.loadToken;

    let entry = this.entries.get(key);
    if (!entry) {
      this.opts.onLoading(true);
      try {
        entry = await this.build(next.variant, next.lod);
      } catch (err) {
        if (token === this.loadToken) this.opts.onError(err instanceof Error ? err.message : String(err));
        return;
      } finally {
        if (token === this.loadToken) this.opts.onLoading(false);
      }
      if (this.disposed) return disposeModel(entry.model);
      this.entries.set(key, entry);
    }
    if (token !== this.loadToken) return; // a newer state won the race

    const swapped = this.current !== entry;
    if (this.current && swapped) this.current.group.visible = false;
    this.current = entry;
    entry.group.visible = true;

    const countChanged = !prev || prev.count !== next.count || swapped;
    if (countChanged) this.layout(entry, next.count);
    // Reframe when the count changes, or when a swap brings a model of a
    // different size (e.g. a GLB export beside a stand-in). Same-size swaps keep
    // the visitor's camera so before/after compares from one angle.
    if (!prev || prev.count !== next.count || (swapped && this.sizeChanged(entry))) this.frame(entry, next.count);

    this.explodeTarget = next.exploded && entry.model.explodable ? 1 : 0;
    if (this.reducedMotion) this.explodeT = this.explodeTarget;
    if (swapped) this.applyExplode();
    this.dirty = true;
  }

  resetView(): void {
    if (this.current && this.state) this.frame(this.current, this.state.count);
  }

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    this.io.disconnect();
    this.controls.dispose();
    for (const e of this.entries.values()) {
      e.meshes.forEach((m) => m.dispose());
      disposeModel(e.model);
    }
    this.entries.clear();
    this.atlas?.dispose();
    this.scene.environment?.dispose();
    this.floor.geometry.dispose();
    (this.floor.material as THREE.Material).dispose();
    this.grid?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ── Internals ───────────────────────────────────────────────────────────────

  private keyOf(variant: Variant, lod: Lod): string {
    return variant === "heavy" ? `heavy-${lod}` : "alpha";
  }

  private async build(variant: Variant, lod: Lod): Promise<Entry> {
    const url = variant === "heavy" ? this.opts.models.heavy[lod] : this.opts.models.alpha;
    let model: UnitModel;
    if (url) {
      const { loadGlbUnit } = await import("./glb");
      model = await loadGlbUnit(url, this.renderer, { explodable: variant === "alpha" });
    } else if (variant === "heavy") {
      model = buildDetailedStandIn(lod);
    } else {
      model = buildAlphaStandIn(await this.loadAtlas());
    }

    const group = new THREE.Group();
    group.visible = false;
    const meshes = model.pieces.map((p) => {
      const m = new THREE.InstancedMesh(p.geometry, p.material, this.opts.maxCount);
      m.count = 0;
      group.add(m);
      return m;
    });
    this.assets.add(group);
    return { model, group, meshes };
  }

  private async loadAtlas(): Promise<THREE.Texture> {
    if (this.atlas) return this.atlas;
    const tex = await new THREE.TextureLoader().loadAsync(STAND_IN_ATLAS);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.atlas = tex;
    return tex;
  }

  /**
   * Lays units out as a warehouse floor: back-to-back pairs of rows with an
   * aisle between pairs, every second row turned to face its aisle.
   */
  private layout(entry: Entry, count: number): void {
    const { x: w, z: d } = entry.model.size;
    const colPitch = w * 1.04;
    const pairPitch = d * 2 + d * 0.05 + d * 1.5;
    const cols = Math.min(count, Math.max(1, Math.ceil(Math.sqrt((count * (pairPitch / 2)) / colPitch))));
    const rows = Math.ceil(count / cols);

    const m = new THREE.Matrix4();
    const turn = new THREE.Matrix4().makeRotationY(Math.PI);
    const xs = (cols - 1) * colPitch;
    const pairs = Math.ceil(rows / 2);
    const zs = (pairs - 1) * pairPitch + (rows > 1 ? d * 1.05 : 0);

    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const pair = Math.floor(row / 2);
      const back = row % 2 === 1;
      const x = col * colPitch - xs / 2;
      const z = pair * pairPitch + (back ? d * 1.05 : 0) - zs / 2;
      m.makeTranslation(x, 0, -z);
      if (back) m.multiply(turn);
      for (const mesh of entry.meshes) mesh.setMatrixAt(i, m);
    }
    for (const mesh of entry.meshes) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox();
    }

    // Floor and grid sized to the layout.
    const radius = Math.hypot(xs + w, zs + d) / 2 + Math.max(w, d) * 1.5;
    this.floor.scale.setScalar(radius * 1.6);
    this.grid?.dispose();
    if (this.grid) this.furniture.remove(this.grid);
    const cell = Math.max(w, d) / 2;
    const divisions = Math.min(400, Math.ceil((radius * 2.4) / cell));
    this.grid = new THREE.GridHelper(divisions * cell, divisions, 0x2c3447, 0x232a3a);
    this.furniture.add(this.grid);
  }

  /** Points the camera at the whole layout from a fixed three-quarter view. */
  private frame(entry: Entry, count: number): void {
    const s = entry.model.size;
    // One unit: frame the rack itself (its bounds are padded for the explode).
    // Many: frame the laid-out floor.
    const e = count === 1 ? this.headroom(entry) * 0.85 : 0;
    const box = new THREE.Box3(new THREE.Vector3(-s.x / 2 - e, 0, -s.z / 2 - e), new THREE.Vector3(s.x / 2 + e, s.y + e, s.z / 2 + e));
    if (count > 1) {
      for (const mesh of entry.meshes) {
        if (mesh.boundingBox) box.union(mesh.boundingBox);
      }
    }
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const target = sphere.center.clone();
    target.y = count === 1 ? s.y * 0.55 : s.y * 0.3;

    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * this.camera.aspect));
    const pad = count === 1 ? 0.92 : 0.9;
    const dist = (sphere.radius * pad) / Math.sin(fit / 2);

    this.camera.position.copy(target).addScaledVector(VIEW_DIR, dist);
    this.camera.near = Math.max(0.01, dist / 200);
    this.camera.far = dist * 20;
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(target);
    this.controls.minDistance = Math.max(s.x, s.y) * 0.6;
    this.controls.maxDistance = dist * 3;
    this.controls.update();
    this.framedFor = this.footprint(entry);
    this.dirty = true;
  }

  /**
   * Room around a single unit: the explode reach, or the same proportion for a
   * model that can't explode, so swapping models keeps one framing.
   */
  private headroom(entry: Entry): number {
    const { x, z } = entry.model.size;
    return entry.model.explodable ? entry.model.explodeDistance : 0.6 * Math.max(x, z);
  }

  private footprint(entry: Entry): THREE.Vector4 {
    const { x, y, z } = entry.model.size;
    return new THREE.Vector4(x, y, z, this.headroom(entry));
  }

  private sizeChanged(entry: Entry): boolean {
    if (!this.framedFor) return true;
    const a = this.footprint(entry);
    const b = this.framedFor;
    const rel = (p: number, q: number) => Math.abs(p - q) / Math.max(p, q, 1e-6);
    return rel(a.x, b.x) > 0.05 || rel(a.y, b.y) > 0.05 || rel(a.z, b.z) > 0.05 || rel(a.w, b.w) > 0.05;
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.opts.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private applyExplode(): void {
    const e = this.current;
    if (!e) return;
    const t = this.explodeT;
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    e.model.explodeUniform.value = eased * e.model.explodeDistance;
  }

  private tick(now: number): void {
    const dt = this.lastTick ? Math.min(0.1, (now - this.lastTick) / 1000) : 0;
    this.lastTick = now;
    if (!this.visible) return;

    if (this.explodeT !== this.explodeTarget) {
      const step = dt / 0.6;
      this.explodeT = this.explodeTarget > this.explodeT
        ? Math.min(this.explodeTarget, this.explodeT + step)
        : Math.max(this.explodeTarget, this.explodeT - step);
      this.applyExplode();
      this.dirty = true;
    }

    this.controls.update(); // advances damping; fires "change" while moving
    if (!this.dirty) return;
    this.dirty = false;

    // Pass 1: floor and grid. Pass 2: the asset alone, depth-tested against the
    // floor, with renderer.info reset in between so it measures only the asset.
    const r = this.renderer;
    this.assets.visible = false;
    this.furniture.visible = true;
    r.autoClear = true;
    r.render(this.scene, this.camera);
    r.info.reset();
    this.assets.visible = true;
    this.furniture.visible = false;
    r.autoClear = false;
    r.render(this.scene, this.camera);
    this.furniture.visible = true;
    this.placeLabels();
    this.reportStats();
  }

  private placeLabels(): void {
    const els = this.opts.labelEls;
    if (!els) return;
    const e = this.current;
    const show = !!e && e.model.explodable && this.state?.count === 1 && this.explodeT > 0.35;
    const opacity = show ? Math.min(1, (this.explodeT - 0.35) / 0.4) : 0;
    const { clientWidth: w, clientHeight: h } = this.opts.container;
    const p = new THREE.Vector3();
    for (const name of ["Top", "Side", "Middle", "Front"] as PartName[]) {
      const el = els[name];
      if (!el) continue;
      const label = show ? e!.model.labels.find((l) => l.name === name) : undefined;
      if (!label) {
        el.style.opacity = "0";
        continue;
      }
      p.copy(label.anchor).addScaledVector(label.dir, e!.model.explodeUniform.value).project(this.camera);
      el.style.opacity = String(opacity);
      el.style.transform = `translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h}px) translate(-50%, -50%)`;
    }
  }

  private reportStats(): void {
    const e = this.current;
    if (!e) return;
    const { triangles, calls } = this.renderer.info.render;
    const s: ViewerStats = {
      triangles,
      trianglesPerUnit: e.model.trianglesPerUnit,
      drawCalls: calls,
      explodable: e.model.explodable,
    };
    const k = `${s.triangles}|${s.trianglesPerUnit}|${s.drawCalls}|${s.explodable}`;
    if (k !== this.lastStats) {
      this.lastStats = k;
      this.opts.onStats(s);
    }
  }
}
