// Real-time before and after of a set of beach stairs (plain Three.js, no React).
//
// site.ts holds the design, shaders.ts the shader source, and this file builds
// and draws both. It is loaded on demand by components/ForeshoreViewer.tsx, so
// neither this nor Three.js is in the page's initial bundle. Everything is
// generated here: there are no model or texture files to download.
//
// `three` is pinned to an exact version in package.json: patchMaterial() edits
// Three's built-in shader chunks by string, and throws if a chunk has moved.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  STAIR_HALF,
  buildRocks,
  buildBench,
  buildStairs,
  buildWarningStrip,
  builtOver,
  clamp,
  coastAt,
  grassAt,
  groundColour,
  groundLift,
  groundY,
  heathAt,
  heathToday,
  mix,
  nearestStair,
  onPath,
  slopeAt,
  smoothstep,
  type Box,
  type Rock,
  type View,
} from "./site";
import { BARE, OVERLAY, OVERLAY_CODES, analyse, type Analysis, type Pair } from "./analysis";
import { FOCUS, outlineMesh, pavingGeometry, siteTexture } from "./focus";
import { PLACES } from "./places";
import { mapShapes, MAP } from "./map";
import { ICONS, SIGNS } from "./signs";
import { GROWTH, sunAt, type SunAt, type Year } from "./studies";
import { MAX_PLACES, VIEWPOINTS, type OverlayId, type PlacesOnScreen, type Viewpoint, type ViewpointId } from "./views";
import { NOISE, WIND, roundNormals, seaMaterial, skyMaterial, sway } from "./shaders";

const MAX_PIXELS = 5_000_000; // drawn per frame, so huge screens stay smooth

/** One second of measured performance. Sharpness and grass are shares of the starting quality. */
export type FrameRate = { fps: number; sharpness: number; grass: number; triangles: number; drawCalls: number };

export type ForeshoreScene = {
  /** Resolves once the site is built and the first frame is drawn. */
  ready: Promise<void>;
  /** Share of the width, from the left, that shows the existing site: 0 to 1. */
  setSplit: (split: number) => void;
  /** Flies the camera to a preset position. */
  setViewpoint: (id: ViewpointId) => void;
  /** Drapes a landscape overlay over the site. Resolves once it is showing. */
  setOverlay: (id: OverlayId) => Promise<void>;
  /** Shows the new planting a number of years after it goes in. */
  setYear: (year: Year) => void;
  /** Moves the sun to a date and time, or back to the usual evening light. */
  setSun: (at: SunAt | null) => void;
  /** Whether a plain scroll zooms. Off, only Ctrl + scroll does, so the page can move. */
  setWheelZooms: (on: boolean) => void;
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
  /** Extra fragment declarations, and code that can change diffuseColor. */
  fragDecl?: string;
  frag?: string;
};

