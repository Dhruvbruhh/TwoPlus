import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { PLATES } from "./plates";

/**
 * The landing page's barbell, lit like a studio shot. `setProgress(0..1)`
 * loads one plate pair per step; each landing kicks the bar into a damped
 * whip and a puff of chalk. At the end the bar lifts. The camera follows
 * the story and leans toward the cursor. It draws only while something
 * moves and the canvas is on screen.
 */

// Olympic bumper plates: 25 to 10 kg share the 450 mm diameter, change plates are smaller.
const RADIUS: Record<number, number> = { 25: 1.35, 20: 1.35, 15: 1.35, 10: 1.35, 5: 0.8, 2.5: 0.62 };
const WIDTH: Record<number, number> = { 25: 0.27, 20: 0.22, 15: 0.18, 10: 0.14, 5: 0.1, 2.5: 0.075 };
const COLLAR = 2.0;
const SLEEVE = 1.35;
const SLIDE = 5;
const HUB = 0.25;
const FLOOR = -1.95;
const STIFF = 820; // whip spring, about 4.5 Hz
const DAMP = 6.5;
const CHALK = 260;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function canvas2d(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")!] as const;
}

function texture(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The raised lettering on a plate face, white on transparent. */
function stamp(kg: number) {
  const size = 1024;
  const [c, g] = canvas2d(size);
  const m = size / 2;
  const big = kg >= 10;
  (g as CanvasRenderingContext2D & { fontStretch?: string }).fontStretch = "expanded";
  g.strokeStyle = "rgba(255,255,255,0.16)";
  g.lineWidth = size * 0.006;
  for (const r of big ? [0.455, 0.29] : [0.43]) {
    g.beginPath();
    g.arc(m, m, size * r, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = "rgba(244,242,236,0.94)";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `900 ${size * (big ? 0.15 : 0.19)}px Archivo, sans-serif`;
  g.fillText(`${kg} KG`, m, m - size * (big ? 0.205 : 0.25));
  if (big) {
    g.font = `700 ${size * 0.05}px Archivo, sans-serif`;
    g.fillStyle = "rgba(244,242,236,0.55)";
    g.fillText("TWOPLUS", m, m + size * 0.205);
    g.font = `500 ${size * 0.034}px Archivo, sans-serif`;
    g.fillText(`${(kg * 2.20462).toFixed(0)} LB`, m, m + size * 0.37);
  }
  return texture(c);
}

/** Diagonal knurling, used as a bump map on the shaft. */
function knurl() {
  const [c, g] = canvas2d(128);
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 128, 128);
  g.lineWidth = 6;
  for (const [col, dir] of [
    ["#c4c4c4", 1],
    ["#3a3a3a", -1],
  ] as const) {
    g.strokeStyle = col;
    for (let i = -128; i <= 256; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + dir * 128, 128);
      g.stroke();
    }
  }
  const t = texture(c, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 70);
  return t;
}

/** A soft pool of light on the floor under the spotlight. */
function pool() {
  const [c, g] = canvas2d(512);
  const grad = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  grad.addColorStop(0, "rgba(255,248,236,0.16)");
  grad.addColorStop(0.45, "rgba(255,248,236,0.05)");
  grad.addColorStop(1, "rgba(255,248,236,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  return texture(c);
}

function dot() {
  const [c, g] = canvas2d(64);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return texture(c);
}

/** Bumper plate cross-section: a recessed face inside a raised outer rim. */
function plateProfile(r: number, w: number, rim: boolean) {
  const h = w / 2;
  const d = rim ? 0.016 : 0.004;
  const lip = rim ? r - 0.13 : r - 0.04;
  const pts: [number, number][] = [
    [HUB, -h + d],
    [lip, -h + d],
    [lip + 0.025, -h],
    [r - 0.025, -h],
    [r, -h + 0.025],
    [r, h - 0.025],
    [r - 0.025, h],
    [lip + 0.025, h],
    [lip, h - d],
    [HUB, h - d],
    [HUB, -h + d],
  ];
  return { geo: new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 112), face: h - d, lip };
}

export function createBarbell(canvas: HTMLCanvasElement, opts: { reduced: boolean }) {
  const small = window.innerWidth < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;

  // One hard key from above, like a single lamp over a lifting platform, and a cool rim behind.
  const KEY = 520;
  const key = new THREE.SpotLight(0xfff4e6, 0, 0, 0.5, 0.75, 2);
  key.position.set(-1.2, 9, 3.5);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const RIM = 2.6;
  const rimLight = new THREE.DirectionalLight(0xdfe8ff, 0);
  rimLight.position.set(3, 2.5, -7);
  scene.add(rimLight);

  const floorShadow = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.62 }));
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.y = FLOOR;
  floorShadow.receiveShadow = true;
  const poolTex = pool();
  const floorPool = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false }),
  );
  floorPool.rotation.x = -Math.PI / 2;
  floorPool.position.y = FLOOR + 0.002;
  scene.add(floorPool, floorShadow);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const rig = new THREE.Group();
  scene.add(rig);

  const knurlTex = knurl();
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0xb9b9b9,
    metalness: 1,
    roughness: 0.42,
    bumpMap: knurlTex,
    bumpScale: 2.2,
  });
  // The shaft bends in the vertex shader: y drops with the square of the distance from centre.
  const bend = { value: 0 };
  shaftMat.onBeforeCompile = (sh) => {
    sh.uniforms.uBend = bend;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uBend;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.x -= uBend * position.y * position.y;");
  };
  const chrome = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, metalness: 1, roughness: 0.12 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xd0d0d0, metalness: 1, roughness: 0.3 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.78, metalness: 0 });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, COLLAR * 2, 32, 80), shaftMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.castShadow = true;
  rig.add(shaft);

  const stamps = new Map<number, THREE.MeshStandardMaterial>();
  for (const kg of PLATES) {
    stamps.set(
      kg,
      new THREE.MeshStandardMaterial({
        map: stamp(kg),
        transparent: true,
        roughness: 0.55,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
  }

  type Plate = { obj: THREE.Group; home: number; side: number; index: number };
  const plates: Plate[] = [];
  const sides: { group: THREE.Group; side: number }[] = [];
  for (const side of [-1, 1]) {
    const group = new THREE.Group();
    rig.add(group);
    sides.push({ group, side });
    const along = (m: THREE.Mesh) => {
      m.rotation.z = Math.PI / 2;
      m.castShadow = true;
      return m;
    };
    const collar = along(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 48), steel));
    collar.position.x = side * -0.04;
    const sleeve = along(new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, SLEEVE, 48), chrome));
    sleeve.position.x = side * (SLEEVE / 2);
    const cap = along(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 48), steel));
    cap.position.x = side * (SLEEVE + 0.015);
    group.add(collar, sleeve, cap);

    let x = 0;
    PLATES.forEach((kg, index) => {
      const r = RADIUS[kg];
      const w = WIDTH[kg];
      const obj = new THREE.Group();
      const { geo, face, lip } = plateProfile(r, w, kg >= 10);
      obj.add(along(new THREE.Mesh(geo, rubber)));
      obj.add(along(new THREE.Mesh(new THREE.CylinderGeometry(HUB, HUB, w + 0.012, 48), steel)));
      const ring = new THREE.RingGeometry(HUB + 0.02, lip, 112);
      for (const f of [-1, 1]) {
        const decal = new THREE.Mesh(ring, stamps.get(kg)!);
        decal.position.x = f * (face + 0.001);
        decal.rotation.y = (f * Math.PI) / 2;
        obj.add(decal);
      }
      const home = side * (x + w / 2);
      x += w + 0.006;
      obj.position.x = home;
      group.add(obj);
      plates.push({ obj, home, side, index });
    });
  }

  // Chalk: a few hundred soft points that burst from a sleeve when a plate lands.
  const chalkPos = new Float32Array(CHALK * 3).fill(-999);
  const chalkVel = new Float32Array(CHALK * 3);
  const chalkLife = new Float32Array(CHALK);
  const chalkGeo = new THREE.BufferGeometry();
  chalkGeo.setAttribute("position", new THREE.BufferAttribute(chalkPos, 3));
  const chalkMat = new THREE.PointsMaterial({
    map: dot(),
    size: 0.06,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    color: 0xf4f1ea,
  });
  const chalk = new THREE.Points(chalkGeo, chalkMat);
  chalk.frustumCulled = false;
  scene.add(chalk);
  let chalkNext = 0;
  let chalkAlive = 0;
  const tmp = new THREE.Vector3();
  function puff(plate: Plate, kg: number) {
    plate.obj.getWorldPosition(tmp);
    const n = Math.round(26 * (kg / 25) + 10);
    for (let i = 0; i < n; i++) {
      const j = chalkNext++ % CHALK;
      const a = Math.random() * Math.PI * 2;
      const rr = RADIUS[kg] * (0.75 + Math.random() * 0.3);
      chalkPos[j * 3] = tmp.x + plate.side * 0.05;
      chalkPos[j * 3 + 1] = tmp.y + Math.sin(a) * rr;
      chalkPos[j * 3 + 2] = tmp.z + Math.cos(a) * rr;
      const s = 0.6 + Math.random() * 1.4;
      chalkVel[j * 3] = plate.side * (0.4 + Math.random()) * s;
      chalkVel[j * 3 + 1] = Math.sin(a) * 0.6 * s + 0.3;
      chalkVel[j * 3 + 2] = Math.cos(a) * 0.6 * s;
      chalkLife[j] = 1;
    }
    chalkAlive = 1.6;
  }

  let progress = 0;
  let aspect = 1;
  let visible = true;
  let dirty = true;
  let intro = opts.reduced ? 1 : 0;
  let k = 0;
  let kv = 0;
  const pointer = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  const landed = PLATES.map(() => false);

  function draw() {
    const steps = progress * PLATES.length;
    for (const p of plates) {
      const t = clamp01(steps - p.index);
      const eased = 1 - Math.pow(1 - t, 4);
      p.obj.position.x = p.home + p.side * (1 - eased) * SLIDE;
      p.obj.visible = t > 0;
    }
    bend.value = k;
    for (const { group, side } of sides) {
      const x = side * COLLAR;
      group.position.set(x, -k * x * x, 0);
      group.rotation.z = Math.atan(-2 * k * x);
    }
    const lift = smooth(0.9, 1, progress);
    rig.position.y = lift * 0.38;

    const portrait = aspect < 0.8;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const base = Math.max((4.3 / tan / Math.min(aspect, 1.9)) * 1.02, 3 / tan, 7);
    // f: 0 at the start and end, 1 in the middle, where the camera moves in on the right sleeve.
    const f = Math.pow(Math.sin(Math.PI * clamp01((progress - 0.03) / 0.85)), 0.9);
    const ie = 1 - Math.pow(1 - intro, 3);
    const yaw =
      THREE.MathUtils.lerp(0.62, 0.22, progress) + f * (portrait ? 0.2 : 0.5) + (1 - ie) * 0.9 + look.x * 0.14;
    const pitch = 0.1 + f * 0.05 + (1 - ie) * 0.2 + look.y * 0.07;
    const dist = base * (1 - f * (portrait ? 0.18 : 0.3));
    const tx = f * (portrait ? 0.9 : 2.0);
    const aim = (portrait ? 2.6 : 0.9) * (1 - f * 0.35) + smooth(0.9, 1, progress) * 0.35;
    camera.position.set(
      tx + dist * Math.sin(yaw) * Math.cos(pitch),
      dist * Math.sin(pitch),
      dist * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(tx, -aim, 0);
    key.intensity = KEY * ie;
    rimLight.intensity = RIM * ie;
    renderer.render(scene, camera);
  }

  let last = performance.now();
  let raf = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    if (!visible) return;
    let moving = dirty;
    dirty = false;
    if (intro < 1) {
      intro = Math.min(1, intro + dt / 1.8);
      moving = true;
    }
    const k0 = 0.0062 * progress + 0.006 * smooth(0.9, 1, progress);
    if (opts.reduced) {
      k = k0;
    } else {
      kv += (-STIFF * (k - k0) - DAMP * kv) * dt;
      k += kv * dt;
      if (Math.abs(k - k0) > 1e-6 || Math.abs(kv) > 1e-5) moving = true;
    }
    for (const axis of ["x", "y"] as const) {
      const d = pointer[axis] - look[axis];
      if (Math.abs(d) > 1e-4) {
        look[axis] += d * Math.min(1, dt * 3.5);
        moving = true;
      }
    }
    if (chalkAlive > 0) {
      chalkAlive -= dt;
      for (let j = 0; j < CHALK; j++) {
        if (chalkLife[j] <= 0) {
          chalkPos[j * 3 + 1] = -999;
          continue;
        }
        chalkLife[j] -= dt * 0.8;
        chalkVel[j * 3] *= 1 - dt * 2.2;
        chalkVel[j * 3 + 1] = chalkVel[j * 3 + 1] * (1 - dt * 2.2) - dt * 0.25;
        chalkVel[j * 3 + 2] *= 1 - dt * 2.2;
        for (let a = 0; a < 3; a++) chalkPos[j * 3 + a] += chalkVel[j * 3 + a] * dt;
      }
      chalkGeo.attributes.position.needsUpdate = true;
      chalkMat.opacity = 0.55 * clamp01(chalkAlive / 1.2);
      moving = true;
    }
    if (moving) draw();
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    dirty = true;
  }

  const onPointer = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const finePointer = !opts.reduced && window.matchMedia("(pointer: fine)").matches;
  if (finePointer) window.addEventListener("pointermove", onPointer, { passive: true });

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    dirty = true;
  });
  io.observe(canvas);
  resize();
  raf = requestAnimationFrame(frame);
  // The stamps use Archivo; redraw them once the font is in.
  void document.fonts?.load("900 40px Archivo").then(() => {
    stamps.forEach((mat, kg) => {
      mat.map?.dispose();
      mat.map = stamp(kg);
      mat.needsUpdate = true;
    });
    dirty = true;
  });

  return {
    setProgress(p: number) {
      const next = clamp01(p);
      if (next === progress) return;
      const steps = next * PLATES.length;
      PLATES.forEach((kg, i) => {
        const on = steps - i >= 0.98;
        // Only a plate landing on the way down the page kicks the bar.
        if (on && !landed[i] && next > progress && !opts.reduced) {
          kv -= 0.22 * (kg / 25) + 0.04;
          plates.filter((pl) => pl.index === i).forEach((pl) => puff(pl, kg));
        }
        landed[i] = on;
      });
      progress = next;
      dirty = true;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      if (finePointer) window.removeEventListener("pointermove", onPointer);
      const mats = new Set<THREE.Material>();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m));
        }
      });
      mats.forEach((m) => {
        (m as THREE.MeshStandardMaterial).map?.dispose();
        m.dispose();
      });
      knurlTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
