import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/**
 * The landing page's barbell. Plates load onto both sleeves as `progress`
 * goes from 0 to 1, one pair per feature. It renders only when something
 * changes (scroll or resize): nothing animates on its own.
 */

import { PLATES } from "./plates";

// Olympic bumper plates: 25 to 10 kg share the 450 mm diameter, change plates are smaller.
const RADIUS: Record<number, number> = { 25: 1.35, 20: 1.35, 15: 1.35, 10: 1.35, 5: 0.78, 2.5: 0.6 };
const WIDTH: Record<number, number> = { 25: 0.24, 20: 0.2, 15: 0.16, 10: 0.12, 5: 0.09, 2.5: 0.07 };
const COLLAR = 2.0; // inner collar, where the sleeve starts
const SLIDE = 6; // how far out a plate starts before it loads

function plateFace(kg: number, size = 512) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const m = size / 2;
  g.fillStyle = "#141414";
  g.fillRect(0, 0, size, size);
  g.strokeStyle = "#2a2a2a";
  g.lineWidth = size * 0.012;
  for (const r of [0.47, 0.3, 0.12]) {
    g.beginPath();
    g.arc(m, m, size * r, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = "#e8e8e8";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const big = kg >= 10;
  g.font = `800 ${size * (big ? 0.17 : 0.2)}px Archivo, Inter, sans-serif`;
  g.fillText(`${kg} KG`, m, m - size * 0.21);
  if (big) {
    g.font = `600 ${size * 0.055}px Archivo, Inter, sans-serif`;
    g.fillStyle = "#9a9a9a";
    g.fillText("TWOPLUS", m, m + size * 0.22);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createBarbell(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-3, 5, 6);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const rig = new THREE.Group();
  scene.add(rig);

  const steel = new THREE.MeshStandardMaterial({ color: 0xcfcfcf, metalness: 1, roughness: 0.28 });
  const knurl = new THREE.MeshStandardMaterial({ color: 0x9c9c9c, metalness: 1, roughness: 0.55 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.82, metalness: 0 });
  const along = (mesh: THREE.Mesh) => {
    mesh.rotation.z = Math.PI / 2;
    return mesh;
  };
  const cyl = (r: number, len: number, mat: THREE.Material, seg = 48) => along(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat));

  rig.add(cyl(0.045, COLLAR * 2, knurl));
  for (const side of [-1, 1]) {
    const collar = cyl(0.15, 0.07, steel);
    collar.position.x = side * (COLLAR - 0.035);
    rig.add(collar);
    const sleeve = cyl(0.082, 1.35, steel);
    sleeve.position.x = side * (COLLAR + 0.675);
    rig.add(sleeve);
  }

  // The two caps of a cylinder map the texture 180 degrees apart; turn one so both stamps read upright.
  const stamp = (kg: number, mats?: THREE.MeshStandardMaterial[]) => {
    const front = plateFace(kg);
    const back = front.clone();
    back.center.set(0.5, 0.5);
    back.rotation = Math.PI;
    if (!mats) return [front, back].map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.8 }));
    mats.forEach((m, i) => {
      m.map?.dispose();
      m.map = i ? back : front;
      m.needsUpdate = true;
    });
    return mats;
  };
  const faces = new Map(PLATES.map((kg) => [kg, stamp(kg)]));
  const plates: { mesh: THREE.Mesh; home: number; side: number }[] = [];
  for (const side of [-1, 1]) {
    let x = COLLAR;
    for (const kg of PLATES) {
      const w = WIDTH[kg];
      const [top, bottom] = faces.get(kg)!;
      const mesh = cyl(RADIUS[kg], w, rubber, 72);
      // CylinderGeometry groups: 0 side, 1 top cap, 2 bottom cap.
      mesh.material = [rubber, top, bottom];
      const home = side * (x + w / 2);
      x += w + 0.008;
      plates.push({ mesh, home, side });
      rig.add(mesh);
    }
  }

  let progress = 0;
  let aspect = 1;

  function render() {
    const steps = progress * PLATES.length;
    plates.forEach(({ mesh, home, side }, i) => {
      const t = THREE.MathUtils.clamp(steps - (i % PLATES.length), 0, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      mesh.position.x = home + side * (1 - eased) * SLIDE;
      mesh.visible = t > 0;
    });
    // A slow turn from a three-quarter view to almost side-on as the bar fills.
    const turn = THREE.MathUtils.lerp(-0.62, -0.18, progress);
    rig.rotation.set(0.12, turn, 0);
    // Fit the loaded bar's full width at any screen shape.
    const half = 4.1;
    const fit = half / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(aspect, 1.9);
    // And its height: a full plate sits about 2.3 units above the aim point.
    const fitHeight = 2.9 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0.35, Math.max(fit * 1.02, fitHeight, 7));
    // Aim below the bar so it sits in the upper part of the frame, clear of the words.
    camera.lookAt(0, aspect < 0.8 ? -2.6 : -0.9, 0);
    renderer.render(scene, camera);
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    render();
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  // The plate stamps use Archivo; redraw once the font is in.
  void document.fonts?.load("800 40px Archivo").then(() => {
    faces.forEach((mats, kg) => stamp(kg, mats));
    render();
  });

  return {
    setProgress(p: number) {
      const next = THREE.MathUtils.clamp(p, 0, 1);
      if (next === progress) return;
      progress = next;
      render();
    },
    dispose() {
      ro.disconnect();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      faces.forEach((mats) =>
        mats.forEach((m) => {
          m.map?.dispose();
          m.dispose();
        }),
      );
      [steel, knurl, rubber].forEach((m) => m.dispose());
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
