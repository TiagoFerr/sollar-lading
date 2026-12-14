"use client";

import { useEffect, useRef, useState } from "react";
import { ScenePoster, SolarSceneLazy } from "./SolarSceneLazy";

/** Fundo do hero: reserva a área toda e só carrega a cena 3D quando ela fica visível. */
export function HeroScene() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.isIntersecting) setSeen(true);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div id="hero-3d" ref={ref} aria-hidden="true" className="absolute inset-0 z-0">
      {seen ? <SolarSceneLazy active={visible} /> : <ScenePoster />}
    </div>
  );
}
