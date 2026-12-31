// Aerial view of the real Bells Beach coastline (plain Three.js, no React).
//
// The land, waterline, rock platforms, roads and tracks come from open map data:
// scripts/build-bells-map.mjs makes the images in public/projects/bells/, with
// the land already painted, so that slow devices have little to do. Water colour,
// surf and the texture of the bush are drawn by eye, not measured.
// The data licences require the credit shown on the page.
//
// Units are metres. +X is east, +Y is up, north is -Z, and the origin is the
// centre of the opening view.

import * as THREE from "three";

const SIZE = { width: 1879, height: 1665 }; // metres covered by the images
const CENTRE = { east: 934, south: 957 }; // of the opening view, from the north-west corner
const FRAME = { width: 1190, height: 669, portraitWidth: 620 }; // metres in view at the start

/** Places to label: latitude, longitude and height, which build-bells-map.mjs prints. */
const PLACES = {
  "Bells stairs": [-38.3691, 144.28195, 12],
  "Winki stairs": [-38.36687, 144.28583, 18.2],
  "Rocky Point": [-38.36835, 144.2852, 0.3],
} as const;
export type Place = keyof typeof PLACES;
export const PLACE_NAMES = Object.keys(PLACES) as Place[];

const GIVE_UP_AFTER = 60_000; // ms for the first images to download
const SLOW_FPS = 28;
const IDLE_AFTER = 1500; // ms without input before the water drops to 30 frames a second

/** Why the view stopped: no 3D support, a failed download, or a failure while running. */
export type Failure = "unsupported" | "network" | "stopped";
export class AerialError extends Error {
  constructor(readonly reason: Failure, message: string) {
    super(message);
  }
}

export type AerialScene = {
  ready: Promise<void>;
  dispose: () => void;
};

// Noise comes from one small repeating picture. Working it out for every pixel
// was most of the cost of a frame.
const NOISE = /* glsl */ `
  uniform sampler2D uNoise;
  float fbm(vec2 p){return texture2D(uNoise,p/16.).r;}
  float n2(vec2 p){return texture2D(uNoise,p/64.).g;}`;

/** Red: soft clouds that repeat every 16 units. Green: plain noise that repeats every 64. */
function noisePicture() {
  const size = 512;
  const random = Uint8Array.from({ length: 65536 }, ((seed) => () => (seed = (seed * 16807) % 2147483647) >> 8)(11));
  const smooth = (v: number) => v * v * (3 - 2 * v);
  const lattice = (x: number, y: number, period: number, layer: number) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = smooth(x - i);
    const at = (a: number, b: number) => random[(((b % period) * 256 + (a % period)) + layer * 7919) & 65535] / 255;
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return top + (bottom - top) * smooth(y - j);
  };
  const data = new Uint8Array(size * size * 2);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let clouds = 0;
      for (let octave = 0; octave < 5; octave++) {
        const period = 16 << octave;
        clouds += lattice((x / size) * period, (y / size) * period, period, octave) * 0.5 ** (octave + 1);
      }
      data[(y * size + x) * 2] = clouds * 255;
      data[(y * size + x) * 2 + 1] = lattice(x / 8, y / 8, 64, 9) * 255;
    }
  }
  return new THREE.DataTexture(data, size, size, THREE.RGFormat);
}

/** Lifts a flat sheet to the measured ground. Read here, as privacy browsers alter pixels read by a page. */
const LIFT = /* glsl */ `
  varying vec2 vPos;uniform sampler2D uHeight;uniform vec2 uSize;uniform float uSea;
  void main(){
    vPos=position.xz+vec2(${CENTRE.east}.,${CENTRE.south}.);
    vec3 at=position;
    if(uSea<.5){
      ivec2 cells=textureSize(uHeight,0);
      vec4 h=texelFetch(uHeight,clamp(ivec2(vPos/uSize*vec2(cells)),ivec2(0),cells-1),0);
      at.y=(floor(h.r*255.+.5)*256.+floor(h.g*255.+.5))*.02;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);
  }`;

