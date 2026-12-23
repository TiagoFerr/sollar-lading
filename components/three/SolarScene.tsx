"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PerspectiveCamera } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { buildCity } from "./city";
import { buildHouse, CYCLE, GRID_ATTACH } from "./house";
import { createLabels } from "./labels";
import { createFrameWatch } from "./quality";
import { createSkyReflection } from "./sky";
import { createSurfaces } from "./surfaces";

/** Opções de diagnóstico via URL: ?notex e ?perf (expõe o renderer para medir). */
function debugFlags() {
  return new URLSearchParams(window.location.search);
}

function Rig({ reduce, active }: { reduce: boolean; active: boolean }) {
  const { camera, scene, gl, invalidate, setDpr } = useThree();
  const parts = useMemo(() => {
    const surfaces = createSurfaces();
    return { surfaces, house: buildHouse(surfaces), city: buildCity(surfaces, GRID_ATTACH) };
  }, []);
  const controlsRef = useRef<OrbitControls | null>(null);
  const labelsRef = useRef<ReturnType<typeof createLabels> | null>(null);
  const free = useMemo(() => ({ on: false }), []);
  const timeline = useMemo(() => ({ t: reduce ? 10.5 : 0, clock: 0 }), [reduce]);
  const isTooSlow = useMemo(() => createFrameWatch(), []);

  useEffect(() => {
    const { surfaces, house, city } = parts;
    scene.add(city.root, house.root);
    gl.toneMappingExposure = 1.1;
    const sky = createSkyReflection(gl);
    scene.environment = sky.texture;
    scene.environmentIntensity = 0.7;
    /* nada que projeta sombra se mexe: o mapa é desenhado uma vez e reaproveitado em todos os quadros */
    const bakeShadows = () => {
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = true;
      invalidate();
    };
    bakeShadows();
    gl.domElement.addEventListener("webglcontextrestored", bakeShadows);
    /* arrastar com o mouse (ou o dedo) gira a casa; sem zoom nem pan, para não brigar com a rolagem */
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.6;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = 1.4;
    gl.domElement.style.touchAction = "pan-y";
    gl.domElement.style.cursor = "grab";
    controls.addEventListener("start", () => {
      free.on = true;
      gl.domElement.style.cursor = "grabbing";
    });
    controls.addEventListener("end", () => (gl.domElement.style.cursor = "grab"));
    controls.addEventListener("change", () => invalidate());
    controlsRef.current = controls;
    const host = gl.domElement.parentElement;
    const narrow = window.matchMedia("(max-width: 767px)").matches;
    const labels = narrow || !host ? null : createLabels(host, house.labels);
    labelsRef.current = labels;
    let alive = true;
    const flags = debugFlags();
    if (flags.has("perf")) (window as unknown as { __gl?: unknown }).__gl = gl;
    if (!flags.has("notex")) surfaces.load().then(() => alive && invalidate());
    return () => {
      alive = false;
      gl.domElement.removeEventListener("webglcontextrestored", bakeShadows);
      controls.dispose();
      controlsRef.current = null;
      labels?.dispose();
      labelsRef.current = null;
      scene.remove(city.root, house.root);
      scene.environment = null;
      sky.dispose();
      house.dispose();
      city.dispose();
      surfaces.dispose();
    };
  }, [parts, scene, gl, invalidate, camera, free]);

  // limita a 30 fps: metade do trabalho da GPU, imperceptível numa cena lenta
  useEffect(() => {
    if (reduce || !active) return;
    const id = window.setInterval(() => invalidate(), 33);
    return () => window.clearInterval(id);
  }, [reduce, active, invalidate]);

  useFrame((state, dt) => {
    if (!reduce) {
      const step = Math.min(dt, 0.05);
      timeline.clock += step;
      timeline.t = (timeline.t + step) % CYCLE;
      if (isTooSlow(dt * 1000)) setDpr(1); // aparelho fraco: troca nitidez por fluidez
    }
    parts.house.update({ ...timeline, camera: camera as PerspectiveCamera, reduce, freeCam: free.on });
    const c = controlsRef.current;
    if (c) {
      if (!free.on) c.target.copy(parts.house.target);
      c.update();
    }
    labelsRef.current?.update(camera, state.size);
  });
  return null;
}

export default function SolarScene({ active = true }: { active?: boolean }) {
  const [reduce] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const frameloop = !active ? "never" : "demand"; // 30 quadros/s via invalidate() em Rig; parada se reduce

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.5]}
      frameloop={frameloop}
      camera={{ fov: 38, near: 1, far: 160, position: [3, 4.4, 18] }}
      gl={{ antialias: true }}
      aria-label="Casa com painéis solares num bairro: a energia sai do telhado, passa pelo inversor e alimenta os aparelhos"
      className="h-full w-full"
    >
      <Rig reduce={reduce} active={active} />
    </Canvas>
  );
}