export function createForeshoreScene(
  host: HTMLElement,
  {
    split: initialSplit = 0,
    onFailure,
    onFrameRate,
    onMove,
    onPlaces,
  }: {
    split?: number;
    /** Called if the scene stops after it has started. */
    onFailure?: (error?: unknown) => void;
    onFrameRate?: (rate: FrameRate) => void;
    /** Called whenever the visitor turns or zooms the camera. */
    onMove?: () => void;
    /** Called with the position of each aerial label whenever one moves. */
    onPlaces?: (places: PlacesOnScreen) => void;
  } = {},
): ForeshoreScene {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(pointer: coarse)").matches;

  // Starting quality. watchFrameRate() lowers it on devices that struggle.
  const MAX_BLADES = touch ? 26_000 : 44_000;
  const quality = {
    blades: MAX_BLADES,
    pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
  };

  const startRatio = quality.pixelRatio;

  // The canvas is opaque so soft leaf edges never show the page colour through.
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!context) {
    const error = new Error("WebGL 2 is not available in this browser");
    error.name = "UnsupportedError";
    throw error;
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // Without this, a shader the device rejects would just leave parts missing.
  renderer.debug.onShaderError = (gl, program) => {
    throw new Error(`Shader failed: ${gl.getProgramInfoLog(program)}`);
  };
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false; // counts both halves of a compared frame
  renderer.shadowMap.autoUpdate = false; // drawn once per view, then reused
  canvas.style.cssText = "display:block;width:100%;height:100%";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900);
  const fog = new THREE.Fog(0xffffff, 50, 420);
  scene.fog = fog;

  // Everything outside these two groups is common to both views.
  const groups: Record<View, THREE.Group> = {
    existing: new THREE.Group(),
    proposed: new THREE.Group(),
  };
  scene.add(groups.existing, groups.proposed);
  /** Planting that only the aerial view can see. */
  const surrounds = new THREE.Group();
  surrounds.visible = false;
  scene.add(surrounds);

  const outline = outlineMesh();
  scene.add(outline);

  /** Every plant but the grass blades. Hidden for overlays that are about the ground. */
  const plants: THREE.Object3D[] = [];
  const isBare = () => uniforms.uOver.value > BARE;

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
  dummy.rotation.order = "YXZ"; // yaw first, then pitch
  const tint = new THREE.Color();

  // ── Lights ────────────────────────────────────────────────────────────────
  // Low evening sun from behind the viewer's left shoulder, softened by cloud.
  const sunDir = new THREE.Vector3();
  const hemi = new THREE.HemisphereLight(new THREE.Color(0.8, 0.83, 1), new THREE.Color(0.42, 0.34, 0.2));
  const sun = new THREE.DirectionalLight();
  const centre = new THREE.Vector3(4, 4, -26);
  sun.target.position.copy(centre);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -44, right: 44, top: 34, bottom: -34, near: 1, far: 170,
  });
  sun.shadow.mapSize.set(touch ? 2048 : 3072, touch ? 2048 : 3072);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun, sun.target);

  // ── Shared uniforms and material patch ────────────────────────────────────
  const uniforms = {
    uT: { value: 0 },
    uWind: { value: reducedMotion ? 0 : 1 },
    uPlan: { value: 1 }, // 0 draws the existing site, 1 the proposal
    uGrown: { value: 1 }, // how far heath has replaced the grass, 0 to 1
    uW: { value: 0.01 },
    uOver: { value: 0 },
    uTerrain: { value: null as THREE.Texture | null },
    uPaint: { value: null as THREE.Texture | null },
    uSite: { value: track(siteTexture()) },
    uFocus: { value: 0 },
  };
  const skyUniforms = {
    sunD: { value: sunDir },
    lo: { value: new THREE.Color() },
    hi: { value: new THREE.Color() },
    sc: { value: sun.color },
    uT: uniforms.uT,
    uDay: { value: 0 },
  };

  function placeSun(at: SunAt | null) {
    const { direction, height } = at ? sunAt(at) : { direction: [-0.62, 0.5, 0.42] as [number, number, number], height: 0 };
    const k = smoothstep(4, 40, height); // 0 is just after sunrise, 1 is high in the sky
    const [lo, hi] = [skyUniforms.lo.value, skyUniforms.hi.value];
    sunDir.set(...direction).normalize();
    sun.position.copy(centre).addScaledVector(sunDir, 80);
    if (at) {
      sun.color.setRGB(1, mix(0.62, 0.95, k), mix(0.34, 0.86, k));
      sun.intensity = mix(2.7, 3.5, k);
      hemi.intensity = mix(1.5, 2.1, k);
      lo.setRGB(mix(0.6, 0.6, k), mix(0.55, 0.71, k), mix(0.58, 0.82, k));
      hi.setRGB(mix(0.28, 0.17, k), mix(0.31, 0.34, k), mix(0.49, 0.62, k));
    } else {
      sun.color.setRGB(1, 0.76, 0.5);
      sun.intensity = 3.1;
      hemi.intensity = 2.1;
      lo.setRGB(0.53, 0.57, 0.66);
      hi.setRGB(0.3, 0.32, 0.5);
    }
    skyUniforms.uDay.value = k;
    fog.color.copy(lo);
  }
  placeSun(null);

  /** Adds wind, leaf shading and leaf glow to a standard Lambert material. */
  function patchMaterial(
    material: THREE.MeshLambertMaterial,
    key: string,
    { decl = "", normal, vert = "", leaf, glow, fragDecl = "", frag = "" }: PatchOptions = {},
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
        varying vec3 vW,vSoft,vC;varying float vTip;uniform float uW,uPlan,uGrown;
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
        ${FOCUS}
        ${OVERLAY}
        ${fragDecl}`,
      );
      swap(
        "fragmentShader",
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb*=vC;
        ${frag}`,
      );
      swap(
        "fragmentShader",
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.rgb=overlayOn(focusOn(gl_FragColor.rgb,vW),vW);`,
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

      if (glow) {
        swap(
          "fragmentShader",
          "#include <lights_fragment_begin>",
          `#include <lights_fragment_begin>
          float back_=pow(saturate(dot(-geometryViewDir,directLight.direction)),2.5);
          reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*vec3(1.15,1.,.42)*back_*${glow.toFixed(2)}*vTip;`,
        );
      }
    };
    return material;
  }

  // ── Sky and sea ───────────────────────────────────────────────────────────
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMaterial(skyUniforms));
  sky.renderOrder = -1;
  scene.add(sky);

  /** Grid lines from `from` to `to`, spaced by `step` at each position. */
  function gridLines(from: number, to: number, step: (v: number) => number) {
    const lines = [from];
    while (lines[lines.length - 1] < to) {
      const last = lines[lines.length - 1];
      lines.push(Math.min(to, last + step(last)));
    }
    return lines;
  }
  /** A flat grid with uneven spacing, so detail goes where the viewer looks. */
  function gridGeometry(xs: number[], zs: number[]) {
    const geometry = new THREE.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      position.setXYZ(i, xs[i % xs.length], 0, zs[Math.floor(i / xs.length)]);
    }
    return geometry;
  }

  function buildSea() {
    const geometry = gridGeometry(
      gridLines(-520, 300, (x) => (x > -46 && x < 34 ? 0.9 : x > -90 && x < 60 ? 4 : 40)),
      gridLines(-620, 60, (z) => (z > 0 ? 4 : z > -86 ? 0.9 : z > -130 ? 4 : 40)),
    );
    const position = geometry.attributes.position;
    const depth = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) {
      depth[i] = -groundY(position.getX(i), position.getZ(i));
    }
    geometry.setAttribute("aDepth", new THREE.BufferAttribute(depth, 1));
    const sea = new THREE.Mesh(geometry, seaMaterial({ ...skyUniforms, ...uniforms }));
    sea.frustumCulled = false;
    scene.add(sea);
  }
  buildSea();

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


  function buildGround() {
    const geometry = gridGeometry(
      gridLines(-111, 130, (x) => (x > -16 && x < 18 ? 0.36 : x > -34 && x < 42 ? 0.7 : 3)),
      // Past 36 m it only shows in the aerial view.
      gridLines(-150, 100, (z) => (z > 36 ? 3 : z > 22 ? 0.7 : z > -29 ? 0.36 : z > -84 ? 0.7 : 3)),
    );
    const position = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    const lift = new Float32Array(position.count);
    const existing = new Float32Array(position.count * 3);
    const proposed = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      lift[i] = groundLift(x, z);
      position.setY(i, groundY(x, z) + lift[i]);
      uv.setXY(i, x * 0.55, z * 0.55);
      existing.set(groundColour(x, z, "existing"), i * 3);
      proposed.set(groundColour(x, z, "proposed"), i * 3);
    }
    geometry.setAttribute("aExisting", new THREE.BufferAttribute(existing, 3));
    geometry.setAttribute("aProposed", new THREE.BufferAttribute(proposed, 3));
    // The land today is a little different where the new paved area goes, so it has its own normals.
    geometry.computeVertexNormals();
    geometry.setAttribute("aNormalToday", geometry.attributes.normal.clone());
    geometry.setAttribute("aLift", new THREE.BufferAttribute(lift, 1));
    for (let i = 0; i < position.count; i++) position.setY(i, position.getY(i) - lift[i]);
    geometry.computeVertexNormals();
    const ground = new THREE.Mesh(
      geometry,
      patchMaterial(new THREE.MeshLambertMaterial({ map: grit }), "ground", {
        decl: "attribute vec3 aExisting,aProposed,aNormalToday;attribute float aLift;varying vec3 vN;",
        normal: "vec3 objectNormal=mix(aNormalToday,normal,uPlan);",
        vert: "vC=mix(aExisting,aProposed,uGrown);vN=objectNormal;transformed.y+=aLift*(1.-uPlan);",
        fragDecl: `varying vec3 vN;uniform float uPlan;${NOISE}`,
        // Steep ground is bare rock: ochre strata on the headland, darker stone nearby.
        frag: `
          float steep=1.-normalize(vN).y;
          float bed=vW.y*1.25+n2(vW.xz*.13)*2.6;
          float layer=n2(vec2(bed,1.))*.55+n2(vec2(bed*3.7,4.))*.45;
          float along_=(vW.x-vW.z)*.7;
          float crack=n2(vec2(along_*1.1,vW.y*.22))*.55+n2(vec2(along_*3.7,vW.y*1.1))*.45;
          float pits=n2(vec2(along_*7.,vW.y*6.));
          vec3 ochre=mix(vec3(.40,.125,.03),vec3(.66,.31,.095),layer);
          ochre=mix(ochre,vec3(.62,.36,.16),smoothstep(.62,.9,layer)*.5);
          ochre*=mix(.42,1.12,smoothstep(.18,.62,crack))*(.8+.35*pits);
          ochre=mix(ochre,vec3(.26,.15,.09),smoothstep(3.4,.8,vW.y)*.75);
          vec3 stone=mix(vec3(.20,.155,.105),vec3(.36,.285,.19),layer)*(.55+.65*crack);
          float far_=smoothstep(-30.,-46.,vW.z);
          float bare=smoothstep(mix(.24,.20,far_),mix(.42,.34,far_),steep+(n2(vW.xz*1.3)-.5)*.12);
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(stone,ochre,far_),bare);
          vec3 near_=siteAt(vW.xz);float worn=uPlan>.5?near_.g:near_.b;
          if(uOver>${BARE.toFixed(1)})diffuseColor.rgb=vec3(.2);
          else if(worn<1.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.165,.105)*(.8+.4*n2(vW.xz*3.1)),smoothstep(.5,.1,worn+(n2(vW.xz*4.)-.5)*.35));`,
      }),
    );
    ground.castShadow = ground.receiveShadow = true;
    const depth = track(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    depth.onBeforeCompile = (shader) => {
      shader.uniforms.uPlan = uniforms.uPlan;
      shader.vertexShader = `attribute float aLift;uniform float uPlan;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y+=aLift*(1.-uPlan);",
      );
    };
    ground.customDepthMaterial = depth;
    scene.add(ground);
  }
  buildGround();

  // ── Structures ────────────────────────────────────────────────────────────
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const timber = patchMaterial(new THREE.MeshLambertMaterial(), "timber", {
    decl: "varying vec3 vGrain;",
    // Grain runs along the longest side of each piece, at true scale.
    vert: `vec3 z_=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)),g_=position*z_;
      vGrain=z_.z>max(z_.x,z_.y)?vec3(g_.z,g_.x+g_.y*1.7,0.):z_.x>z_.y?vec3(g_.x,g_.z+g_.y*1.7,0.):vec3(g_.y,g_.x+g_.z*1.7,0.);
      vGrain.z=fract(dot(instanceMatrix[3].xyz,vec3(3.7,5.1,7.3)))*40.;`,
    fragDecl: `varying vec3 vGrain;${NOISE}`,
    frag: `
      float fine_=n2(vec2(vGrain.x*2.2+vGrain.z,vGrain.y*95.+vGrain.z)),wide_=n2(vec2(vGrain.x*.8+vGrain.z,vGrain.y*26.));
      float split_=smoothstep(.80,.94,n2(vec2(vGrain.x*1.3+vGrain.z*2.,vGrain.y*60.)));
      diffuseColor.rgb*=mix(vec3(.66,.58,.49),vec3(1.12,1.03,.92),fine_*.5+wide_*.5)*(1.-.5*split_);`,
  });

  /** `vary` gives each board a slightly different shade. */
  function addBoxes(boxes: Box[], parent: THREE.Object3D, vary: () => number) {
    const mesh = new THREE.InstancedMesh(cube, timber, boxes.length);
    boxes.forEach(({ at, size, colour, yaw = 0, pitch = 0 }, i) => {
      dummy.position.set(...at);
      dummy.scale.set(...size);
      dummy.rotation.set(pitch, yaw, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint.setHex(colour).multiplyScalar(0.84 + vary() * 0.32));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
  }
  addBoxes(buildStairs(random), groups.proposed, random);
  addBoxes(buildWarningStrip(), groups.proposed, () => 0.5);
  addBoxes(buildBench(), groups.proposed, () => 0.5);

  // The footpath: pale brushed concrete, with a joint every 1.5 m.
  const concrete = patchMaterial(new THREE.MeshLambertMaterial(), "paving", {
    decl: "attribute float aAlong;varying float vAlong;",
    vert: "vAlong=aAlong;",
    fragDecl: `varying float vAlong;${NOISE}`,
    frag: `
      float joint=vAlong<0.?1.:abs(fract(vAlong/1.5+.5)-.5)*1.5;
      diffuseColor.rgb=vec3(.40,.375,.33)*(.86+.2*n2(vW.xz*1.3)+.1*n2(vW.xz*19.))*mix(.55,1.,smoothstep(.006,.006+fwidth(vAlong)+.004,joint));`,
  });
  for (const [view, parent] of [["existing", scene], ["proposed", groups.proposed]] as const) {
    const paving = new THREE.Mesh(pavingGeometry(view), concrete);
    paving.castShadow = paving.receiveShadow = true;
    parent.add(paving);
  }

  // ── Signs ─────────────────────────────────────────────────────────────────
  /** Dark panels with pale words, on timber posts. All the faces share one picture. */
  function addSigns() {
    const CELL = 512;
    const family = getComputedStyle(host).fontFamily;
    const faces = paintTexture(CELL * 2, CELL * 2, (g) => {
      g.fillStyle = "#1b2230";
      g.fillRect(0, 0, CELL * 2, CELL * 2);
      SIGNS.forEach(({ icon, title, lines, arrow, map, size: [width, height] }, i) => {
        const perMetre = CELL / Math.max(width, height);
        const [w, h] = [width * perMetre, height * perMetre];
        g.save();
        g.translate((i % 2) * CELL, Math.floor(i / 2) * CELL);
        g.beginPath();
        g.rect(0, 0, w, h);
        g.clip();
        g.fillStyle = "#f7efed";
        g.textBaseline = "top";
        const edge = 34;
        const write = (text: string, x: number, y: number, size: number, weight: number) => {
          g.font = `${weight} ${size}px ${family}`;
          const fit = Math.min(1, (w - edge - x) / g.measureText(text).width);
          g.font = `${weight} ${size * fit}px ${family}`;
          g.fillText(text, x, y);
        };
        const big = map ? 48 : 84;
        const glyph = (path: string, x: number, turn = 0) => {
          g.save();
          g.translate(x + big / 2, edge + big * 0.45);
          g.rotate((turn * Math.PI) / 180);
          g.scale(big / 21, big / 21);
          g.translate(-12, -12);
          g.lineWidth = 2;
          g.lineCap = g.lineJoin = "round";
          g.strokeStyle = "#f7efed";
          g.stroke(new Path2D(path));
          g.restore();
        };
        glyph(ICONS[icon], edge - big * 0.05);
        if (arrow !== undefined) glyph(ICONS.arrow, w - edge - big, arrow);
        write(title, edge + big * 1.2, edge, big, 600);
        lines.forEach((text, n) => write(text, edge, (map ? 88 : 146) + n * 60, map ? 26 : 44, 400));
        if (map) {
          g.translate(edge, 132);
          const scale = (w - edge * 2) / MAP.width;
          const showing = (h - 132 - edge) / scale; // metres from top to bottom, of which the footpath end matters most
          g.beginPath();
          g.rect(0, 0, w - edge * 2, h - 132 - edge);
          g.clip();
          g.scale(scale, scale);
          g.translate(-MAP.x, showing - 22);
          const shapes = mapShapes();
          const fill = (d: string, colour: string) => { g.fillStyle = colour; g.fill(new Path2D(d)); };
          const stroke = (d: string, colour: string, thick: number) => {
            g.strokeStyle = colour;
            g.lineWidth = thick;
            g.stroke(new Path2D(d));
          };
          g.fillStyle = "#8fbcc4";
          g.fillRect(MAP.x, MAP.z, MAP.width, MAP.depth);
          fill(shapes.sand, "#ecd9ab");
          fill(shapes.land, "#b7c48c");
          fill(shapes.bushes, "#7d9a63");
          stroke(shapes.path + shapes.link, "#fbf6ee", 2.4);
          fill(shapes.paved, "#fbf6ee");
          stroke(shapes.stairs, "#a8325c", 2.4);
          fill(`M${SIGNS[i].at.x - 2} ${SIGNS[i].at.z}a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z`, "#1b2230");
        }
        g.restore();
      });
    });
    faces.wrapS = faces.wrapT = THREE.ClampToEdgeWrapping;

    const posts: Box[] = [];
    const panels = SIGNS.map(({ at, yaw, size: [width, height], up }, i) => {
      const [ux, uz] = [Math.cos(yaw), -Math.sin(yaw)]; // along the panel
      const foot = groundY(at.x, at.z) - 0.3;
      const top = at.y + up + height / 2;
      const timber = 0x8b7d6d;
      for (const side of width > 1 ? [-1, 1] : [0]) {
        const reach = side * (width / 2 + 0.05);
        const behind = side ? 0 : 0.07; // a single post stands behind the panel
        posts.push({
          at: [at.x + ux * reach + uz * behind, (foot + top) / 2, at.z + uz * reach - ux * behind],
          size: [0.09, top + 0.06 - foot, 0.09], colour: timber, yaw,
        });
      }
      posts.push({ at: [at.x, at.y + up, at.z], size: [width + 0.02, height + 0.02, 0.04], colour: 0x4a4038, yaw });
      const panel = new THREE.PlaneGeometry(width, height);
      const scale = 0.5 / Math.max(width, height);
      const uv = panel.attributes.uv;
      for (let k = 0; k < uv.count; k++) {
        uv.setXY(k, (i % 2) * 0.5 + uv.getX(k) * width * scale, 1 - Math.floor(i / 2) * 0.5 - (1 - uv.getY(k)) * height * scale);
      }
      return panel.translate(0, 0, 0.026).rotateY(yaw).translate(at.x, at.y + up, at.z);
    });
    addBoxes(posts, groups.proposed, () => 0.5);
    const mesh = new THREE.Mesh(mergeGeometries(panels), patchMaterial(new THREE.MeshLambertMaterial({ map: faces }), "signs"));
    mesh.receiveShadow = true;
    groups.proposed.add(mesh);
  }
  addSigns();

  // ── Rocks ─────────────────────────────────────────────────────────────────
  /** A boulder: a sphere trimmed by random flat cuts. */
  function buildBoulder(detail: number) {
    const cuts = Array.from({ length: 13 }, () => ({
      normal: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
      depth: 0.62 + random() * 0.3,
    }));
    const geometry = new THREE.IcosahedronGeometry(1, detail);
    const position = geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).normalize();
      let reach = 1;
      for (const { normal, depth } of cuts) {
        const facing = v.dot(normal);
        if (facing > 0.05) reach = Math.min(reach, depth / facing);
      }
      v.multiplyScalar(reach);
      position.setXYZ(i, v.x, v.y, v.z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  function addRocks() {
    const rocks = buildRocks(random);
    const stone = patchMaterial(new THREE.MeshLambertMaterial(), "rock", {
      fragDecl: NOISE,
      // Warm grey with darker beds, pale lichen and a wet base near the sea.
      frag: `
        float grain_=n2(vW.xz*5.+vW.y*7.)*.5+n2(vW.xy*13.+vW.z*11.)*.5;
        float beds=n2(vec2(vW.y*5.+n2(vW.xz)*2.,2.));
        vec3 rock_=mix(vec3(.17,.135,.10),vec3(.40,.325,.235),grain_*.65+beds*.35);
        rock_=mix(rock_,vec3(.44,.42,.31),smoothstep(.66,.8,n2(vW.xz*2.3+vW.y*2.))*.6);
        diffuseColor.rgb*=rock_*mix(.5,1.,smoothstep(.3,1.,vW.y));`,
    });
    const large = [buildBoulder(3), buildBoulder(3), buildBoulder(3)];
    const small = [buildBoulder(1), buildBoulder(1)];
    const addShapes = (list: Rock[], shapes: THREE.BufferGeometry[], parent: THREE.Object3D) => {
      shapes.forEach((shape, s) => {
        const own = list.filter((_, i) => i % shapes.length === s);
        if (!own.length) return;
        const mesh = new THREE.InstancedMesh(shape, stone, own.length);
        own.forEach((rock, i) => {
          dummy.position.set(rock.x, rock.y, rock.z);
          dummy.rotation.set(0, rock.yaw, 0);
          dummy.scale.set(...rock.size);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          mesh.setColorAt(i, tint.setScalar(rock.tone));
        });
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        parent.add(mesh);
      });
    };
    const isLarge = (rock: Rock) => rock.size[0] > 0.6;
    for (const [list, parent] of [[rocks.both, scene], [rocks.existingOnly, groups.existing]] as const) {
      addShapes(list.filter(isLarge), large, parent);
      addShapes(list.filter((rock) => !isLarge(rock)), small, parent);
    }
  }
  addRocks();

  // ── Grass blades ──────────────────────────────────────────────────────────
  // A grid of tiles. Each has a detailed and a simple version that share the
  // same instances, so off-screen tiles are skipped and distant ones are cheap.
  const TILES = 8;
  const TILE_SIZE = 3.4;
  const FIELD = { left: -13.2, far: -18.2 };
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
      decl: "attribute vec4 aA,aB;attribute float aLift;",
      normal: `vec2 s_=vec2(cos(aA.z),sin(aA.z));
        vec3 objectNormal=normalize(vec3(-s_.y+s_.x*position.x*.55,.25,s_.x+s_.y*position.x*.55));`,
      vert: `float t=position.y,h=aA.w*(aB.w<0.?-aB.w*(1.-uPlan):mix(aB.w,1.,uGrown));
        vec2 f_=vec2(-s_.y,s_.x);
        vec3 b_=vec3(f_.x,0.,f_.y)*aB.y+blow(aA.xy,aB.x)*.75;
        float k_=t*t*h,w_0=h>0.?uW*${width}:0.;
        transformed=vec3(
          aA.x+s_.x*position.x*w_0+b_.x*k_,
          aB.z+aLift*(1.-uPlan)+h*t*(1.-.22*dot(b_,b_)*t),
          aA.y+s_.y*position.x*w_0+b_.z*k_);
        float dry=smoothstep(mix(.35,.74,uGrown),mix(.8,.98,uGrown),aB.x),v_=fract(aB.x*17.);
        vec3 tip=mix(mix(vec3(.17,.25,.055),vec3(.27,.33,.09),v_),vec3(.50,.39,.18),dry);
        vC=mix(vec3(.035,.045,.014),tip,smoothstep(0.,.85,t))*(.8+.4*fract(aB.x*7.));vTip=t;`,
    });
  const nearMaterial = bladeMaterial("blade-near", "1.");
  const farMaterial = bladeMaterial("blade-far", "1.6");

  /**
   * A blade's height today as a share of its proposed height. Grass is thicker
   * today, and shorter in the proposal, where heath has filled in. See aB above.
   */
  function shareToday(x: number, z: number) {
    const share = 1.15 + random() * 0.5;
    return builtOver(x, z, 0.3) ? -share : share;
  }

  type Tile = { centre: THREE.Vector3; near: THREE.Mesh; far: THREE.Mesh };
  const tiles: Tile[] = [];

  function buildTile(x0: number, z0: number): Tile {
    const a = new Float32Array(PER_TILE * 4);
    const b = new Float32Array(PER_TILE * 4);
    const lift = new Float32Array(PER_TILE);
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
          height *= grass.height;
          break;
        }
        height = 0;
      }
      a.set([x, z, random() * 6.283, height * (0.3 + random() * 0.32)], i * 4);
      b.set([random(), 0.12 + random() * 0.75, groundY(x, z) - 0.03, today], i * 4);
      lift[i] = groundLift(x, z);
    }

    const aA = new THREE.InstancedBufferAttribute(a, 4);
    const aB = new THREE.InstancedBufferAttribute(b, 4);
    const aLift = new THREE.InstancedBufferAttribute(lift, 1);
    const middle = [x0 + TILE_SIZE / 2, z0 + TILE_SIZE / 2] as const;
    const tileCentre = new THREE.Vector3(middle[0], groundY(...middle), middle[1]);
    const make = (shape: typeof NEAR_BLADE, material: THREE.Material) => {
      const geometry = new THREE.InstancedBufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(shape.position, 3));
      geometry.setIndex(shape.index);
      geometry.setAttribute("aA", aA);
      geometry.setAttribute("aB", aB);
      geometry.setAttribute("aLift", aLift);
      geometry.boundingSphere = new THREE.Sphere(tileCentre, TILE_SIZE * 0.71 + 2);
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
    uniforms.uW.value = 0.0105 * clamp(Math.sqrt(40_000 / quality.blades), 0.75, 1.7);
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
          vC=mix(vec3(.035,.045,.014),mix(vec3(.34,.29,.12),vec3(.25,.29,.085),uGrown),k_);`,
      },
    );

    type Clump = { x: number; z: number; s: number; a: number; colour: THREE.Color };
    const both: Clump[] = [];
    const existingOnly: Clump[] = [];
    const proposedOnly: Clump[] = [];
    const replaced: Clump[] = [];
    const COUNT = touch ? 6500 : 10_000;
    for (let placed = 0, tries = 0; placed < COUNT && tries < 80_000; tries++) {
      const inner = tries % 3 !== 0;
      const x = inner ? mix(-15, 17, random()) : mix(-34, 40, random());
      const z = inner ? mix(-24, 9, random()) : mix(-46, 14, random());
      const grass = grassAt(x, z);
      if (random() > grass.density) continue;
      const stair = nearestStair(x, z);
      // Keep tall clumps away from the viewpoint, where they would fill the lens.
      if (z > 0 && stair.distance < 1.3) continue;
      const clump: Clump = {
        x,
        z,
        s: (0.55 + random() * 0.55) * grass.height,
        a: random() * 3.14,
        colour: new THREE.Color().setScalar(0.75 + random() * 0.5),
      };
      // Heath replaces about half of the grass clumps in the proposal.
      const group = stair.distance < STAIR_HALF + 0.35 ? existingOnly : random() < 0.5 ? replaced : both;
      const clear = !onPath(x, z, 0.6);
      if (groundLift(x, z)) {
        // The ground is not the same height in both versions here, so each has its own.
        if (!onPath(x, z, 0.6, "existing")) existingOnly.push(clump);
        if (clear && group === both) proposedOnly.push(clump);
      } else if (clear) group.push(clump);
      placed++;
    }
    const add = (clumps: Clump[], parent: THREE.Object3D) => {
      const mesh = new THREE.InstancedMesh(crossed, material, clumps.length);
      clumps.forEach(({ x, z, s, a, colour }, i) => {
        dummy.position.set(x, groundY(x, z, parent === groups.existing ? "existing" : "proposed") - 0.04, z);
        dummy.rotation.set(0, a, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, colour);
      });
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      parent.add(mesh);
      plants.push(mesh);
      return mesh;
    };
    add(both, scene);
    add(existingOnly, groups.existing);
    add(proposedOnly, groups.proposed);
    return add(replaced, scene);
  }
  /** Grass that heath takes over as it grows. show() sets how much of it is left. */
  const replacedClumps = buildClumps();
  const allReplaced = replacedClumps.count;

  // ── Coastal heath ─────────────────────────────────────────────────────────
  /** Resizes each group of new plants to a stage of growth. */
  const growing: ((stage: (typeof GROWTH)[Year]) => void)[] = [];
  /** Low, wind-clipped bushes: leaf cards over a dark core. */
  function buildHeath() {
    // A spray of small pale leaves. Each bush tints it.
    const leaves = paintTexture(512, 512, (g) => {
      for (let i = 0; i < 560; i++) {
        const angle = random() * 6.283;
        const reach = Math.sqrt(random()) * 226;
        const shade = Math.floor(120 + random() * 135);
        g.save();
        g.translate(256 + Math.cos(angle) * reach, 256 + Math.sin(angle) * reach);
        g.rotate(angle + (random() - 0.5) * 1.5);
        g.fillStyle = `rgb(${shade},${shade},${Math.floor(shade * 0.86)})`;
        g.beginPath();
        g.ellipse(0, 0, 12 + random() * 9, 3.6 + random() * 2.8, 0, 0, 6.283);
        g.fill();
        g.restore();
      }
    });
    leaves.wrapS = leaves.wrapT = THREE.ClampToEdgeWrapping;

    const out = new THREE.Vector3();
    const facing = new THREE.Vector3(0, 0, 1);
    const spin = new THREE.Quaternion();
    /** Cards spread evenly over a dome one metre in radius. */
    const dome = (cards: number, size: number) =>
      mergeGeometries(
        Array.from({ length: cards }, (_, i) => {
          const up = 0.02 + 0.98 * ((i + 0.5) / cards);
          const angle = i * 2.39996 + random() * 0.5;
          const flat = Math.sqrt(1 - up * up);
          out.set(Math.cos(angle) * flat, up, Math.sin(angle) * flat);
          const card = new THREE.PlaneGeometry(size, size);
          card.rotateZ(random() * 6.283);
          // Leaning cards overlap like foliage instead of closing into a ball.
          const lean = out.clone();
          lean.x += (random() - 0.5) * 1.1;
          lean.y += (random() - 0.2) * 0.8;
          lean.z += (random() - 0.5) * 1.1;
          card.applyQuaternion(spin.setFromUnitVectors(facing, lean.normalize()));
          const reach = 0.78 + random() * 0.24;
          card.translate(out.x * reach, out.y * reach * 0.86, out.z * reach);
          return card;
        }),
      );
    const coreOf = (around: number, up: number) =>
      new THREE.SphereGeometry(0.8, around, up, 0, 6.2832, 0, 1.62).scale(1, 0.86, 1);

    const foliage = patchMaterial(
      new THREE.MeshLambertMaterial({
        map: leaves,
        side: THREE.DoubleSide,
        alphaTest: 0.4,
        alphaToCoverage: true,
      }),
      "heath",
      {
        leaf: 0.7,
        glow: 0.35,
        // Darker low down and inside, so each bush sits in its own shade.
        vert: `${roundNormals(-0.1, 1.1)}${sway(0.05, 1)}
          vC=vec3(mix(.34,1.25,smoothstep(.05,.85,position.y)))*mix(.7,1.,smoothstep(.7,1.,length(position)));`,
        // From above, sunlit leaf tips would otherwise turn the whole slope yellow.
        frag: "diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.59,.11))*vec3(.66,.95,.52),uFocus*.72);",
      },
    );
    const inside = patchMaterial(new THREE.MeshLambertMaterial(), "heath-core", {
      vert: "vC=vec3(.2);",
    });

    const palette = [
      [0.3, 0.3, 0.07], [0.42, 0.4, 0.1], [0.2, 0.25, 0.07], [0.13, 0.18, 0.055],
      [0.32, 0.36, 0.2], [0.5, 0.42, 0.13], [0.17, 0.2, 0.05],
    ];
    type Bush = { x: number; z: number; r: number; h: number; a: number; colour: THREE.Color; slow: boolean };
    const scatter = (
      count: number,
      box: [number, number, number, number],
      small: number,
      large: number,
      skip?: (x: number, z: number) => boolean,
    ) => {
      const kept: Bush[] = [];
      const planted: Bush[] = [];
      for (let placed = 0, tries = 0; placed < count && tries < count * 8; tries++) {
        const x = mix(box[0], box[1], random());
        const z = mix(box[2], box[3], random());
        if (skip?.(x, z) || random() > heathAt(x, z)) continue;
        if (slopeAt(x, z) > 1.15) continue;
        const r = mix(small, large, random() ** 1.6) * mix(0.7, 1, smoothstep(0.5, 6, coastAt(x, z).inland));
        const stair = nearestStair(x, z);
        if (stair.distance < STAIR_HALF + 0.15 + r * 0.85) continue;
        // Neighbouring bushes tend to be the same species.
        const patch = Math.floor((Math.sin(x * 0.55) + Math.sin(z * 0.47 + x * 0.2) + 2) * 1.5 + random() * 2.2);
        const [red, green, blue] = palette[patch % palette.length];
        const light = 0.8 + random() * 0.45;
        const bush: Bush = {
          x, z, r, h: r * (0.62 + random() * 0.4), a: random() * 6.283,
          colour: new THREE.Color(red * light, green * light, blue * light),
          slow: patch % palette.length === 2 || patch % palette.length === 3, // the dark green ones
        };
        const group = random() < heathToday(x, z) && !groundLift(x, z) ? kept : planted;
        const hidesSign = SIGNS.some((sign) => Math.hypot(sign.at.x - x, sign.at.z - z) < r + 0.7);
        if (!onPath(x, z, r * 1.25 + 0.6) && !hidesSign) group.push(bush);
        placed++;
      }
      return { kept, planted };
    };
    type Shape = { leaves: THREE.BufferGeometry; core: THREE.BufferGeometry };
    const add = (bushes: Bush[], shape: Shape, parent: THREE.Object3D) => {
      if (!bushes.length) return;
      for (const [geometry, material] of [[shape.leaves, foliage], [shape.core, inside]] as const) {
        const mesh = new THREE.InstancedMesh(geometry, material, bushes.length);
        const ground = bushes.map(({ x, z }) => groundY(x, z));
        const size = ({ fast, slow }: (typeof GROWTH)[Year]) => {
          bushes.forEach((bush, i) => {
            const [wide, high] = bush.slow ? slow : fast;
            const r = bush.r * wide;
            dummy.position.set(bush.x, ground[i] - 0.12 * r, bush.z);
            dummy.rotation.set(0, bush.a, 0);
            dummy.scale.set(r, bush.h * high, r);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
          });
          mesh.instanceMatrix.needsUpdate = true;
        };
        size(GROWTH[15]);
        if (parent === groups.proposed) growing.push(size);
        bushes.forEach(({ colour }, i) => mesh.setColorAt(i, colour));
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        parent.add(mesh);
        plants.push(mesh);
      }
    };

    const detailed = { leaves: dome(touch ? 26 : 38, 0.72), core: coreOf(8, 3) };
    const simple = { leaves: dome(11, 1.15), core: coreOf(5, 2) };
    const near = scatter(touch ? 900 : 1300, [-15, 18, -27, 12], 0.4, 1.15);
    const middle = scatter(touch ? 1100 : 1500, [-44, 48, -56, 16], 0.7, 1.7);
    const distant = scatter(touch ? 1700 : 2600, [14, 118, -118, 14], 1.1, 2.6);
    add(near.kept, detailed, scene);
    add(near.planted, detailed, groups.proposed);
    add([...middle.kept, ...distant.kept], simple, scene);
    add([...middle.planted, ...distant.planted], simple, groups.proposed);
    // The rest of the headland, around the areas planted above.
    const around = scatter(
      touch ? 2200 : 3400, [-90, 116, -60, 96], 1.1, 2.9,
      (x, z) => z < 15 && x > -43,
    );
    add([...around.kept, ...around.planted], simple, surrounds);
  }
  buildHeath();

  // ── Views ─────────────────────────────────────────────────────────────────
  // Both share one light, so each keeps its own shadow maps and swaps them in.
  const shadowMaps: Partial<Record<View, typeof sun.shadow.map>> = {};
  /** Views whose shadows no longer match. They are redrawn the next time that view is. */
  const stale = new Set<View>(["existing", "proposed"]);
  let year: Year = 15;

  function show(view: View) {
    groups.existing.visible = view === "existing";
    groups.proposed.visible = view === "proposed";
    uniforms.uPlan.value = view === "proposed" ? 1 : 0;
    uniforms.uGrown.value = view === "proposed" ? GROWTH[year].cover : 0;
    replacedClumps.count = Math.round(allReplaced * (1 - uniforms.uGrown.value));
    sun.shadow.map = shadowMaps[view] ?? null;
    if (!maps || !painted) return;
    uniforms.uTerrain.value = maps.terrain[view];
    uniforms.uPaint.value = painted.maps[view];
  }

  function redrawShadows() {
    stale.add("existing").add("proposed");
  }

  function setYear(next: Year) {
    if (next === year) return;
    year = next;
    growing.forEach((size) => size(GROWTH[year]));
    stale.add("proposed");
  }

  function setSun(at: SunAt | null) {
    placeSun(at);
    redrawShadows();
  }

  // ── Overlays ──────────────────────────────────────────────────────────────
  let overlay: OverlayId = "none";
  let analysis: Promise<Analysis | null> | undefined;
  let maps: Analysis | null = null;
  /** Only the overlay on screen is kept, because each one takes about 30 MB. */
  let painted: { overlay: OverlayId; maps: Pair } | null = null;
  const discardPainted = () => {
    if (painted) Object.values(painted.maps).forEach((map) => map.dispose());
    painted = null;
    uniforms.uPaint.value = null; // or the next frame would load the old map again
  };

  async function setOverlay(next: OverlayId) {
    overlay = next;
    if (next !== "none" && !maps) {
      analysis ??= analyse(() => disposed);
      const ready = await analysis.catch((error: unknown) => {
        analysis = undefined; // so that choosing an overlay again tries again
        throw error;
      });
      if (!ready || disposed) return;
      if (!maps) {
        maps = ready;
        Object.values(ready.terrain).forEach(track);
      }
    }
    // The visitor may have picked another one while the maps were being made.
    if (overlay === "none") discardPainted();
    else if (maps && painted?.overlay !== overlay) {
      const fresh = maps.paint(overlay);
      discardPainted();
      painted = { overlay, maps: fresh };
    }
    const wasBare = isBare();
    uniforms.uOver.value = OVERLAY_CODES[overlay];
    if (isBare() === wasBare) return;
    plants.forEach((plant) => (plant.visible = !isBare()));
    showTiles();
    // Shadows are drawn once and kept, so redraw them with or without the plants.
    redrawShadows();
  }

  // ── Camera controls ───────────────────────────────────────────────────────
  type Pose = { azimuth: number; polar: number; distance: number; target: THREE.Vector3; focus: number };
  /** Turns a viewpoint's eye and target into angles around the target. */
  function poseOf({ id, eye, target }: Viewpoint): Pose {
    const from = new THREE.Vector3(...eye);
    const to = new THREE.Vector3(...target);
    const arm = from.sub(to);
    const distance = arm.length();
    return { azimuth: Math.atan2(arm.x, arm.z), polar: Math.acos(arm.y / distance), distance, target: to, focus: id === "aerial" ? 1 : 0 };
  }
  let viewpoint = VIEWPOINTS[0];
  let home = poseOf(viewpoint);
  const orbit: Pose = { ...home, target: home.target.clone() };
  const aim = new THREE.Vector3();
  let flight: { from: Pose; began: number } | null = null;
  let wheelZooms = false;

  function setViewpoint(id: ViewpointId) {
    viewpoint = VIEWPOINTS.find((view) => view.id === id) ?? VIEWPOINTS[0];
    home = poseOf(viewpoint);
    // Take the short way round, whichever way the visitor has turned.
    const turns = Math.round((orbit.azimuth - home.azimuth) / (Math.PI * 2));
    home.azimuth += turns * Math.PI * 2;
    flight = { from: { ...orbit, target: orbit.target.clone() }, began: clock };
  }
  function fly() {
    if (!flight) return;
    const t = reducedMotion ? 1 : clamp((clock - flight.began) / 1.8, 0, 1);
    const k = smoothstep(0, 1, t);
    orbit.azimuth = mix(flight.from.azimuth, home.azimuth, k);
    orbit.polar = mix(flight.from.polar, home.polar, k);
    orbit.distance = mix(flight.from.distance, home.distance, k);
    orbit.focus = mix(flight.from.focus, home.focus, k);
    orbit.target.lerpVectors(flight.from.target, home.target, k);
    if (t === 1) flight = null;
  }
  const nudge = (azimuth: number, polar: number, zoom = 1) => {
    if (flight) {
      // Taking hold mid-flight goes straight to the new position.
      Object.assign(orbit, { ...home, target: orbit.target.copy(home.target) });
      flight = null;
    }
    const { turn, tilt, zoom: reach } = viewpoint;
    orbit.azimuth = clamp(orbit.azimuth + azimuth, home.azimuth - turn, home.azimuth + turn);
    orbit.polar = clamp(orbit.polar + polar, tilt[0], tilt[1]);
    orbit.distance = clamp(orbit.distance * zoom, home.distance * reach[0], home.distance * reach[1]);
    onMove?.();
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
  // Inside the page, a plain scroll moves the page. Trackpad pinches arrive as Ctrl + scroll.
  const onWheel = (e: WheelEvent) => {
    if (!wheelZooms && !e.ctrlKey && !e.metaKey) return;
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
    const limit = Math.sqrt(MAX_PIXELS / (width * height));
    renderer.setPixelRatio(Math.min(quality.pixelRatio, limit));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < height * 1.1 ? 64 : 50;
    camera.updateProjectionMatrix();
  }

  function placeCamera() {
    fly();
    // A slow drift shows the scene is live. Skipped for reduced motion and the aerial view.
    const still = reducedMotion || viewpoint.id === "aerial";
    const azimuth = orbit.azimuth + (still ? 0 : Math.sin(clock * 0.2) * 0.02);
    // On portrait screens the aerial view stands further back to fit the site in, and shifts it above the buttons.
    const back = viewpoint.id === "aerial" ? clamp(1.25 / camera.aspect, 1, 1.75) : 1;
    const distance = orbit.distance * back;
    aim.copy(orbit.target).setZ(orbit.target.z + (back - 1) * 12);
    const across = distance * Math.sin(orbit.polar);
    camera.position.set(
      aim.x + across * Math.sin(azimuth),
      aim.y + distance * Math.cos(orbit.polar),
      aim.z + across * Math.cos(azimuth),
    );
    camera.position.y = Math.max(
      camera.position.y,
      groundY(camera.position.x, camera.position.z) + 1.5,
    );
    camera.lookAt(aim);
    uniforms.uFocus.value = outline.material.opacity = orbit.focus;
    outline.visible = orbit.focus > 0;
    sky.position.copy(camera.position);
  }

  const spot = new THREE.Vector3();
  let lastPlaces = "";
  function reportPlaces() {
    if (!onPlaces || (!orbit.focus && !lastPlaces)) return;
    const labels = uniforms.uOver.value === OVERLAY_CODES[overlay] ? PLACES[overlay] : [];
    camera.updateMatrixWorld();
    const now: PlacesOnScreen = Array.from({ length: MAX_PLACES }, (_, i) => {
      const label = labels[i];
      if (!label || orbit.focus < 1) return null;
      const { x, y } = spot.set(label.x, label.y ?? groundY(label.x, label.z) + 0.3, label.z).project(camera);
      const across = (x + 1) / 2;
      const wrongSide = label.only === "proposed" ? across < split : label.only === "existing" && across > split;
      if (wrongSide || Math.abs(x) >= 1 || Math.abs(y) >= 1) return null;
      return { text: label.text, across, down: (1 - y) / 2 };
    });
    const key = now.map((label) => label && `${label.text},${label.across},${label.down}`).join("|");
    if (key !== lastPlaces) onPlaces(now);
    lastPlaces = orbit.focus ? key : "";
  }

  function showTiles() {
    for (const tile of tiles) {
      const close = camera.position.distanceTo(tile.centre) < 8;
      tile.near.visible = close && !isBare();
      tile.far.visible = !close && !isBare();
    }
  }

  function draw() {
    renderer.info.reset();
    placeCamera();
    reportPlaces();

    surrounds.visible = viewpoint.id === "aerial" || camera.position.y > 30;
    showTiles();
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
      if (stale.delete(view)) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      shadowMaps[view] = sun.shadow.map; // made by the first render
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
    onFrameRate?.({
      fps,
      sharpness: renderer.getPixelRatio() / startRatio,
      grass: quality.blades / MAX_BLADES,
      triangles: renderer.info.render.triangles,
      drawCalls: renderer.info.render.calls,
    });
    rate.since = now;
    rate.frames = 0;
    rate.slow = fps < 28 ? rate.slow + 1 : 0;
    if (rate.slow < 2) return;
    rate.slow = 0;
    if (quality.pixelRatio > 0.75) {
      quality.pixelRatio = Math.max(0.75, renderer.getPixelRatio() * 0.8);
      resize();
    } else if (quality.blades > 10_000) {
      quality.blades = Math.max(10_000, quality.blades * 0.6);
      applyBladeCount();
    }
  }

  function stop(error?: unknown) {
    pause();
    started = false;
    onFailure?.(error);
  }
  /** Stops the scene on the first error, rather than repeating it every frame. */
  function guard(work: () => void) {
    try {
      work();
    } catch (error) {
      stop(error);
    }
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    guard(() => step(now));
  }
  function step(now: number) {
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
    stop();
  };
  const resizeObserver = new ResizeObserver(() => {
    guard(() => {
      resize();
      if (started) draw(); // resizing clears the canvas
    });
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
    shadowMaps.existing?.dispose();
    shadowMaps.proposed?.dispose();
    discardPainted();
    disposables.forEach((item) => item.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  const ready = Promise.resolve().then(() => {
    if (disposed) return;
    applyBladeCount();
    resize();
    placeCamera();
    draw();
    started = true;
    play();
  });

  const setSplit = (value: number) => {
    split = clamp(value, 0, 1);
  };

  const setWheelZooms = (on: boolean) => {
    wheelZooms = on;
  };

  return { ready, setSplit, setViewpoint, setOverlay, setYear, setSun, setWheelZooms, dispose };
}
