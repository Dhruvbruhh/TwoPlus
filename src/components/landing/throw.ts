import * as THREE from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

/**
 * The Discobolus throws a bumper plate, and the plate flies through the page.
 *
 * One canvas sits between section backgrounds and section content. It paints
 * two full-screen worlds (a baroque sky, then a boxing ring), and it draws the
 * statues and the plate wherever the page asks for them:
 *   [data-act="throw" | "fight" | "night"]   tall sections that drive the big moves
 *   [data-plate="red"]                       a spot the plate comes to rest on, in that colour
 *   [data-plate][data-last]                  where it lands when the thrower lets go again after the night
 *   [data-statue="head" | "wrestlers"]       a box that a statue stands in
 *
 * Statue scans: SMK, National Gallery of Denmark (KAS1074, KAS701, KAS403), public domain.
 * Paintings: Pietro Bardellino and George Bellows, Cleveland Museum of Art, CC0.
 */

const DIR = "/landing/marble/";
const PAINT = { red: "#a81a1a", white: "#e9e7e2", ink: "#1d1c1b" };
type Paint = keyof typeof PAINT;

const FOV = 30;
const DIST = 1 / Math.tan((FOV / 2) * THREE.MathUtils.DEG2RAD); // the screen is 2 units tall at z = 0
const { lerp, clamp } = THREE.MathUtils;
const step = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Where the scan holds its discus, measured from the scan. Statue units: feet at 0, 1 tall.
const GRIP = new THREE.Vector3(-0.2214, 0.909, 0.0889);
const GRIP_FACING = new THREE.Vector3(0.439, 0.139, 0.888).normalize();
const GRIP_R = 0.099;

/* ---------- Loading */

/** Scans are packed as: counts, int16 positions, int8 normals + occlusion, uint16 indices. */
async function scan(name: string) {
  const res = await fetch(`${DIR}${name}.bin`);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const buf = await res.arrayBuffer();
  const [verts, count] = new Uint32Array(buf, 0, 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Int16Array(buf, 8, verts * 3), 3, true));
  const shade = new THREE.InterleavedBuffer(new Int8Array(buf, 8 + verts * 6, verts * 4), 4);
  geo.setAttribute("normal", new THREE.InterleavedBufferAttribute(shade, 3, 0, true));
  const open = new Uint8Array(verts);
  const bytes = new Uint8Array(buf, 8 + verts * 6, verts * 4);
  for (let i = 0; i < verts; i++) open[i] = bytes[i * 4 + 3];
  geo.setAttribute("open", new THREE.BufferAttribute(open, 1, true));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, 8 + verts * 10, count), 1));
  geo.computeBoundingSphere();
  return geo;
}

