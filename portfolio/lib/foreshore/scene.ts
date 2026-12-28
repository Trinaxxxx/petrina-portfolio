// Real-time before and after of a coastal footbridge (plain Three.js, no React).
//
// site.ts holds the design, shaders.ts the shader source, and this file builds
// and draws both. It is loaded on demand by components/ForeshoreViewer.tsx, so
// neither this nor Three.js is in the page's initial bundle.
//
// `three` is pinned to an exact version in package.json: patchMaterial() edits
// Three's built-in shader chunks by string, and throws if a chunk has moved.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  BACKGROUND_PALMS,
  CREEK_LEVEL,
  PROPOSED_PLANTS,
  RETAINED,
  buildBridge,
  buildExisting,
  builtOver,
  clamp,
  grassAt,
  groundColour,
  groundY,
  mix,
  smoothstep,
  survivingGrass,
  type Box,
  type Plant,
  type PlantKind,
  type View,
} from "./site";
import {
  SHADE_NEAR,
  SHADE_WIDE,
  SOFT_SHADOW,
  WIND,
  creekMaterial,
  roundNormals,
  seaMaterial,
  skyMaterial,
  sway,
} from "./shaders";

const ASSETS = "/models/foreshore/";
const SUN_HEIGHT = 20; // degrees above the horizon

export type ForeshoreScene = {
  /** Resolves once the plants have loaded and the first frame is drawn. */
  ready: Promise<void>;
  /** Share of the width, from the left, that shows the existing site: 0 to 1. */
  setSplit: (split: number) => void;
  /** Stops rendering and frees every GPU resource. Safe to call at any time. */
  dispose: () => void;
};

type PatchOptions = {
  /** Extra vertex shader declarations. */
  decl?: string;
  /** Replacement for the beginnormal_vertex chunk. */
  normal?: string;
  /** Vertex code that runs straight after begin_vertex. */
  vert?: string;
  /** How far foliage normals bend towards the plant's rounded shape, 0 to 1. */
  leaf?: number;
  /** Strength of sunlight glowing through leaves. */
  glow?: number;
  /** How strongly the baked soft shadow lands on this surface. */
  shade?: number;
};

type Caster = { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4; map: THREE.Texture | null };

