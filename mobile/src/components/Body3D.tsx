import React, { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, PanResponder, View } from "react-native";
import { useIsFocused } from "expo-router";
import { Asset } from "expo-asset";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { color, space, theme } from "../lib/theme";
import { useReducedMotion } from "../lib/feedback";
import type { MuscleGroup, MuscleVolume } from "../lib/muscles";
import { MuscleBody } from "./MuscleBody";
import { Canvas, useFrame, useLoader } from "./r3f";
import { T } from "./ui";

/**
 * Anatomical 3D body from BodyParts3D (CC BY 4.0, DBCLS). The model ships as
 * one GLB whose nodes are our training groups ("chest", "back", ...) plus
 * "muscle" (everything else), "bone" and "head". Each group is shaded from a
 * neutral tone to the theme accent by training volume. Drag to turn it; tap a
 * group to select it (the body turns to face it).
 *
 * The GLB is built from the BodyParts3D OBJ release by a conversion script
 * (grouping by English muscle name, decimated to ~105k triangles, 1.8 MB, so low-end phones turn it smoothly). The
 * dataset has no latissimus dorsi or rectus abdominis meshes, so "back" is
 * traps, rhomboids, teres, cuffs and spinal erectors, and "core" is the
 * obliques and serratus anterior. It has no face either: the head is cut
 * from the whole-body skin mesh.
 */

const MODEL = require("../../assets/models/body.glb");
const GROUPS = new Set<string>(["chest", "back", "shoulders", "biceps", "triceps", "legs", "glutes", "core", "calves", "forearms"]);
// Groups seen best from behind: selecting one turns the body round.
const BACK_SIDE = new Set<MuscleGroup>(["back", "glutes", "triceps", "calves"]);

function useModelUri() {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const a = Asset.fromModule(MODEL);
    a.downloadAsync().then(() => live && setUri(a.localUri ?? a.uri));
    return () => {
      live = false;
    };
  }, []);
  return uri;
}

type Paint = { color: THREE.Color; glow: number };

function Model({
  uri,
  paint,
  spin,
  angle,
  target,
  onSelect,
  onReady,
}: {
  uri: string;
  paint: (node: string) => Paint;
  spin: boolean;
  angle: React.RefObject<number>;
  target: React.RefObject<number | null>;
  onSelect: (g: MuscleGroup | null) => void;
  onReady: () => void;
}) {
  const gltf = useLoader(GLTFLoader, uri);
  const group = useRef<THREE.Group>(null);
  const meshes = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const list: { node: string; mat: THREE.MeshStandardMaterial }[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
      const node = m.name || m.parent?.name || "";
      const mat = new THREE.MeshStandardMaterial({
        roughness: node === "bone" ? 0.75 : node === "head" ? 0.6 : 0.55,
        metalness: 0.02,
        side: THREE.DoubleSide,
      });
      m.material = mat;
      m.userData.group = GROUPS.has(node) ? node : null;
      list.push({ node, mat });
    });
    return { scene, list };
  }, [gltf]);

  useEffect(onReady, [onReady]);

  // Repaint in place (no remount) when volumes, theme or selection change.
  useEffect(() => {
    for (const { node, mat } of meshes.list) {
      const p = paint(node);
      mat.color.copy(p.color);
      mat.emissive.copy(p.color);
      mat.emissiveIntensity = p.glow;
    }
  });

  useFrame((_, dt) => {
    if (!group.current) return;
    const t = target.current;
    if (t !== null) angle.current += (t - angle.current) * Math.min(1, dt * 6);
    else if (spin) angle.current += dt * 0.35;
    group.current.rotation.y = angle.current;
  });

  return (
    <group ref={group} position={[0, -1.5, 0]}>
      <primitive
        object={meshes.scene}
        onClick={(e: { stopPropagation: () => void; object: THREE.Object3D }) => {
          e.stopPropagation();
          onSelect((e.object.userData.group as MuscleGroup | null) ?? null);
        }}
      />
    </group>
  );
}

