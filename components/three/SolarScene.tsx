"use client";

import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { Vector3, type PerspectiveCamera } from "three";
import { buildCity } from "./city";
import { buildHouse, CYCLE, GRID_ATTACH } from "./house";
import { buildSky } from "./sky";
import { createSurfaces } from "./surfaces";

/** Opções de diagnóstico via URL: ?notex, ?noshadow, ?perf (expõe o renderer para medir). */
function debugFlags() {
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.location.search);
}

const v = new Vector3();

function Rig({ reduce }: { reduce: boolean }) {
  const { camera, scene, gl, invalidate } = useThree();
  const parts = useMemo(() => {
    const surfaces = createSurfaces();
    return {
      surfaces,
      house: buildHouse(surfaces, true /* sem sombras: o ganho de fps vale mais que o detalhe */),
      city: buildCity(surfaces, GRID_ATTACH),
      sky: buildSky(),
    };
  }, []);
  const controlsRef = useRef<OrbitControls | null>(null);
  const labelsRef = useRef<HTMLDivElement[]>([]);
  const free = useMemo(() => ({ on: false }), []);
  const timeline = useMemo(() => ({ t: reduce ? 9.5 : 0 }), [reduce]);

  useEffect(() => {
    const { surfaces, house, city, sky } = parts;
    scene.add(city.root, house.root);
    gl.toneMappingExposure = 1.35;
    const env = sky.environment(gl);
    scene.environment = env;
    scene.environmentIntensity = 0.7;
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
    /* etiquetas: elementos HTML posicionados a cada quadro sobre os pontos 3D */
    const host = gl.domElement.parentElement;
    const narrow = window.matchMedia("(max-width: 767px)").matches;
    const els = narrow || !host ? [] : house.labels.map((l) => {
      const el = document.createElement("div");
      el.style.cssText = "position:absolute;left:0;top:0;display:flex;align-items:center;gap:6px;pointer-events:none;opacity:0;will-change:transform";
      el.innerHTML = `<span style="width:9px;height:9px;border-radius:9999px;background:var(--color-sun);box-shadow:0 0 0 3px rgb(255 122 26 / .3)"></span><span style="width:18px;height:1px;background:var(--color-sun)"></span><span style="font:500 13px var(--font-body),system-ui,sans-serif;color:var(--color-ice);background:rgb(10 42 61 / .85);border:1px solid rgb(255 122 26 / .6);border-radius:9999px;padding:3px 10px;white-space:nowrap">${l.text}</span>`;
      host.appendChild(el);
      return el;
    });
    labelsRef.current = els;
    let alive = true;
    const flags = debugFlags();
    if (flags.has("perf")) (window as unknown as { __gl?: unknown }).__gl = gl;
    if (!flags.has("notex")) surfaces.load().then(() => alive && invalidate());
    return () => {
      alive = false;
      controls.dispose();
      labelsRef.current.forEach((e) => e.remove());
      labelsRef.current = [];
      controlsRef.current = null;
      scene.remove(city.root, house.root);
      scene.environment = null;
      env.dispose();
      house.dispose();
      city.dispose();
      sky.dispose();
      surfaces.dispose();
    };
  }, [parts, scene, gl, invalidate, camera, free]);

  // limita a 30 fps: metade do trabalho da GPU, imperceptível numa cena lenta
  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => invalidate(), 33);
    return () => window.clearInterval(id);
  }, [reduce, invalidate]);

  useFrame((state, dt) => {
    if (!reduce) {
      timeline.t += Math.min(dt, 0.05);
      if (timeline.t >= CYCLE) timeline.t = 0;
    }
    parts.house.update({ t: timeline.t, clock: state.clock.elapsedTime, camera: camera as PerspectiveCamera, reduce, freeCam: free.on });
    const c = controlsRef.current;
    if (c) {
      if (!free.on) c.target.copy(parts.house.target);
      c.update();
    }
    const els = labelsRef.current;
    if (els.length) {
      const size = state.size;
      parts.house.labels.forEach((l, i) => {
        v.copy(l.pos).project(camera);
        const x = (v.x * 0.5 + 0.5) * size.width;
        const y = (-v.y * 0.5 + 0.5) * size.height;
        els[i].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateY(calc(-50% + ${l.dy ?? 0}px))`;
        els[i].style.opacity = String(l.k);
      });
    }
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
      shadows={false}
      dpr={1}
      frameloop={frameloop}
      camera={{ fov: 38, near: 0.1, far: 300, position: [3, 4.4, 18] }}
      gl={{ antialias: true }}
      aria-label="Casa com painéis solares num bairro: a energia sai do telhado, passa pelo inversor e alimenta os aparelhos"
      className="h-full w-full"
    >
      <Rig reduce={reduce} />
    </Canvas>
  );
}