const NOISE = /* glsl */ `
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

// The thrower wears gym shorts: everything near a thigh, between waistband and hem.
const SHORTS = /* glsl */ `
vec2 along(vec3 p, vec3 a, vec3 b){ vec3 d = b - a; float t = dot(p-a,d)/dot(d,d); return vec2(t, distance(p, a + d*clamp(t,0.,1.))); }
vec2 shorts(vec3 p){
  vec2 l = along(p, vec3(-.075,.525,.03), vec3(.08,.335,.045));
  vec2 r = along(p, vec3(-.065,.515,-.05), vec3(.045,.31,-.075));
  vec2 k = l.y < r.y ? l : r;
  float waist = dot(p - vec3(-.07,.6,0.), normalize(vec3(-.42,-.9,0.)));
  float e = .0016;
  float on = smoothstep(-e,e,waist) * smoothstep(e*4.,-e*4.,k.x-.6) * step(k.y,.135);
  float trim = max(smoothstep(e,-e,waist-.018), smoothstep(-e*4.,e*4.,k.x-.53));
  return vec2(on, trim);
}`;

function marble(dressed: boolean) {
  const mat = new THREE.MeshStandardMaterial({ color: "#f2f1ee", roughness: 0.36 });
  mat.customProgramCacheKey = () => (dressed ? "marble-dressed" : "marble");
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float open; varying float vOpen; varying vec3 vAt;${dressed ? SHORTS : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvOpen = open; vAt = position;${dressed ? "transformed += normal * .005 * shorts(position).x;" : ""}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying float vOpen; varying vec3 vAt;${NOISE}${dressed ? SHORTS : ""}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float vein = noise(vAt * 5. + noise(vAt * 11.) * 1.6 + noise(vAt * 34.) * .5);
        diffuseColor.rgb *= mix(vec3(.86,.88,.91), vec3(1.), smoothstep(.0,.05,abs(vein-.42)));
        diffuseColor.rgb *= .93 + .1 * noise(vAt * 120.);
        // Light that gets into a fold of marble comes back warm.
        diffuseColor.rgb *= mix(vec3(.36,.33,.31), vec3(1.), smoothstep(.0,.8,vOpen));
        ${dressed ? "vec2 cloth = shorts(vAt); vec3 dye = mix(vec3(.012), vec3(.85), cloth.y); diffuseColor.rgb = mix(diffuseColor.rgb, dye * (.35 + .65 * vOpen), cloth.x);" : ""}`,
      )
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${dressed ? "roughnessFactor = mix(roughnessFactor, .82, cloth.x);" : ""}`)
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vOpen; reflectedLight.indirectSpecular *= vOpen * vOpen; reflectedLight.directSpecular *= vOpen;`);
  };
  return mat;
}

/* ---------- The plate */

