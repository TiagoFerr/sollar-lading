"use client";

import { useEffect, useRef, useState } from "react";
import { ScenePoster, SolarSceneLazy } from "./SolarSceneLazy";

/** Executa quando o navegador estiver ocioso (Safari não tem requestIdleCallback). Devolve o cancelamento. */
function whenIdle(run: () => void) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout: 1500 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 200);
  return () => window.clearTimeout(id);
}

/** Fundo do hero: reserva a área toda e só carrega a cena 3D quando ela fica visível e a página está ociosa. */
export function HeroScene() {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // texto e botão primeiro: o 3D espera a página terminar o trabalho de abertura
  useEffect(() => {
    if (!visible || ready) return;
    return whenIdle(() => setReady(true));
  }, [visible, ready]);

  return (
    <div id="hero-3d" ref={ref} aria-hidden="true" className="absolute inset-0 z-0">
      {ready ? <SolarSceneLazy active={visible} /> : <ScenePoster />}
    </div>
  );
}
