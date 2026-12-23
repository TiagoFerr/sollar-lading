import { Vector3, type Camera } from "three";

export type Label = {
  text: string;
  pos: Vector3;
  /** instante (s) em que aparece */
  start: number;
  /** o quanto já apareceu (0..1) */
  k: number;
  dy?: number;
};

const EDGE = 12;

/** Lado em que a etiqueta cabe: à direita do ponto ou, se fosse cortada pela borda, à esquerda. */
export function labelSide(x: number, width: number, viewport: number): "right" | "left" {
  return x + width + EDGE > viewport && x - width >= EDGE ? "left" : "right";
}

/** Etiquetas em HTML posicionadas sobre pontos da cena. */
export function createLabels(host: HTMLElement, labels: Label[]) {
  const v = new Vector3();
  const items = labels.map((label) => {
    const el = document.createElement("div");
    el.style.cssText =
      "position:absolute;left:0;top:0;display:flex;align-items:center;gap:6px;pointer-events:none;opacity:0;will-change:transform";
    const dot = document.createElement("span");
    dot.style.cssText = "width:9px;height:9px;border-radius:9999px;background:var(--color-sun);box-shadow:0 0 0 3px rgb(255 122 26 / .3)";
    const line = document.createElement("span");
    line.style.cssText = "width:18px;height:1px;background:var(--color-sun)";
    const text = document.createElement("span");
    text.style.cssText =
      "font:500 13px var(--font-body),system-ui,sans-serif;color:var(--color-ice);background:rgb(10 42 61 / .85);border:1px solid rgb(255 122 26 / .6);border-radius:9999px;padding:3px 10px;white-space:nowrap";
    text.textContent = label.text;
    el.append(dot, line, text);
    host.appendChild(el);
    return { el, label, width: 0, transform: "", opacity: "" };
  });

  /** Só toca no DOM quando a posição ou a opacidade mudam. */
  function update(camera: Camera, size: { width: number; height: number }) {
    items.forEach((it) => {
      const opacity = it.label.k.toFixed(2);
      if (opacity !== it.opacity) it.el.style.opacity = it.opacity = opacity;
      if (it.label.k === 0) return;
      it.width ||= it.el.offsetWidth;
      v.copy(it.label.pos).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      const left = labelSide(x, it.width, size.width) === "left";
      const transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(${left ? "-100%" : "0"}, calc(-50% + ${it.label.dy ?? 0}px))`;
      if (transform === it.transform) return;
      it.transform = it.el.style.transform = transform;
      it.el.style.flexDirection = left ? "row-reverse" : "row";
    });
  }

  return { update, dispose: () => items.forEach((it) => it.el.remove()) };
}