function canvas2d(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

/** Lettering set round a rim, read from outside at the top and right way up at the bottom. */
function arc(g: CanvasRenderingContext2D, text: string, mid: number, r: number, size: number, bottom: boolean) {
  g.font = `900 expanded ${size}px Archivo, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const wide = [...text].map((c) => g.measureText(c).width + size * 0.05);
  let a = -wide.reduce((n, w) => n + w, 0) / r / 2;
  [...text].forEach((c, i) => {
    a += wide[i] / r / 2;
    g.save();
    g.translate(mid + Math.sin(a) * r, mid + (bottom ? 1 : -1) * Math.cos(a) * r);
    g.rotate(bottom ? -a : a);
    g.fillText(c, 0, 0);
    g.restore();
    a += wide[i] / r / 2;
  });
}

function lettering(g: CanvasRenderingContext2D, size: number) {
  const m = size / 2;
  arc(g, "TWOPLUS", m, m * 0.685, m * 0.27, false);
  arc(g, "TWOPLUS", m, m * 0.685, m * 0.27, true);
  g.font = `800 ${m * 0.085}px Archivo, sans-serif`;
  g.fillText("450 mm", m - m * 0.69, m);
  g.fillText("450 mm", m + m * 0.69, m);
}

function makePlate(small: boolean) {
  const size = small ? 1024 : 2048;
  const [letters, lg] = canvas2d(size);
  const [bump, bg] = canvas2d(size);
  const [rough, rg] = canvas2d(size / 2);
  const draw = () => {
    lg.clearRect(0, 0, size, size);
    lg.fillStyle = "#fff";
    lettering(lg, size);
    // Worn paint: thin scrapes taken out of the letters.
    lg.globalCompositeOperation = "destination-out";
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    lg.strokeStyle = "rgb(0 0 0 / .5)";
    for (let i = 0; i < 150; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      lg.lineWidth = rnd() * 2.2;
      lg.beginPath();
      lg.moveTo(x, y);
      lg.lineTo(x + (rnd() - 0.5) * size * 0.09, y + (rnd() - 0.5) * size * 0.05);
      lg.stroke();
    }
    lg.globalCompositeOperation = "source-over";
    bg.fillStyle = "#777";
    bg.fillRect(0, 0, size, size);
    for (let i = 0; i < size * 14; i++) {
      bg.fillStyle = rnd() > 0.5 ? "rgb(140 140 140 / .5)" : "rgb(96 96 96 / .5)";
      bg.fillRect(rnd() * size, rnd() * size, 2.5, 2.5);
    }
    bg.filter = `blur(${size / 700}px)`;
    bg.fillStyle = "#fff";
    lettering(bg, size);
    bg.filter = "none";
    rg.fillStyle = "rgb(0 120 0)";
    rg.fillRect(0, 0, size / 2, size / 2);
    for (let i = 0; i < 260; i++) {
      rg.strokeStyle = `rgb(0 ${Math.round(70 + rnd() * 150)} 0 / ${(0.12 + rnd() * 0.3).toFixed(2)})`;
      rg.lineWidth = 1 + rnd() * 14;
      const a = rnd() * 6.28;
      rg.beginPath();
      rg.arc(size / 4, size / 4, rnd() * size * 0.26, a, a + rnd() * 1.4);
      rg.stroke();
    }
    for (const t of maps) t.needsUpdate = true;
  };
  const maps = [letters, bump, rough].map((c) => new THREE.CanvasTexture(c));
  maps[0].colorSpace = THREE.SRGBColorSpace;
  for (const t of maps) t.anisotropy = 8;

  // Face profile, hub to rim: radius, height.
  const T = 0.13;
  const face: [number, number][] = [[0.2, 0.1], [0.23, 0.1], [0.4, 0.1], [0.425, 0.098], [0.45, 0.072], [0.47, 0.066], [0.88, 0.066], [0.9, 0.072], [0.925, 0.12], [0.94, T], [0.975, T], [0.992, 0.122], [1, 0.105]];
  const turn = (pts: [number, number][]) => {
    const geo = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), small ? 96 : 160);
    geo.rotateX(Math.PI / 2); // the axis is z, faces towards the viewer
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 2, 0.5 + p.getY(i) / 2);
    return geo;
  };
  const rubber = new THREE.MeshStandardMaterial({ color: PAINT.red, roughness: 1, roughnessMap: maps[2], bumpMap: maps[1], bumpScale: small ? 3 : 5, side: THREE.DoubleSide });
  const ink = new THREE.MeshStandardMaterial({ map: maps[0], transparent: true, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, bumpMap: maps[1], bumpScale: small ? 3 : 5 });
  const steel = new THREE.MeshStandardMaterial({ color: "#d9dce0", metalness: 1, roughness: 0.24, side: THREE.DoubleSide });
  const hole = new THREE.MeshStandardMaterial({ color: "#26272b", metalness: 0.9, roughness: 0.5, side: THREE.DoubleSide });
  const group = new THREE.Group();
  const side = turn(face);
  const flat = turn(face.slice(5, 7));
  for (const back of [0, 1]) {
    const half = new THREE.Group();
    half.rotation.y = back * Math.PI;
    half.add(new THREE.Mesh(side, rubber));
    half.add(new THREE.Mesh(flat, ink));
    half.add(new THREE.Mesh(turn([[0.095, 0.1], [0.105, 0.122], [0.17, 0.122], [0.185, 0.112], [0.215, 0.104]]), steel));
    group.add(half);
  }
  const rim = new THREE.CylinderGeometry(1, 1, 0.212, small ? 96 : 160, 1, true).rotateX(Math.PI / 2);
  group.add(new THREE.Mesh(rim, rubber), new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.096, 0.22, 40, 1, true).rotateX(Math.PI / 2), hole));
  draw();
  return { group, rubber, ink, redraw: draw };
}

/* ---------- The painted worlds */

const WORLD = /* glsl */ `
precision highp float;
uniform sampler2D sky, ring; uniform float skyShape, ringShape, shape, ringOn, time, shatter, dark, tile; uniform vec3 skyAt, ringAt; uniform vec2 band;
varying vec2 vUv;
${NOISE}
vec2 cover(vec2 uv, float pic, vec3 at){
  vec2 s = (shape > pic ? vec2(1., pic/shape) : vec2(shape/pic, 1.)) / at.z;
  return clamp(at.xy, s*.5, 1.-s*.5) + (uv-.5)*s;
}
void main(){
  vec3 c;
  if (ringOn < .5) {
    vec2 uv = cover(vUv, skyShape, skyAt);
    // The clouds drift like wet paint.
    uv += (vec2(noise(vec3(uv*5., time*.12)), noise(vec3(uv*5.+9., time*.12))) - .5) * .016;
    c = texture2D(sky, uv).rgb;
    float l = dot(c, vec3(.35,.5,.15));
    c = mix(c, c * .5, dark);
  } else {
    vec2 uv = cover(vUv, ringShape, ringAt);
    uv += (vec2(noise(vec3(uv*9., time*.2)), noise(vec3(uv*9.+9., time*.2))) - .5) * .004;
    c = texture2D(ring, uv).rgb * 1.12;
  }
  float a = step(band.x, vUv.y) * step(vUv.y, band.y);
  if (shatter > 0.) {
    vec2 cell = floor(gl_FragCoord.xy / tile);
    float h = hash(vec3(cell, 3.)), n = noise(vec3(cell * .16, 1.));
    float at = h * .3 + n * .3 + (1. - vUv.y) * .3;
    float gone = shatter * 1.12 - at;
    if (gone > 0.) a = 0.;
    if (gone > 0. && gone < .035) { a = 1.; c = h < .4 ? vec3(.659,.102,.102) : vec3(.075,.071,.067); }
  }
  gl_FragColor = vec4(c * a, a);
}`;

export function createThrow(canvas: HTMLCanvasElement, root: HTMLElement, opts: { reduced: boolean }) {
  const small = window.innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  let sharp = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(sharp);
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 20);
  camera.position.z = DIST;
  const images = new THREE.TextureLoader();
  let dirty = true;

  const picture = async (file: string) => {
    const t = await images.loadAsync(DIR + file);
    t.anisotropy = 4;
    return t;
  };
  const blank = new THREE.Texture();
  const world = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: {
        sky: { value: blank }, ring: { value: blank }, skyShape: { value: 1 }, ringShape: { value: 1.34 }, shape: { value: 1 }, ringOn: { value: 0 },
        time: { value: 0 }, band: { value: new THREE.Vector2(0, 1) }, shatter: { value: 0 }, dark: { value: 0 }, tile: { value: 60 }, skyAt: { value: new THREE.Vector3(0.5, 0.5, 1) }, ringAt: { value: new THREE.Vector3(0.5, 0.5, 1) },
      },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }",
      fragmentShader: WORLD,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    }),
  );
  world.frustumCulled = false;
  world.renderOrder = -10;
  scene.add(world);
  const u = world.material.uniforms;

  // The name stands in the sky behind the thrower.
  const [wordArt, wg] = canvas2d(small ? 1024 : 2048, small ? 256 : 512);
  const wordMap = new THREE.CanvasTexture(wordArt);
  wordMap.colorSpace = THREE.SRGBColorSpace;
  const writeWord = () => {
    const { width: w, height: h } = wordArt;
    wg.clearRect(0, 0, w, h);
    wg.fillStyle = PAINT.white;
    wg.textAlign = "center";
    wg.textBaseline = "alphabetic";
    let px = h;
    wg.font = `900 expanded ${px}px Archivo, sans-serif`;
    wg.letterSpacing = `${-px * 0.035}px`;
    px *= (w * 0.985) / wg.measureText("TwoPlus").width;
    wg.font = `900 expanded ${px}px Archivo, sans-serif`;
    wg.letterSpacing = `${-px * 0.035}px`;
    wg.fillText("TwoPlus", w / 2, h * 0.76);
    wordMap.needsUpdate = true;
  };
  writeWord();
  const word = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.25), new THREE.MeshBasicMaterial({ map: wordMap, transparent: true, toneMapped: false }));
  scene.add(word);

  /* Light: warm key from the upper left, cool rim from behind, faint warm bounce. */
  const key = new THREE.DirectionalLight("#fff1dd", 2.7);
  key.position.set(-2.6, 2.6, 2.4);
  const rim = new THREE.DirectionalLight("#dbe4ee", 3);
  rim.position.set(3, 1.2, -2.2);
  const bounce = new THREE.DirectionalLight("#d9a890", 0.35);
  bounce.position.set(0.6, -3, 1);
  scene.add(key, rim, bounce);

  const bare = marble(false);
  // The thrower ends where the night ends, instead of standing on into the next section.
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 9);
  const dressed = marble(true);
  dressed.clippingPlanes = [floor];
  const thrower = new THREE.Group();
  scene.add(thrower);
  const statues: Partial<Record<string, THREE.Mesh>> = {};
  const stand = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    parent.add(m);
    return (statues[name] = m);
  };
  const plate = makePlate(small);
  scene.add(plate.group);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const first = Promise.all([
    scan("disc").then((g) => stand("disc", g, dressed, thrower)),
    picture("sky.webp").then((t) => {
      u.sky.value = t;
      u.skyShape.value = t.image.width / t.image.height;
    }),
    new HDRLoader().loadAsync(DIR + "studio.hdr").then((hdr) => {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      scene.environment = pmrem.fromEquirectangular(hdr).texture;
      scene.environmentIntensity = 0.42;
      hdr.dispose();
      pmrem.dispose();
    }),
    document.fonts.load("900 40px Archivo", "TwoPlus").then(() => {
      plate.redraw();
      writeWord();
    }),
  ]);

  /* ---------- Reading the page */
  let W = 1;
  let H = 1;
  let shape = 1;
  const resize = () => {
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    shape = W / H;
    renderer.setSize(W, H, false);
    camera.aspect = shape;
    camera.updateProjectionMatrix();
    u.shape.value = shape;
    u.tile.value = Math.max(26, Math.round(W / 26)) * sharp;
    dirty = true;
  };
  const watch = new ResizeObserver(resize);
  watch.observe(canvas);
  resize();

  const act = (name: string) => root.querySelector<HTMLElement>(`[data-act="${name}"]`)!;
  const acts = { throw: act("throw"), fight: act("fight"), night: act("night") };
  const rests = [...root.querySelectorAll<HTMLElement>("[data-plate]:not([data-last])")];
  const landing = root.querySelector<HTMLElement>("[data-last]");
  const boxes = [...root.querySelectorAll<HTMLElement>("[data-statue]")];
  /** How far a tall section has been scrolled through, and whether it shows. */
  const travel = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { p: clamp(-r.top / Math.max(1, r.height - H), 0, 1), on: r.top < H && r.bottom > 0, top: r.top, bottom: r.bottom };
  };
  const spot = (r: DOMRect, out: THREE.Vector3) => out.set(((r.left + r.width / 2) / W * 2 - 1) * shape, 1 - ((r.top + r.height / 2) / H) * 2, 0);

  const look = { x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    pointer.x = (e.clientX / W) * 2 - 1;
    pointer.y = (e.clientY / H) * 2 - 1;
  };
  if (!opts.reduced) window.addEventListener("pointermove", onMove, { passive: true });

  type Pose = { at: THREE.Vector3; r: number; q: THREE.Quaternion; c: THREE.Color; ink: number };
  const pose = (): Pose => ({ at: new THREE.Vector3(), r: 1, q: new THREE.Quaternion(), c: new THREE.Color(PAINT.red), ink: 1 });
  const held = pose();
  const now = pose();
  const next = pose();
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  const face = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), GRIP_FACING);
  const mix = (a: Pose, b: Pose, t: number, out: Pose) => {
    out.at.lerpVectors(a.at, b.at, t);
    out.r = lerp(a.r, b.r, t);
    out.q.slerpQuaternions(a.q, b.q, t);
    out.c.lerpColors(a.c, b.c, t);
    out.ink = lerp(a.ink, b.ink, t);
  };

  const flight = new THREE.CatmullRomCurve3([[0, 0, DIST - 0.12], [0.35, 0.1, 1.4], [0.72, 0.5, -0.4], [0.1, 0.62, -1.6], [-0.62, 0.42, -0.6], [-0.3, 0.3, 0.2], [0.55, 0.34, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));

  /** Stand the thrower for the opening (wind up, let go) or the end (seen from behind, plate back in hand). */
  function poseThrower(p: number, night: boolean) {
    const phone = shape < 0.8;
    const s = phone ? lerp(1.4, 1.62, p) : lerp(2.55, 3.1, step(0, 0.5, p));
    const wind = step(0, 0.3, p) * 0.55 - step(0.3, 0.52, p) * 0.85;
    thrower.scale.setScalar(s);
    thrower.rotation.set(0, (night ? 2.75 - step(0, 1, p) * 0.35 : -0.12 + wind) + look.x * 0.09, 0);
    const gone = night ? 0 : step(0.44, 0.68, p);
    thrower.position.set(phone ? (night ? -0.03 : 0) + gone * 1.2 : shape * 0.36 + gone * shape * 0.9, (phone ? (night ? 0.4 : 0.62) : 0.9) - s - (night ? 0.04 : 0) + look.y * -0.02, night ? 0 : -gone * 0.5);
    thrower.updateMatrixWorld();
    held.at.copy(GRIP).applyMatrix4(thrower.matrixWorld);
    held.r = GRIP_R * s;
    held.q.copy(thrower.quaternion).multiply(face);
  }

  /** Where the plate rests for a marked spot: turned a little, and slowly rolling as the page moves. */
  function restAt(el: HTMLElement, out: Pose) {
    const r = el.getBoundingClientRect();
    spot(r, out.at);
    out.r = r.width / H;
    const off = clamp((r.top + r.height / 2) / H - 0.5, -1.2, 1.2);
    out.q.setFromEuler(e.set(0.16 + off * 0.5 + look.y * 0.12, -0.3 + look.x * 0.22, opts.reduced ? -0.2 : -off * 1.5));
    const paint = el.dataset.plate as Paint;
    out.c.set(PAINT[paint]);
    out.ink = paint === "white" ? 0 : 1;
    return r.top + r.height / 2;
  }

  const WHITE = new THREE.Color(PAINT.white);
  const INK = new THREE.Color("#131211");

  function draw(time: number) {
    const a = travel(acts.throw);
    const b = travel(acts.fight);
    const n = travel(acts.night);
    const phone = shape < 0.8;
    u.time.value = time / 1000;

    // The plate covers the screen as one world becomes the next.
    const inSky = a.on && b.top > 0;
    const inRing = !inSky && b.on;
    const inNight = n.on;
    const nightP = opts.reduced ? 1 : n.p;
    world.visible = inSky || inRing || inNight;
    u.ringOn.value = inRing ? 1 : 0;
    u.dark.value = inNight ? 1 : 0;
    u.shatter.value = inRing ? (opts.reduced ? (b.bottom < H ? 1 : 0) : step(0.84, 1, b.p) + (b.bottom < H ? 1 : 0)) : 0;
    u.skyAt.value.set(shape < 0.8 ? 0.66 : 0.5, (inNight ? 0.36 : 0.42) - a.p * 0.1 + look.y * 0.004, 1.02 + (inNight ? 0.25 - n.p * 0.15 : a.p * 0.35));
    u.ringAt.value.set(lerp(0.3, 0.62, step(0.05, 0.8, b.p)) + look.x * 0.006, lerp(0.7, 0.56, b.p), shape < 0.8 ? 1.05 : lerp(1.42, 1.12, step(0, 0.8, b.p)));

    // The night sky covers only its own section, so it arrives and leaves like a page.
    if (inNight) u.band.value.set(1 - n.bottom / H, 1 - n.top / H);
    else u.band.value.set(0, 1);

    thrower.visible = (inSky && a.p < 0.7) || inNight;
    if (inNight) poseThrower(nightP, true);
    else poseThrower(opts.reduced ? 0 : a.p, false);
    if (inNight) thrower.position.y -= (n.top > 0 ? (n.top / H) * 2 : n.bottom < H ? ((n.bottom - H) / H) * 2 : 0);
    if (inNight) {
      thrower.updateMatrixWorld();
      held.at.copy(GRIP).applyMatrix4(thrower.matrixWorld);
    }
    floor.constant = inNight ? (n.bottom / H) * 2 - 1.02 : 9;
    key.color.set(inNight ? "#d5dbe3" : "#fff1dd");
    key.intensity = inNight ? 1.5 : 2.7;
    rim.color.set(inNight ? "#ffffff" : "#dbe4ee");
    rim.intensity = inNight ? 5 : 3.2;

    word.visible = inSky && a.p < 0.6;
    const wide = shape < 0.8 ? shape * 2.3 : shape * 2.22;
    word.scale.set(wide, wide, 1);
    word.position.set(-look.x * 0.02 - step(0, 0.55, a.p) * shape * 0.5, (shape < 0.8 ? 0.66 : 0.36) + step(0, 0.6, a.p) * 0.2, -0.6);

    /* The plate */
    if (inSky) {
      const t = opts.reduced ? 0 : step(0.36, 0.93, a.p);
      next.at.set(0, 0, DIST - 0.12);
      next.r = 0.3;
      next.c.set(PAINT.red);
      next.ink = 1;
      const turns = t * Math.PI * 4;
      next.q.setFromEuler(e.set(0, 0, turns * 0.6));
      mix(held, next, t, now);
      now.r = lerp(held.r, 0.42, t);
      now.at.y += Math.sin(t * Math.PI) * 0.22;
      now.q.multiply(q.setFromEuler(e.set(Math.sin(t * Math.PI) * 0.9, 0, turns)));
      now.c.set(PAINT.red);
      now.ink = 1;
    } else {
      // Between marked spots the plate flies; near one it settles and scrolls along with it.
      let from = -1;
      const mids = rests.map((el) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      for (let i = 0; i < mids.length; i++) if (mids[i] < H * 0.62) from = i;
      const last = from === rests.length - 1;
      const ringPose = () => {
        const p = clamp(b.p / 0.92, 0, 1);
        flight.getPoint(p, now.at);
        now.at.x *= shape;
        now.r = lerp(0.42, 0.24, step(0, 0.2, p));
        now.q.setFromEuler(e.set(0.35 * Math.sin(p * 9), Math.sin(p * 11) * 0.7, p * 16));
        now.c.set(PAINT.red);
        now.ink = 1;
      };
      if (from < 0) ringPose();
      else restAt(rests[from], now);
      let t = 0;
      if (last) {
        next.at.copy(held.at);
        next.r = held.r;
        next.q.copy(held.q);
        next.c.set(PAINT.red);
        next.ink = 1;
        // In his hand by the time the hand comes into view.
        t = step(H * (phone ? 1.1 : 0.98), H * (phone ? 0.58 : 0.7), n.top);
      } else {
        const mid = restAt(rests[from + 1], next);
        const start = from < 0 ? H * 1.25 : Math.min(H * 1.25, mids[from + 1] - mids[from] + H * 0.62);
        t = step(start, H * (phone ? 0.92 : 0.66), mid);
      }
      if (t > 0) {
        mix(now, next, t, now);
        // One full tumble on the way, swinging out round the right so it does not cross what is being read.
        now.at.x = lerp(now.at.x, shape * 0.95, Math.sin(t * Math.PI) * 0.85);
        if (!opts.reduced) now.q.multiply(q.setFromEuler(e.set(t * Math.PI * 2, 0, 0)));
        now.at.z += Math.sin(t * Math.PI) * 0.25;
      }
    }
    // As the night leaves, he lets go again. Not before the hand is off screen: the plate hides where the scan ends.
    const again = landing ? step(H * (phone ? 0.6 : 0.85), H * (phone ? 0.2 : 0.3), n.bottom) : 0;
    if (landing && again > 0) {
      restAt(landing, next);
      mix(now, next, again, now);
      if (!opts.reduced) now.q.multiply(q.setFromEuler(e.set(again * Math.PI * 2, 0, 0)));
      now.at.z += Math.sin(again * Math.PI) * 0.25;
    }
    plate.group.visible = Math.abs(now.at.y) < 1.9 && (!!landing || n.bottom > 0);
    plate.group.position.copy(now.at);
    plate.group.quaternion.copy(now.q);
    plate.group.scale.setScalar(now.r);
    plate.rubber.color.copy(now.c);
    plate.ink.color.lerpColors(INK, WHITE, now.ink);

    /* Statues that stand in the page */
    for (const name of ["head", "wrestlers"]) {
      const m = statues[name];
      if (!m) continue;
      m.visible = false;
      if (inSky) continue;
      for (const box of boxes) {
        if (box.dataset.statue !== name) continue;
        const r = box.getBoundingClientRect();
        if (r.bottom < -40 || r.top > H + 40 || !r.height) continue;
        m.visible = true;
        const s = (r.height / H) * 2;
        spot(r, m.position);
        m.position.y -= s / 2;
        m.scale.setScalar(s);
        const off = clamp((r.top + r.height / 2) / H - 0.5, -1, 1);
        const turn = Number(box.dataset.turn ?? 0);
        // Hercules follows the plate with his head.
        const eye = name === "head" ? clamp((now.at.x - m.position.x) / shape, -1, 1) * 0.55 : off * 1.1;
        m.rotation.set(0, turn + eye + look.x * 0.1, 0);
        m.position.z = -s * 0.2;
        break;
      }
    }
    renderer.render(scene, camera);
  }

  /* ---------- Loop */
  let raf = 0;
  let ready = false;
  let gone = false;
  let last = "";
  let drawn = 0;
  let slow = 0;
  function frame(t: number) {
    raf = requestAnimationFrame(frame);
    if (!ready || document.hidden) return;
    look.x += (pointer.x - look.x) * 0.06;
    look.y += (pointer.y - look.y) * 0.06;
    const at = `${Math.round(window.scrollY * 2)}|${look.x.toFixed(3)}|${look.y.toFixed(3)}`;
    const busy = dirty || at !== last;
    // At rest only the painted worlds keep drifting, slowly enough to let an office PC cool down.
    if (!busy && (opts.reduced || !world.visible || t - drawn < 60)) return;
    // Built-in graphics that cannot keep up get fewer pixels instead of fewer frames.
    if (busy && t - drawn < 200) slow = t - drawn > 24 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 12 && sharp > 0.75) {
      sharp = Math.max(0.75, sharp * 0.8);
      slow = 0;
      renderer.setPixelRatio(sharp);
      resize();
    }
    dirty = false;
    last = at;
    drawn = t;
    draw(t);
  }
  raf = requestAnimationFrame(frame);

  /** Build shaders and send everything to the graphics card before showing it, so nothing stalls mid-scroll. */
  async function prepare() {
    await first;
    if (gone) return;
    await renderer.compileAsync(scene, camera);
    if (gone) return;
    draw(performance.now());
    ready = dirty = true;
    void rest();
  }
  async function rest() {
    const [ring, head, wrestlers] = await Promise.all([picture("fight.webp"), scan("head"), scan("wrestlers")]);
    if (gone) return;
    u.ring.value = ring;
    u.ringShape.value = ring.image.width / ring.image.height;
    renderer.initTexture(ring);
    stand("head", head, bare);
    stand("wrestlers", wrestlers, bare);
    await renderer.compileAsync(scene, camera);
    if (gone) return;
    // Graphics drivers finish the work on first use, so use it all once now, under a normal frame.
    world.visible = true;
    for (const m of Object.values(statues)) m!.visible = true;
    u.ringOn.value = u.shatter.value = 1;
    renderer.render(scene, camera);
    draw(performance.now());
    dirty = true;
  }

  return {
    ready: prepare(),
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener("pointermove", onMove);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        const m = o.material as THREE.Material;
        for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
        m.dispose();
      });
      (u.sky.value as THREE.Texture).dispose();
      (u.ring.value as THREE.Texture).dispose();
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