// WebGL can be missing (old Android WebView, blocked GPU): fall back to the 2D map.
class GLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function Body3D({
  volumes,
  selected,
  onSelect,
}: {
  volumes: MuscleVolume[];
  selected: MuscleGroup | null;
  onSelect: (g: MuscleGroup | null) => void;
}) {
  const reduced = useReducedMotion();
  const uri = useModelUri();
  // Off-screen (another tab is open) the canvas stops drawing, to save battery.
  const focused = useIsFocused();
  const [ready, setReady] = useState(false);
  const markReady = useMemo(() => () => setReady(true), []);
  const angle = useRef(0);
  const target = useRef<number | null>(null);
  const vol = new Map<MuscleGroup, number>(volumes.map((v) => [v.group, v.volume]));
  const max = volumes.reduce((m, v) => Math.max(m, v.volume), 0);
  const muscle = new THREE.Color(theme.dark ? "#5E636D" : "#B9BEC6");
  const bone = new THREE.Color(theme.dark ? "#8A8F98" : "#E4E2DC");
  const hot = new THREE.Color(color.flame);
  const paint = (node: string): Paint => {
    if (node === "bone") return { color: bone.clone(), glow: 0 };
    // Smooth mannequin head (cut from the dataset's skin) between muscle and bone.
    if (node === "head") return { color: muscle.clone().lerp(bone, 0.5), glow: 0 };
    const v = GROUPS.has(node) ? vol.get(node as MuscleGroup) ?? 0 : 0;
    // Squared so the top groups stand out from the lightly trained ones.
    const t = v > 0 && max > 0 ? 0.18 + 0.82 * (v / max) ** 2 : 0;
    const c = muscle.clone().lerp(hot, t);
    if (!selected) return { color: c, glow: t > 0 ? 0.1 : 0 };
    if (node === selected) return { color: (t > 0 ? c : muscle.clone().lerp(hot, 0.55)).offsetHSL(0, 0, 0.06), glow: 0.45 };
    // Everything else steps back so the selection reads at a glance.
    return { color: c.lerp(new THREE.Color(theme.dark ? "#2A2D33" : "#E8EAEE"), 0.45), glow: 0 };
  };

  // Turn to face the selection: front groups to 0, back groups to half a turn,
  // whichever way round is shorter from where the body is now.
  useEffect(() => {
    if (!selected) {
      target.current = null;
      return;
    }
    const face = BACK_SIDE.has(selected) ? Math.PI : 0;
    const turns = Math.round((angle.current - face) / (2 * Math.PI));
    target.current = face + turns * 2 * Math.PI;
  }, [selected]);

  const start = useRef(0);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: () => {
          target.current = null;
          start.current = angle.current;
        },
        onPanResponderMove: (_, g) => (angle.current = start.current + g.dx / 90),
      }),
    [],
  );

  return (
    <GLBoundary fallback={<MuscleBody volumes={volumes} />}>
      <View {...pan.panHandlers} style={{ height: 380 }} accessibilityLabel="3D body muscle map. Drag sideways to turn it, tap a muscle to see its exercises.">
        {uri ? (
          <Canvas
            key={theme.version}
            frameloop={focused ? "always" : "never"}
            camera={{ position: [0, 0.15, 4.6], fov: 36 }}
            style={{ flex: 1 }}
            onPointerMissed={() => onSelect(null)}
          >
            <hemisphereLight args={["#FFFFFF", "#2A2D33", theme.dark ? 0.9 : 0.7]} />
            <ambientLight intensity={0.3} />
            <directionalLight position={[2.5, 4, 4]} intensity={1.5} />
            <directionalLight position={[-3, 2, -4]} intensity={0.8} />
            <Suspense fallback={null}>
              <Model uri={uri} paint={paint} spin={!reduced && !selected} angle={angle} target={target} onSelect={onSelect} onReady={markReady} />
            </Suspense>
          </Canvas>
        ) : null}
        {!ready ? (
          <View pointerEvents="none" style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", gap: space.sm }}>
            <ActivityIndicator color={color.textMuted} />
            <T variant="small" tone="faint">
              Loading 3D body
            </T>
          </View>
        ) : null}
      </View>
      <T variant="caption" tone="faint" style={{ textAlign: "center", marginTop: space.xs }}>
        Drag to turn, tap a muscle
      </T>
      <T variant="caption" tone="faint" style={{ textAlign: "center", marginTop: 2, fontSize: 10 }}>
        Model: BodyParts3D, © DBCLS, CC BY 4.0
      </T>
    </GLBoundary>
  );
}