export function createForeshoreScene(
  host: HTMLElement,
  { split: initialSplit = 0, onContextLost }: { split?: number; onContextLost?: () => void } = {},
): ForeshoreScene {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(pointer: coarse)").matches;

  // Starting quality. watchFrameRate() lowers it on devices that struggle.
  const MAX_BLADES = touch ? 26_000 : 44_000;
  const quality = {
    blades: MAX_BLADES,
    pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
  };

  // The canvas is opaque so soft leaf edges never show the page colour through.
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!context) throw new Error("WebGL 2 is not available in this browser");

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // drawn once per view, then reused
  canvas.style.cssText = "display:block;width:100%;height:100%";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 300);
  const fog = new THREE.Fog(0xffffff, 18, 105);
  scene.fog = fog;

  // Everything outside these two groups is common to both views.
  const groups: Record<View, THREE.Group> = {
    existing: new THREE.Group(),
    proposed: new THREE.Group(),
  };
  scene.add(groups.existing, groups.proposed);

  // Things that need freeing but are not reachable by walking the scene.
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T) => {
    disposables.push(item);
    return item;
  };

  // Seeded, so the site is identical on every visit.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Reused while placing instances.
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // ── Lights ────────────────────────────────────────────────────────────────
  const hemi = new THREE.HemisphereLight(0xffffff, 0x6b6238, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  const sunDir = new THREE.Vector3();
  const centre = new THREE.Vector3(0, 0, -1);
  sun.target.position.copy(centre);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 90,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);

  // ── Shared uniforms and material patch ────────────────────────────────────
  const blank = track(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1));
  blank.needsUpdate = true;
  const uniforms = {
    uT: { value: 0 },
    uWind: { value: reducedMotion ? 0 : 1 },
    uPlan: { value: 1 }, // 0 draws the existing site, 1 the proposal
    uShade: { value: blank as THREE.Texture },
    uShadeN: { value: blank as THREE.Texture },
    uSlope: { value: new THREE.Vector2() },
    uW: { value: 0.01 },
  };
  const skyUniforms = {
    sunD: { value: sunDir },
    lo: { value: new THREE.Color() },
    hi: { value: new THREE.Color() },
    sc: { value: new THREE.Color() },
    uT: uniforms.uT,
  };

  const lightsChunk = THREE.ShaderChunk.lights_fragment_begin.replace(
    "getDirectionalLightInfo( directionalLight, directLight );",
    "getDirectionalLightInfo( directionalLight, directLight );\n directLight.color*=gShade;",
  );

  /** Adds wind, soft shadows and leaf glow to a standard Lambert material. */
  function patchMaterial(
    material: THREE.MeshLambertMaterial,
    key: string,
    { decl = "", normal, vert = "", leaf, glow, shade = 1 }: PatchOptions = {},
  ) {
    material.customProgramCacheKey = () => key;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      const swap = (
        stage: "vertexShader" | "fragmentShader",
        chunk: string,
        code: string,
      ) => {
        if (!shader[stage].includes(chunk)) throw new Error(`Missing shader chunk ${chunk}`);
        shader[stage] = shader[stage].replace(chunk, code);
      };

      swap(
        "vertexShader",
        "#include <common>",
        `#include <common>
        ${WIND}
        varying vec3 vW,vSoft,vC;varying float vTip;uniform float uW,uPlan;
        ${decl}`,
      );
      if (normal) swap("vertexShader", "#include <beginnormal_vertex>", normal);
      swap(
        "vertexShader",
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vC=vec3(1.);vTip=1.;vSoft=vec3(0.,1.,0.);
        ${vert}`,
      );
      swap(
        "vertexShader",
        "#include <fog_vertex>",
        `#include <fog_vertex>
        vec4 w_=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        w_=instanceMatrix*w_;
        #endif
        vW=(modelMatrix*w_).xyz;`,
      );

      swap(
        "fragmentShader",
        "#include <common>",
        `#include <common>
        varying vec3 vW,vSoft,vC;varying float vTip;
        ${SOFT_SHADOW}`,
      );
      swap(
        "fragmentShader",
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb*=vC;`,
      );
      if (leaf) {
        swap(
          "fragmentShader",
          "#include <normal_fragment_begin>",
          `float faceDirection=gl_FrontFacing?1.:-1.;
          vec3 normal=normalize(vNormal)*faceDirection;
          normal=normalize(mix(normal,normalize((viewMatrix*vec4(vSoft,0.)).xyz),${leaf.toFixed(2)}));
          vec3 nonPerturbedNormal=normal;`,
        );
      }

      // Real shadows cover the middle of the site. Past 7.5 m the baked soft
      // shadow fades in.
      const softShadow = `
        float fade_=smoothstep(7.5,10.,length(vW.xz-vec2(0.,-1.)));
        if(fade_>0.)gShade=1.-.82*${shade.toFixed(2)}*softShadow(vW)*fade_;`;
      const leafGlow = `
        float back_=pow(saturate(dot(-geometryViewDir,directLight.direction)),2.5);
        reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*vec3(1.15,1.,.42)*back_*${(glow ?? 0).toFixed(2)}*vTip;`;
      swap(
        "fragmentShader",
        "#include <lights_fragment_begin>",
        `float gShade=1.;
        ${shade > 0 ? softShadow : ""}
        ${lightsChunk}
        ${glow ? leafGlow : ""}`,
      );
    };
    return material;
  }

  // ── Sky, sea and creek ────────────────────────────────────────────────────
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), skyMaterial(skyUniforms));
  scene.add(sky);

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 200), seaMaterial(skyUniforms));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.32, -113.2);
  scene.add(sea);

  function buildCreek() {
    const geometry = new THREE.PlaneGeometry(90, 17, 220, 68);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, CREEK_LEVEL, -4.7);
    const position = geometry.attributes.position;
    const depth = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) {
      depth[i] = CREEK_LEVEL - groundY(position.getX(i), position.getZ(i));
    }
    geometry.setAttribute("aDepth", new THREE.BufferAttribute(depth, 1));
    scene.add(new THREE.Mesh(geometry, creekMaterial({ ...skyUniforms, ...uniforms })));
  }
  buildCreek();

  // ── Ground ────────────────────────────────────────────────────────────────
  function paintTexture(
    width: number,
    height: number,
    paint: (g: CanvasRenderingContext2D) => void,
  ) {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const g = c.getContext("2d");
    if (!g) throw new Error("Canvas 2D is not available in this browser");
    paint(g);
    const texture = track(new THREE.CanvasTexture(c));
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  const grit = paintTexture(256, 256, (g) => {
    g.fillStyle = "#e2e2e2";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const v = Math.floor(170 + random() * 85);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(random() * 256, random() * 256, 1 + random() * 1.6, 1 + random() * 1.6);
    }
  });
  grit.repeat.set(60, 40);

  function buildGround() {
    const geometry = new THREE.PlaneGeometry(90, 52, 220, 160);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, 0, -2);
    const position = geometry.attributes.position;
    const existing = new Float32Array(position.count * 3);
    const proposed = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      position.setY(i, groundY(x, z));
      existing.set(groundColour(x, z, "existing"), i * 3);
      proposed.set(groundColour(x, z, "proposed"), i * 3);
    }
    geometry.setAttribute("aExisting", new THREE.BufferAttribute(existing, 3));
    geometry.setAttribute("aProposed", new THREE.BufferAttribute(proposed, 3));
    geometry.computeVertexNormals();
    const ground = new THREE.Mesh(
      geometry,
      patchMaterial(new THREE.MeshLambertMaterial({ map: grit }), "ground", {
        decl: "attribute vec3 aExisting,aProposed;",
        vert: "vC=mix(aExisting,aProposed,uPlan);",
      }),
    );
    ground.receiveShadow = true;
    scene.add(ground);
  }
  buildGround();

  // ── Structures ────────────────────────────────────────────────────────────
  const grain = paintTexture(256, 64, (g) => {
    g.fillStyle = "#cfc3b4";
    g.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 150; i++) {
      const red = Math.floor(60 + random() * 50);
      const green = Math.floor(45 + random() * 35);
      const blue = Math.floor(30 + random() * 20);
      g.fillStyle = `rgba(${red},${green},${blue},${0.05 + random() * 0.16})`;
      g.fillRect(random() * 256 - 60, random() * 64, 60 + random() * 200, 0.6 + random() * 1.3);
    }
  });
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const timber = patchMaterial(new THREE.MeshLambertMaterial({ map: grain }), "timber", {
    shade: 0.5,
  });
  // What each view throws onto the baked soft shadow map.
  const casters: Record<View, Caster[]> = { existing: [], proposed: [] };

  function addBoxes(boxes: Box[], view: View) {
    const mesh = new THREE.InstancedMesh(cube, timber, boxes.length);
    boxes.forEach(({ at, size, colour, rotate = [0, 0, 0] }, i) => {
      dummy.position.set(...at);
      dummy.scale.set(...size);
      dummy.rotation.set(...rotate);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint.setHex(colour).multiplyScalar(0.82 + random() * 0.36));
      casters[view].push({ geometry: cube, matrix: dummy.matrix.clone(), map: null });
    });
    mesh.castShadow = mesh.receiveShadow = true;
    groups[view].add(mesh);
  }
  addBoxes(buildExisting(random), "existing");
  addBoxes(buildBridge(random), "proposed");

  // ── Grass blades ──────────────────────────────────────────────────────────
  // A grid of tiles. Each has a detailed and a simple version that share the
  // same instances, so off-screen tiles are skipped and distant ones are cheap.
  const TILES = 7;
  const TILE_SIZE = 2.5;
  const FIELD = { left: -8.75, far: -9.4 };
  const inBladeField = (x: number, z: number) =>
    x > FIELD.left + 0.4 &&
    x < FIELD.left + TILES * TILE_SIZE - 0.4 &&
    z > FIELD.far + 0.4 &&
    z < FIELD.far + TILES * TILE_SIZE - 0.4;
  const PER_TILE = Math.ceil(MAX_BLADES / (TILES * TILES));
  const NEAR_BLADE = {
    position: [-1, 0, 0, 1, 0, 0, -0.9, 0.35, 0, 0.9, 0.35, 0, -0.6, 0.7, 0, 0.6, 0.7, 0, 0, 1, 0],
    index: [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6],
  };
  const FAR_BLADE = { position: [-1.1, 0, 0, 1.1, 0, 0, 0, 1, 0], index: [0, 1, 2] };

  // aA: x, z, facing angle, height.
  // aB: random value, lean, ground height, and height in the existing view as a
  // share of full height. Negative means the blade is cleared in the proposal.
  const bladeMaterial = (key: string, width: string) =>
    patchMaterial(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), key, {
      leaf: 0.72,
      glow: 0.62,
      decl: "attribute vec4 aA,aB;",
      normal: `vec2 s_=vec2(cos(aA.z),sin(aA.z));
        vec3 objectNormal=normalize(vec3(-s_.y+s_.x*position.x*.55,.25,s_.x+s_.y*position.x*.55));`,
      vert: `float t=position.y,h=aA.w*(aB.w<0.?-aB.w*(1.-uPlan):mix(aB.w,1.,uPlan));
        vec2 f_=vec2(-s_.y,s_.x);
        vec3 b_=vec3(f_.x,0.,f_.y)*aB.y+blow(aA.xy,aB.x)*.75;
        float k_=t*t*h,w_0=h>0.?uW*${width}:0.;
        transformed=vec3(
          aA.x+s_.x*position.x*w_0+b_.x*k_,
          aB.z+h*t*(1.-.22*dot(b_,b_)*t),
          aA.y+s_.y*position.x*w_0+b_.z*k_);
        float dry=smoothstep(mix(.35,.74,uPlan),mix(.8,.98,uPlan),aB.x),v_=fract(aB.x*17.);
        vec3 tip=mix(mix(vec3(.17,.25,.055),vec3(.27,.33,.09),v_),vec3(.50,.39,.18),dry);
        vC=mix(vec3(.035,.045,.014),tip,smoothstep(0.,.85,t))*(.8+.4*fract(aB.x*7.));vTip=t;`,
    });
  const nearMaterial = bladeMaterial("blade-near", "1.");
  const farMaterial = bladeMaterial("blade-far", "1.6");

  /** A plant's size today as a share of its proposed size. See aB above. */
  function shareToday(x: number, z: number) {
    const survives = random() < survivingGrass(x, z) ? 0.55 + random() * 0.3 : 0;
    return builtOver(x, z) ? -survives : survives;
  }

  type Tile = { centre: THREE.Vector3; near: THREE.Mesh; far: THREE.Mesh };
  const tiles: Tile[] = [];

  function buildTile(x0: number, z0: number): Tile {
    const a = new Float32Array(PER_TILE * 4);
    const b = new Float32Array(PER_TILE * 4);
    // Most blades grow in tussocks: x, z, radius, height.
    const tussocks: [number, number, number, number][] = [];
    for (let i = 0; i < 24; i++) {
      tussocks.push([
        x0 + random() * TILE_SIZE,
        z0 + random() * TILE_SIZE,
        0.1 + random() * 0.2,
        0.8 + random() * 0.6,
      ]);
    }
    for (let i = 0; i < PER_TILE; i++) {
      let x = x0;
      let z = z0;
      let height = 0;
      let today = 0;
      // Try a few spots until one is allowed to grow grass.
      for (let attempt = 0; attempt < 8; attempt++) {
        if (random() < 0.6) {
          const tussock = tussocks[Math.floor(random() * 24)];
          const angle = random() * 6.283;
          const distance = Math.sqrt(random()) * tussock[2] * 1.5;
          x = tussock[0] + Math.cos(angle) * distance;
          z = tussock[1] + Math.sin(angle) * distance;
          height = tussock[3] * 1.25;
        } else {
          x = x0 + random() * TILE_SIZE;
          z = z0 + random() * TILE_SIZE;
          height = 0.8;
        }
        const grass = grassAt(x, z);
        if (random() < grass.density) {
          today = shareToday(x, z);
          // Under the deck and already bare: spend this blade somewhere else.
          if (today !== 0 || !builtOver(x, z)) {
            height *= grass.height;
            break;
          }
        }
        height = 0;
      }
      a.set([x, z, random() * 6.283, height * (0.3 + random() * 0.32)], i * 4);
      b.set([random(), 0.12 + random() * 0.75, groundY(x, z) - 0.01, today], i * 4);
    }

    const aA = new THREE.InstancedBufferAttribute(a, 4);
    const aB = new THREE.InstancedBufferAttribute(b, 4);
    const tileCentre = new THREE.Vector3(x0 + TILE_SIZE / 2, 0.2, z0 + TILE_SIZE / 2);
    const make = (shape: typeof NEAR_BLADE, material: THREE.Material) => {
      const geometry = new THREE.InstancedBufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(shape.position, 3));
      geometry.setIndex(shape.index);
      geometry.setAttribute("aA", aA);
      geometry.setAttribute("aB", aB);
      geometry.boundingSphere = new THREE.Sphere(tileCentre, TILE_SIZE * 0.71 + 0.9);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };
    return {
      centre: tileCentre,
      near: make(NEAR_BLADE, nearMaterial),
      far: make(FAR_BLADE, farMaterial),
    };
  }
  for (let tx = 0; tx < TILES; tx++) {
    for (let tz = 0; tz < TILES; tz++) {
      tiles.push(buildTile(FIELD.left + tx * TILE_SIZE, FIELD.far + tz * TILE_SIZE));
    }
  }

  function applyBladeCount() {
    const perTile = Math.min(PER_TILE, Math.round(quality.blades / tiles.length));
    for (const tile of tiles) {
      (tile.near.geometry as THREE.InstancedBufferGeometry).instanceCount = perTile;
      (tile.far.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(perTile * 0.7);
    }
    // Fewer blades are drawn slightly wider, so the cover still looks full.
    uniforms.uW.value = 0.0078 * clamp(Math.sqrt(40_000 / quality.blades), 0.75, 1.7);
  }

  // ── Grass clumps ──────────────────────────────────────────────────────────
  /** Two crossed cards per clump, filling the ground between and beyond the blades. */
  function buildClumps() {
    // White blades on black: the silhouette only. Colour comes from the shader.
    const silhouette = paintTexture(256, 256, (g) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#fff";
      for (let i = 0; i < 46; i++) {
        const foot = 128 + (random() - 0.5) * 130;
        const lean = (foot - 128) * 0.7 + (random() - 0.5) * 110;
        const top = 12 + random() * 130;
        const half = 2.2 + random() * 2;
        const tipX = clamp(foot + lean, 6, 250);
        g.beginPath();
        g.moveTo(foot - half, 256);
        g.quadraticCurveTo(foot - half + lean * 0.15, (256 + top) / 2, tipX, top);
        g.quadraticCurveTo(foot + half + lean * 0.15, (256 + top) / 2, foot + half, 256);
        g.fill();
      }
    });
    silhouette.colorSpace = THREE.NoColorSpace;
    silhouette.wrapS = silhouette.wrapT = THREE.ClampToEdgeWrapping;

    const front = new THREE.PlaneGeometry(1, 0.8);
    front.translate(0, 0.38, 0);
    const crossed = mergeGeometries([front, front.clone().rotateY(Math.PI / 2)]);
    const material = patchMaterial(
      new THREE.MeshLambertMaterial({
        alphaMap: silhouette,
        side: THREE.DoubleSide,
        alphaTest: 0.35,
        alphaToCoverage: true,
      }),
      "clump",
      {
        leaf: 0.85,
        glow: 0.55,
        vert: `${sway(0.3, 0.8)} vTip=k_;
          vC=mix(vec3(.035,.045,.014),mix(vec3(.34,.29,.12),vec3(.25,.29,.085),uPlan),k_);`,
      },
    );

    type Clump = { x: number; z: number; s: number; a: number; colour: THREE.Color };
    const both: Clump[] = [];
    const byView: Record<View, Clump[]> = { existing: [], proposed: [] };
    const COUNT = 3600;
    for (let placed = 0, tries = 0; placed < COUNT && tries < 60_000; tries++) {
      const inner = tries % 4 === 0;
      const x = inner ? mix(-8.6, 8.6, random()) : mix(-36, 36, random());
      const z = inner ? mix(-9.6, 8, random()) : mix(-11.5, 8, random());
      const grass = grassAt(x, z);
      if (random() > grass.density || (!inner && inBladeField(x, z))) continue;
      const today = shareToday(x, z);
      if (today === 0 && builtOver(x, z, 0.3)) continue;
      const clump: Clump = {
        x,
        z,
        s: (0.5 + random() * 0.5) * grass.height * (inBladeField(x, z) ? 0.9 : 1.2),
        a: random() * 3.14,
        colour: new THREE.Color().setScalar(0.75 + random() * 0.5),
      };
      if (today > 0 && !builtOver(x, z, 0.3)) both.push(clump);
      else byView[today === 0 ? "proposed" : "existing"].push(clump);
      placed++;
    }
    const add = (clumps: Clump[], parent: THREE.Object3D) => {
      const mesh = new THREE.InstancedMesh(crossed, material, clumps.length);
      clumps.forEach(({ x, z, s, a, colour }, i) => {
        dummy.position.set(x, groundY(x, z), z);
        dummy.rotation.set(0, a, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, colour);
      });
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      parent.add(mesh);
    };
    add(both, scene);
    add(byView.existing, groups.existing);
    add(byView.proposed, groups.proposed);
  }
  buildClumps();

  // ── Trees, palms and shrubs ───────────────────────────────────────────────
  type PlantModel = { geometry: THREE.BufferGeometry; material: THREE.MeshLambertMaterial };
  let backgroundPalms: THREE.InstancedMesh | null = null;

  /** Copies packed model data into plain float attributes, ready to edit. */
  function unpack(source: THREE.BufferGeometry, names: string[]) {
    const geometry = new THREE.BufferGeometry();
    for (const name of names) {
      const from = source.attributes[name];
      const data = new Float32Array(from.count * from.itemSize);
      for (let i = 0; i < from.count; i++) {
        for (let c = 0; c < from.itemSize; c++) {
          data[i * from.itemSize + c] = from.getComponent(i, c);
        }
      }
      geometry.setAttribute(name, new THREE.BufferAttribute(data, from.itemSize));
    }
    if (source.index) geometry.setIndex([...source.index.array]);
    source.dispose();
    return geometry;
  }

  const TRUNK = 4.6;
  /** The palm model is a young plant. This lifts its crown onto a ringed trunk. */
  function buildMaturePalm(young: THREE.BufferGeometry) {
    const CROWN = 1.8;
    const LEAN = 0.3;
    const crown = young.clone().scale(CROWN, CROWN, CROWN);
    crown.translate(LEAN, TRUNK - 0.1 * CROWN, 0);

    const trunk = new THREE.CylinderGeometry(0.085, 0.12, TRUNK, 9, 46, true);
    trunk.translate(0, TRUNK / 2, 0);
    trunk.deleteAttribute("uv");
    const position = trunk.attributes.position;
    const colours = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      const ring = Math.round((y / TRUNK) * 46) % 2 ? 1 : 0.72;
      const flare = 1 + 0.5 * smoothstep(0.5, 0, y);
      const t = y / TRUNK;
      position.setX(i, position.getX(i) * flare + LEAN * t * t);
      position.setZ(i, position.getZ(i) * flare);
      const shade = ring * (0.9 + random() * 0.15);
      colours.set([0.3 * shade, 0.27 * shade, 0.225 * shade, 1], i * 4);
    }
    trunk.setAttribute("color", new THREE.BufferAttribute(colours, 4));
    return mergeGeometries([crown, trunk]);
  }

  function addPlants(model: PlantModel, plants: Plant[], view: View | "both") {
    if (!plants.length) return;
    const mesh = new THREE.InstancedMesh(model.geometry, model.material, plants.length);
    plants.forEach((plant, i) => {
      dummy.position.set(plant.x, groundY(plant.x, plant.z) - 0.03, plant.z);
      dummy.rotation.set(0, plant.a, 0);
      dummy.scale.setScalar(plant.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const caster = {
        geometry: model.geometry,
        matrix: dummy.matrix.clone(),
        map: model.material.map,
      };
      if (view !== "proposed") casters.existing.push(caster);
      if (view !== "existing") casters.proposed.push(caster);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    (view === "both" ? scene : groups[view]).add(mesh);
  }

  /** Photographs the mature palm onto a flat card, used for the background. */
  function buildBackgroundPalms(palm: PlantModel) {
    palm.geometry.computeBoundingBox();
    const box = palm.geometry.boundingBox!;
    const height = box.max.y;
    const half = Math.max(box.max.x, -box.min.x);
    const photoCamera = new THREE.OrthographicCamera(-half, half, height, 0, 0.1, 60);
    photoCamera.position.set(0, 0, 30);
    const photo = track(
      new THREE.WebGLRenderTarget(512, 768, {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        samples: 4,
      }),
    );
    const flat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const studio = new THREE.Scene();
    studio.add(new THREE.Mesh(palm.geometry, flat));
    renderer.setRenderTarget(photo);
    renderer.setClearColor(0x2c3f18, 0);
    renderer.clear();
    renderer.render(studio, photoCamera);
    renderer.setRenderTarget(null);
    flat.dispose();

    const card = new THREE.PlaneGeometry(half * 2, height);
    card.translate(0, height / 2, 0);
    const mesh = new THREE.InstancedMesh(
      card,
      patchMaterial(
        new THREE.MeshLambertMaterial({
          map: photo.texture,
          alphaTest: 0.3,
          alphaToCoverage: true,
          side: THREE.DoubleSide,
        }),
        "palm-far",
        {
          shade: 0,
          leaf: 0.95,
          glow: 0.4,
          vert: "vSoft=normalize(vec3(position.x*.2,(position.y-5.)*.2+.4,.35));vTip=smoothstep(4.,5.,position.y);",
        },
      ),
      BACKGROUND_PALMS.length,
    );
    mesh.frustumCulled = false;
    scene.add(mesh);
    for (const [x, z, s] of BACKGROUND_PALMS) {
      dummy.position.set(x, groundY(x, z), z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      const caster = { geometry: palm.geometry, matrix: dummy.matrix.clone(), map: null };
      casters.existing.push(caster);
      casters.proposed.push(caster);
    }
    return mesh;
  }

  async function loadPlants() {
    const gltf = new GLTFLoader();
    const loadGeometry = async (name: string, attributes: string[]) => {
      const { scene: model } = await gltf.loadAsync(`${ASSETS}${name}.glb`);
      let found: THREE.BufferGeometry | undefined;
      model.updateMatrixWorld(true);
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || found) return;
        found = unpack(object.geometry, attributes).applyMatrix4(object.matrixWorld);
      });
      if (!found) throw new Error(`${name}.glb has no mesh`);
      return found;
    };
    const coloured = ["position", "normal", "color"];
    const [youngPalm, cabbageTree, youngCabbageTree, shrub, shrubMap] = await Promise.all([
      loadGeometry("alexander-palm", coloured),
      loadGeometry("cabbage-tree", coloured),
      loadGeometry("cabbage-tree-young", coloured),
      loadGeometry("shrub", ["position", "normal", "uv"]),
      new THREE.TextureLoader().loadAsync(`${ASSETS}bush.webp`),
    ]);
    if (disposed) {
      shrubMap.dispose();
      return;
    }
    track(shrubMap);
    shrubMap.colorSpace = THREE.SRGBColorSpace;
    shrubMap.anisotropy = 4;
    shrubMap.flipY = false; // glTF texture coordinates start at the top left
    shrubMap.wrapS = shrubMap.wrapT = THREE.RepeatWrapping;

    // Models are coloured per vertex. Only green parts let sunlight through.
    const leafy = (key: string, middle: number, top: number, bend: number) =>
      patchMaterial(
        new THREE.MeshLambertMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          shadowSide: THREE.DoubleSide,
          color: new THREE.Color().setScalar(1.5),
        }),
        key,
        {
          shade: 0,
          leaf: 0.45,
          glow: 0.75,
          vert: `${roundNormals(middle, 0.9)}${sway(bend, top)}
            vTip=smoothstep(.004,.04,color.g-color.r);`,
        },
      );
    const models: Record<PlantKind, PlantModel> = {
      palm: {
        geometry: buildMaturePalm(youngPalm),
        material: leafy("palm", TRUNK + 0.8, TRUNK + 3, 0.3),
      },
      youngPalm: { geometry: youngPalm, material: leafy("palm-young", 0.6, 1.8, 0.14) },
      cabbageTree: { geometry: cabbageTree, material: leafy("cabbage", 1.4, 2.1, 0.07) },
      youngCabbageTree: {
        geometry: youngCabbageTree,
        material: leafy("cabbage-young", 0.3, 0.85, 0.05),
      },
      shrub: {
        geometry: shrub,
        material: patchMaterial(
          new THREE.MeshLambertMaterial({
            map: shrubMap,
            side: THREE.DoubleSide,
            shadowSide: THREE.DoubleSide,
            alphaTest: 0.3,
            alphaToCoverage: true,
          }),
          "shrub",
          {
            shade: 0.3,
            leaf: 0.75,
            glow: 0.5,
            vert: `${roundNormals(0, 1)}${sway(0.12, 1.8)}
              vC=vec3(1.15,.62,1.0)*mix(.4,1.,smoothstep(.4,1.9,length(c_)));`,
          },
        ),
      },
    };
    for (const kind of Object.keys(models) as PlantKind[]) {
      const ofKind = (list: Plant[]) => list.filter((plant) => plant.kind === kind);
      addPlants(models[kind], ofKind(RETAINED), "both");
      addPlants(models[kind], ofKind(PROPOSED_PLANTS), "proposed");
    }
    backgroundPalms = buildBackgroundPalms(models.palm);
  }

  // ── Baked soft shadows ────────────────────────────────────────────────────
  // Every object is flattened onto the ground along the sun's direction, seen
  // from above, then blurred. One small picture shades the whole site.
  function bakeSoftShadows(view: View) {
    const lookDown = (size: number, z: number) => {
      const c = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0.1, 20);
      c.position.set(0, 10, z);
      c.up.set(0, 0, -1);
      c.lookAt(0, 0, z);
      return c;
    };
    const target = () => new THREE.WebGLRenderTarget(1024, 1024, { generateMipmaps: false });
    const wide = track(target());
    const near = track(target());
    const scratch = target();

    const slopeX = sunDir.x / sunDir.y;
    const slopeZ = sunDir.z / sunDir.y;
    uniforms.uSlope.value.set(slopeX, slopeZ);
    const flatten = new THREE.Matrix4().set(
      1, -slopeX, 0, 0,
      0, 0.001, 0, 0,
      0, -slopeZ, 1, 0,
      0, 0, 0, 1,
    );

    const solid = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false });
    const cutout = solid.clone();
    cutout.alphaTest = 0.3;
    cutout.map = casters[view].find((caster) => caster.map)?.map ?? null;
    // Keep the leaf's cut-out but paint it solid white.
    cutout.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "#include <opaque_fragment>\ngl_FragColor=vec4(1.);",
      );
    };
    const silhouettes = new THREE.Scene();
    for (const { geometry, matrix, map } of casters[view]) {
      const mesh = new THREE.Mesh(geometry, map ? cutout : solid);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.matrix.copy(flatten).multiply(matrix);
      silhouettes.add(mesh);
    }

    const blur = new THREE.ShaderMaterial({
      depthTest: false,
      uniforms: {
        t: { value: null as THREE.Texture | null },
        d: { value: new THREE.Vector2() },
      },
      vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: /* glsl */ `
        varying vec2 u;uniform sampler2D t;uniform vec2 d;
        void main(){
          float s=0.,w=0.;
          for(int i=-5;i<=5;i++){float k=exp(-float(i*i)*.09);s+=k*texture2D(t,u+d*float(i)).r;w+=k;}
          gl_FragColor=vec4(vec3(s/w),1.);
        }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur);
    quad.frustumCulled = false;
    const blurScene = new THREE.Scene().add(quad);

    renderer.setClearColor(0x000000, 1);
    const passes: [THREE.WebGLRenderTarget, THREE.OrthographicCamera, number][] = [
      [wide, lookDown(SHADE_WIDE, 0), 1.3],
      [near, lookDown(SHADE_NEAR, -1), 0.75],
    ];
    for (const [output, from, radius] of passes) {
      renderer.setRenderTarget(output);
      renderer.clear();
      renderer.render(silhouettes, from);
      blur.uniforms.t.value = output.texture;
      blur.uniforms.d.value.set(radius / 1024, 0);
      renderer.setRenderTarget(scratch);
      renderer.render(blurScene, from);
      blur.uniforms.t.value = scratch.texture;
      blur.uniforms.d.value.set(0, radius / 1024);
      renderer.setRenderTarget(output);
      renderer.render(blurScene, from);
    }
    renderer.setRenderTarget(null);

    scratch.dispose();
    blur.dispose();
    quad.geometry.dispose();
    solid.dispose();
    cutout.dispose();
    return { wide: wide.texture, near: near.texture };
  }

  // ── Sun ───────────────────────────────────────────────────────────────────
  // Artistic, not astronomical: the direction is fixed and only height varies.
  function setSun(degrees: number) {
    const e = (degrees * Math.PI) / 180;
    const k = smoothstep(6, 45, degrees); // 0 is golden hour, 1 is midday
    sunDir.set(-0.62 * Math.cos(e), Math.sin(e), -0.785 * Math.cos(e)).normalize();
    sun.position.copy(centre).addScaledVector(sunDir, 45);
    sun.color.setRGB(1, mix(0.62, 0.93, k), mix(0.3, 0.8, k));
    sun.intensity = mix(4.6, 3.6, k);
    hemi.color.setRGB(mix(0.72, 0.7, k), mix(0.78, 0.85, k), 1);
    hemi.groundColor.setRGB(0.42, 0.36, 0.2);
    hemi.intensity = mix(1.25, 1.5, k);
    skyUniforms.lo.value.setRGB(mix(0.86, 0.5, k), mix(0.46, 0.66, k), mix(0.2, 0.78, k));
    skyUniforms.hi.value.setRGB(mix(0.1, 0.06, k), mix(0.24, 0.21, k), mix(0.46, 0.6, k));
    skyUniforms.sc.value.copy(sun.color);
    fog.color.setRGB(mix(0.8, 0.5, k), mix(0.47, 0.64, k), mix(0.24, 0.74, k));
  }

  // ── Views ─────────────────────────────────────────────────────────────────
  // Both share one light, so each keeps its own shadow maps and swaps them in.
  type Shadows = { wide: THREE.Texture; near: THREE.Texture; map: typeof sun.shadow.map };
  const shadows: Partial<Record<View, Shadows>> = {};

  function show(view: View) {
    groups.existing.visible = view === "existing";
    groups.proposed.visible = view === "proposed";
    uniforms.uPlan.value = view === "proposed" ? 1 : 0;
    const own = shadows[view];
    if (!own) return;
    uniforms.uShade.value = own.wide;
    uniforms.uShadeN.value = own.near;
    sun.shadow.map = own.map;
  }

  function prepareShadows(view: View) {
    shadows[view] = { ...bakeSoftShadows(view), map: null };
    show(view);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera); // creates and fills sun.shadow.map
    shadows[view].map = sun.shadow.map;
  }

  // ── Camera controls ───────────────────────────────────────────────────────
  const orbit = { azimuth: -0.5, polar: 1.3, distance: 10.4 };
  const lookAt = new THREE.Vector3(0.6, 0.95, -2.2);
  const nudge = (azimuth: number, polar: number, zoom = 1) => {
    orbit.azimuth = clamp(orbit.azimuth + azimuth, -1.3, 1.3);
    orbit.polar = clamp(orbit.polar + polar, 0.75, 1.5);
    orbit.distance = clamp(orbit.distance * zoom, 4, 14);
  };

  const pointers = new Map<number, [number, number]>();
  let pinch = 0;
  const onPointerDown = (e: PointerEvent) => {
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    pinch = 0;
    host.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    const previous = pointers.get(e.pointerId);
    if (!previous) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size > 1) {
      const [a, b] = [...pointers.values()];
      const spread = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch && spread) nudge(0, 0, pinch / spread);
      pinch = spread;
    } else {
      nudge(-(e.clientX - previous[0]) * 0.005, -(e.clientY - previous[1]) * 0.004);
    }
  };
  const onPointerEnd = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    pinch = 0;
  };
  // A plain scroll moves the page. Trackpad pinches arrive as Ctrl + scroll.
  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    nudge(0, 0, e.deltaY > 0 ? 1.06 : 0.94);
  };
  const KEYS: Record<string, [number, number, number]> = {
    ArrowLeft: [-0.08, 0, 1],
    ArrowRight: [0.08, 0, 1],
    ArrowUp: [0, -0.06, 1],
    ArrowDown: [0, 0.06, 1],
    "+": [0, 0, 0.92],
    "=": [0, 0, 0.92],
    "-": [0, 0, 1.08],
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const move = KEYS[e.key];
    if (!move || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    nudge(...move);
  };
  host.addEventListener("pointerdown", onPointerDown);
  host.addEventListener("pointermove", onPointerMove);
  host.addEventListener("pointerup", onPointerEnd);
  host.addEventListener("pointercancel", onPointerEnd);
  host.addEventListener("wheel", onWheel, { passive: false });
  host.addEventListener("keydown", onKeyDown);

  // ── Frame loop ────────────────────────────────────────────────────────────
  let disposed = false;
  let started = false;
  let frame = 0;
  let clock = 0;
  let previousTime = 0;
  let split = clamp(initialSplit, 0, 1);
  const size = { width: 0, height: 0 };

  function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    Object.assign(size, { width, height });
    renderer.setPixelRatio(quality.pixelRatio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < height * 1.1 ? 62 : 46;
    camera.updateProjectionMatrix();
  }

  function placeCamera() {
    // A slow drift shows the scene is live. Skipped for reduced motion.
    const drift = reducedMotion ? 0 : Math.sin(clock * 0.2) * 0.12;
    const azimuth = orbit.azimuth + drift;
    const across = orbit.distance * Math.sin(orbit.polar);
    camera.position.set(
      lookAt.x + across * Math.sin(azimuth),
      lookAt.y + orbit.distance * Math.cos(orbit.polar),
      lookAt.z + across * Math.cos(azimuth),
    );
    camera.position.y = Math.max(
      camera.position.y,
      groundY(camera.position.x, camera.position.z) + 0.55,
    );
    camera.lookAt(lookAt);
    sky.position.copy(camera.position);
  }

  function draw() {
    placeCamera();

    // Background palms are flat cards, so keep them facing the camera.
    if (backgroundPalms) {
      for (let i = 0; i < BACKGROUND_PALMS.length; i++) {
        const [x, z, s] = BACKGROUND_PALMS[i];
        dummy.position.set(x, groundY(x, z) - 0.05, z);
        dummy.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z), 0);
        dummy.scale.set(i % 2 ? -s : s, s, s);
        dummy.updateMatrix();
        backgroundPalms.setMatrixAt(i, dummy.matrix);
      }
      backgroundPalms.instanceMatrix.needsUpdate = true;
    }
    for (const tile of tiles) {
      const close = camera.position.distanceTo(tile.centre) < 6;
      tile.near.visible = close;
      tile.far.visible = !close;
    }
    uniforms.uT.value = clock;

    // Each side of the divider is drawn separately, so a full view costs one pass.
    const divider = Math.round(size.width * split);
    const sides: [View, number, number][] = [
      ["existing", 0, divider],
      ["proposed", divider, size.width - divider],
    ];
    renderer.setScissorTest(true);
    for (const [view, x, width] of sides) {
      if (width < 1) continue;
      renderer.setScissor(x, 0, width, size.height);
      show(view);
      renderer.render(scene, camera);
    }
    renderer.setScissorTest(false);
  }

  // Trades sharpness, then grass, for smoothness after two slow seconds in a row.
  const rate = { since: 0, frames: 0, slow: 0 };
  function watchFrameRate(now: number) {
    if (!rate.since) rate.since = now;
    rate.frames++;
    const elapsed = now - rate.since;
    if (elapsed < 1000) return;
    const fps = (rate.frames * 1000) / elapsed;
    rate.since = now;
    rate.frames = 0;
    rate.slow = fps < 28 ? rate.slow + 1 : 0;
    if (rate.slow < 2) return;
    rate.slow = 0;
    if (quality.pixelRatio > 0.75) {
      quality.pixelRatio = Math.max(0.75, quality.pixelRatio * 0.8);
      resize();
    } else if (quality.blades > 10_000) {
      quality.blades = Math.max(10_000, quality.blades * 0.6);
      applyBladeCount();
    }
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    clock += Math.min(now - (previousTime || now), 100) / 1000;
    previousTime = now;
    // Before drawing: a quality change clears the canvas, and must be redrawn at once.
    watchFrameRate(now);
    draw();
  }
  function play() {
    if (frame || disposed || document.hidden) return;
    previousTime = 0;
    Object.assign(rate, { since: 0, frames: 0, slow: 0 });
    frame = requestAnimationFrame(tick);
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  const onVisibility = () => {
    if (document.hidden) pause();
    else if (started) play();
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    pause();
    started = false;
    onContextLost?.();
  };
  const resizeObserver = new ResizeObserver(() => {
    resize();
    if (started) draw(); // resizing clears the canvas
  });
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onLost);
  resizeObserver.observe(host);

  function dispose() {
    if (disposed) return;
    disposed = true;
    pause();
    resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    host.removeEventListener("pointerdown", onPointerDown);
    host.removeEventListener("pointermove", onPointerMove);
    host.removeEventListener("pointerup", onPointerEnd);
    host.removeEventListener("pointercancel", onPointerEnd);
    host.removeEventListener("wheel", onWheel);
    host.removeEventListener("keydown", onKeyDown);
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      object.material.dispose();
      if (object instanceof THREE.InstancedMesh) object.dispose();
    });
    shadows.existing?.map?.dispose();
    shadows.proposed?.map?.dispose();
    disposables.forEach((item) => item.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  const ready = loadPlants().then(() => {
    if (disposed) return;
    setSun(SUN_HEIGHT);
    applyBladeCount();
    resize();
    placeCamera();
    prepareShadows("existing");
    prepareShadows("proposed");
    draw();
    started = true;
    play();
  });

  const setSplit = (value: number) => {
    split = clamp(value, 0, 1);
  };

  return { ready, setSplit, dispose };
}