/** The sea, and the edge of the page beyond the mapped land. */
const SURFACE = /* glsl */ `
  varying vec2 vPos;
  uniform sampler2D uLand,uField;uniform vec2 uSize;uniform vec3 uEdge;uniform float uT,uSea;
  ${NOISE}
  void main(){
    vec2 p=vPos,uv=p/uSize;
    vec3 f=texture2D(uField,clamp(uv,.001,.999)).rgb;
    float near=(f.r-.5)*64.,d=mix(near,f.g*400.,smoothstep(18.,30.,near));
    vec2 out_=max(vec2(0.),max(-p,p-uSize));d+=length(out_);

    // Colour by distance out, as a stand-in for depth. A sandy floor glows in the bay.
    float big=fbm(p*.006+vec2(uT*.004,0.)),mid=fbm(p*.022);
    vec2 bay=(p-vec2(960.,1062.))/vec2(255.,235.);bay=mat2(.8,.6,-.6,.8)*bay;
    float sandy=smoothstep(1.25,.15,length(bay*vec2(1.,1.15))+(big-.5)*.9);
    vec3 deep=mix(vec3(.030,.180,.245),vec3(.040,.255,.300),big);
    vec3 c=mix(mix(vec3(.105,.375,.355),vec3(.060,.300,.320),mid),deep,smoothstep(90.,360.,d+(big-.5)*150.));
    c=mix(c,vec3(.110,.530,.480),sandy*.85);
    c=mix(vec3(.420,.560,.450),c,smoothstep(2.,46.,d+(mid-.5)*30.));

    // Rock platforms: measured above low water, then carried on underneath it.
    float inBay=smoothstep(1.35,1.,length((p-vec2(820.,985.))*mat2(.76,-.65,.65,.76)/vec2(210.,120.)));
    float reefy=(1.-inBay)*smoothstep(125.,15.,d+(fbm(p*.03+5.)-.5)*95.);
    float cracks=fbm(p*vec2(.16,.16)+fbm(p*.05)*4.);
    vec3 weed=mix(vec3(.225,.330,.250),vec3(.420,.480,.345),smoothstep(.3,.7,cracks));
    c=mix(c,weed,reefy*.62);
    float platform=smoothstep(.12,.6,f.b+(cracks-.5)*.5)*step(-4.,near)*(1.-inBay);
    vec3 stone=mix(vec3(.270,.270,.205),vec3(.480,.450,.330),smoothstep(.25,.75,cracks*.7+.3*fbm(p*.7)));
    c=mix(c,stone,platform*.8);

    // Swell lines from the south-west, then broken water where they meet the shallows.
    vec2 swell=normalize(vec2(.62,-.78));
    float along=dot(p,swell)+(big-.5)*60.;
    float chop=fbm(p*.11+vec2(uT*.05,-uT*.07));
    c*=1.+.028*sin(along*.17-uT*.5+(mid-.5)*7.)*smoothstep(20.,160.,d)+.20*(chop-.5)+.16*(n2(p*.55+uT*.2)-.5);
    float bend=d+(fbm(p*.013)-.5)*46.;
    float set=bend/64.+uT*.028,ahead=fract(set),id=floor(set);
    float where=smoothstep(.55,.66,n2(p*.0125+id*7.3))*smoothstep(165.,110.,d)*smoothstep(12.,30.,d);
    float lace=smoothstep(.36,.66,fbm(p*.22+vec2(uT*.03)));
    float lip=smoothstep(.0,.03,ahead)*smoothstep(.13,.04,ahead);
    float trail=smoothstep(.03,.08,ahead)*smoothstep(.50,.08,ahead)*lace*.55;
    float swash=smoothstep(2.6,.4,abs(near-2.2-1.6*sin(uT*.35+p.x*.03)-(chop-.5)*7.))*(.35+.65*lace)*mix(.45,.85,inBay);
    float slop=platform*smoothstep(.60,.80,fbm(p*.13+vec2(uT*.04)))*.28;
    float foam=clamp(max(max(lip*(.55+.45*lace),trail)*where,max(swash,slop)),0.,1.);
    c=mix(c,vec3(.93,.95,.94),foam*.92);

    if(uSea<.5){
      vec3 land=texture2D(uLand,uv).rgb;
      c=mix(land,c,smoothstep(-.9,.9,near+(chop-.5)*2.));
    }
    // Fades to the page where the map runs out.
    vec2 rim=min(p,uSize-p);
    float inland=smoothstep(10.,-40.,near);
    float fade=uSea>.5?0.:smoothstep(150.,10.,min(rim.x,rim.y))*inland;
    c=mix(c,uEdge,max(fade,smoothstep(500.,1500.,length(out_))));
    gl_FragColor=vec4(c,1.);
  }`;

async function picture(name: string, signal: AbortSignal) {
  try {
    const response = await fetch(`/projects/bells/${name}.webp`, { signal });
    if (!response.ok) throw new Error(`${response.status} for ${name}`);
    return await createImageBitmap(await response.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  } catch (error) {
    throw new AerialError("network", `Could not load ${name}: ${error}`);
  }
}

export function createAerialScene(host: HTMLElement, { onLabels, onFailure }: {
  /** Called when the camera moves, with each place's position as a share of the view. */
  onLabels?: (at: Record<Place, [x: number, y: number]>) => void;
  /** Called if the view stops after it has started. */
  onFailure?: (reason: Failure, error?: unknown) => void;
} = {}): AerialScene {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(pointer: coarse)").matches;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: false, antialias: true });
  if (!context) throw new AerialError("unsupported", "WebGL 2 is not available in this browser");
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.debug.onShaderError = (gl, program, _vertex, fragment) => {
    throw new Error(`Shader failed: ${gl.getProgramInfoLog(program)} ${gl.getShaderInfoLog(fragment)}`);
  };
  renderer.setClearColor(0x10141e);
  canvas.style.cssText = "display:block;width:100%;height:100%";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 9000);
  const disposables: { dispose: () => void }[] = [renderer];
  const keep = <T extends { dispose: () => void }>(item: T) => (disposables.push(item), item);
  let disposed = false;
  let frame = 0;
  const downloads = new AbortController();
  let compiling: Promise<unknown> = Promise.resolve();

  // Quality, lowered by watchFrameRate() on devices that struggle.
  let sharpness = 1.5;
  /** Too slow even at the lowest sharpness: the water stands still, and only camera moves are drawn. */
  let calm = false;

  // ── Camera ────────────────────────────────────────────────────────────────
  const orbit = { turn: 0, tilt: 0.001, zoom: 1 };
  const pan = new THREE.Vector3(); // the point the camera looks at
  let opening = 1;
  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, sharpness, Math.sqrt(5_000_000 / (width * height))));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // Wide screens match the photo's framing. Tall ones keep the bay and both stairs in view.
    const tall = Math.max(FRAME.portraitWidth / camera.aspect, FRAME.height);
    opening = Math.min(tall, FRAME.width / camera.aspect, 1330) / 2 / Math.tan((camera.fov * Math.PI) / 360);
  }
  const point = new THREE.Vector3();
  let last = "";
  function placeCamera() {
    const distance = opening * orbit.zoom;
    const out = distance * Math.sin(orbit.tilt);
    camera.position.set(pan.x + out * Math.sin(orbit.turn), distance * Math.cos(orbit.tilt), pan.z + out * Math.cos(orbit.turn));
    camera.up.set(-Math.sin(orbit.turn), 0, -Math.cos(orbit.turn));
    camera.lookAt(pan);
    const key = [distance, orbit.turn, orbit.tilt, camera.aspect].join();
    if (key === last) return false;
    last = key;
    camera.updateMatrixWorld();
    onLabels?.(Object.fromEntries(PLACE_NAMES.map((name) => {
      const [lat, lon, height] = PLACES[name];
      const east = (lon - 144.2735) * 87396;
      const south = (-38.3602 - lat) * 110998;
      point.set(east - CENTRE.east, height, south - CENTRE.south).project(camera);
      return [name, [(point.x + 1) / 2, (1 - point.y) / 2]];
    })) as Record<Place, [number, number]>);
    return true;
  }

  const clamp = THREE.MathUtils.clamp;
  const pointers = new Map<number, [number, number]>();
  let pinch = 0;
  const zoomBy = (factor: number) => { orbit.zoom = clamp(orbit.zoom * factor, 0.3, 1); };
  const onDown = (e: PointerEvent) => {
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    pinch = 0;
    host.setPointerCapture(e.pointerId);
  };
  const onDrag = (e: PointerEvent) => {
    const was = pointers.get(e.pointerId);
    if (!was) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size > 1) {
      const [a, b] = [...pointers.values()];
      const spread = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch && spread) zoomBy(pinch / spread);
      pinch = spread;
      return;
    }
    orbit.turn = clamp(orbit.turn - (e.clientX - was[0]) * 0.004, -0.9, 0.9);
    orbit.tilt = clamp(orbit.tilt - (e.clientY - was[1]) * 0.004, 0.001, 0.95);
  };
  const onUp = (e: PointerEvent) => { pointers.delete(e.pointerId); pinch = 0; };
  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoomBy(e.deltaY > 0 ? 1.06 : 0.94);
  };
  const KEYS: Record<string, () => void> = {
    ArrowLeft: () => { orbit.turn = clamp(orbit.turn - 0.08, -0.9, 0.9); },
    ArrowRight: () => { orbit.turn = clamp(orbit.turn + 0.08, -0.9, 0.9); },
    ArrowUp: () => { orbit.tilt = clamp(orbit.tilt - 0.06, 0.001, 0.95); },
    ArrowDown: () => { orbit.tilt = clamp(orbit.tilt + 0.06, 0.001, 0.95); },
    "+": () => zoomBy(0.92), "=": () => zoomBy(0.92), "-": () => zoomBy(1.08),
  };
  const onKey = (e: KeyboardEvent) => {
    if (!KEYS[e.key] || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    KEYS[e.key]();
  };

  // ── Frame loop ────────────────────────────────────────────────────────────
  const time = { value: 0 };
  let previous = 0;
  let started = false;
  let visible = true;
  let input = 0;
  let drawn = 0;
  const rate = { since: 0, frames: 0, slow: 0 };
  function stop(error?: unknown) {
    cancelAnimationFrame(frame);
    frame = 0;
    started = false;
    onFailure?.("stopped", error);
  }
  function draw() {
    const moved = placeCamera();
    if (moved || !calm) renderer.render(scene, camera);
  }
  function watchFrameRate(now: number) {
    if (calm) return;
    rate.since ||= now;
    rate.frames++;
    const seconds = (now - rate.since) / 1000;
    if (seconds < 1) return;
    const fps = (rate.frames - 1) / seconds;
    Object.assign(rate, { since: now, frames: 1, slow: fps < SLOW_FPS ? rate.slow + 1 : 0 });
    // One slow second can be another program's fault, but not one this slow.
    if (rate.slow < 2 && fps > 8) return;
    rate.slow = 0;
    const current = renderer.getPixelRatio();
    if (current > 0.6 && fps > 8) sharpness = Math.max(0.6, current * 0.75);
    else {
      calm = true;
      if (fps <= 8) sharpness = Math.min(current, 0.6);
    }
    resize();
    renderer.render(scene, camera);
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    try {
      watchFrameRate(now);
      if (now - input > IDLE_AFTER && now - drawn < 30) return;
      if (!still) time.value += Math.min(now - (previous || now), 100) / 1000;
      previous = drawn = now;
      draw();
    } catch (error) {
      stop(error);
    }
  }
  const play = () => {
    if (frame || disposed || !started || !visible || document.hidden) return;
    previous = 0;
    Object.assign(rate, { since: 0, frames: 0, slow: 0 });
    frame = requestAnimationFrame(tick);
  };
  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const onVisibility = () => {
    if (document.hidden) pause();
    else play();
  };
  const onScreen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) play();
    else pause();
  });
  const onInput = () => { input = performance.now(); };
  const INPUTS = ["pointerdown", "pointermove", "wheel", "keydown"] as const;
  const onLost = (e: Event) => { e.preventDefault(); stop(); };
  const observer = new ResizeObserver(() => {
    if (!started) return;
    try {
      resize();
      placeCamera();
      renderer.render(scene, camera); // resizing clears the canvas
    } catch (error) {
      stop(error);
    }
  });

  canvas.addEventListener("webglcontextlost", onLost);

  // ── Build ─────────────────────────────────────────────────────────────────
  /** Rows run north to south, so v = 0 is the north edge. */
  function texture(bitmap: ImageBitmap, filter: THREE.MagnificationTextureFilter = THREE.LinearFilter) {
    const made = keep(new THREE.Texture(bitmap));
    made.flipY = false;
    made.generateMipmaps = false;
    made.magFilter = made.minFilter = filter;
    made.onUpdate = () => bitmap.close();
    made.needsUpdate = true;
    return made;
  }
  function landTexture(bitmap: ImageBitmap) {
    const made = texture(bitmap);
    made.generateMipmaps = true;
    made.minFilter = THREE.LinearMipmapLinearFilter;
    made.anisotropy = 8;
    return made;
  }

  async function build() {
    const timer = setTimeout(() => downloads.abort(), GIVE_UP_AFTER);
    const [heights, field, land] = await Promise.all(["height", "field", "land-2048"].map((name) => picture(name, downloads.signal)))
      .finally(() => clearTimeout(timer));
    if (disposed) return;

    const uNoise = { value: keep(noisePicture()) };
    Object.assign(uNoise.value, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
    const uLand: { value: THREE.Texture } = { value: landTexture(land) };
    const uniforms = {
      uNoise, uLand, uT: time,
      uHeight: { value: texture(heights, THREE.NearestFilter) },
      uField: { value: texture(field) },
      uSize: { value: new THREE.Vector2(SIZE.width, SIZE.height) },
      uEdge: { value: new THREE.Vector3(0.063, 0.078, 0.118) },
    };
    const surface = (uSea: number) => keep(new THREE.ShaderMaterial({ uniforms: { ...uniforms, uSea: { value: uSea } }, vertexShader: LIFT, fragmentShader: SURFACE }));
    const detail = touch ? 0.5 : 1;
    const shape = keep(new THREE.PlaneGeometry(SIZE.width, SIZE.height, Math.round(391 * detail), Math.round(291 * detail)));
    shape.rotateX(-Math.PI / 2).translate(SIZE.width / 2 - CENTRE.east, 0, SIZE.height / 2 - CENTRE.south);
    const ground = new THREE.Mesh(shape, surface(0));
    ground.frustumCulled = false; // its real height is only known to the graphics card
    const open = keep(new THREE.PlaneGeometry(9000, 9000));
    open.rotateX(-Math.PI / 2).translate(0, -3, 0);
    scene.add(ground, new THREE.Mesh(open, surface(1)));

    resize();
    placeCamera();
    // Prepares the shaders in the background where the browser can, so the page does not freeze.
    compiling = renderer.compileAsync(scene, camera);
    await compiling;
    if (disposed) return;
    renderer.render(scene, camera);

    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointermove", onDrag);
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onUp);
    host.addEventListener("wheel", onWheel, { passive: false });
    host.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);
    INPUTS.forEach((name) => host.addEventListener(name, onInput, { passive: true }));
    started = true;
    observer.observe(host);
    onScreen.observe(host);
    play();

    // Large screens swap in a sharper picture once the view is already running.
    if (touch || canvas.width < 1200) return;
    picture("land-3072", downloads.signal).then((bitmap) => {
      if (disposed || calm) return bitmap.close();
      const soft = uLand.value;
      uLand.value = landTexture(bitmap);
      soft.dispose();
    }).catch(() => {}); // the first picture stays
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    downloads.abort();
    observer.disconnect();
    onScreen.disconnect();
    INPUTS.forEach((name) => host.removeEventListener(name, onInput));
    host.removeEventListener("pointerdown", onDown);
    host.removeEventListener("pointermove", onDrag);
    host.removeEventListener("pointerup", onUp);
    host.removeEventListener("pointercancel", onUp);
    host.removeEventListener("wheel", onWheel);
    host.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.remove();
    // Three.js throws if its programs are freed while it is still preparing them.
    const free = () => {
      disposables.reverse().forEach((item) => item.dispose());
      renderer.forceContextLoss();
    };
    compiling.then(free, free);
  }

  return { ready: build(), dispose };
}
