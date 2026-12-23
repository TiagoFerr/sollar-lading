import * as THREE from "three";

/** Mapa de reflexo (painéis, vidros e metais): um céu em degradê com o clarão do sol. */
export function createSkyReflection(renderer: THREE.WebGLRenderer) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "#5f9fdc"); // zênite
  grad.addColorStop(0.3, "#9cc8ec");
  grad.addColorStop(0.48, "#f6eee2"); // horizonte quente
  grad.addColorStop(0.52, "#4a5258"); // chão
  grad.addColorStop(1, "#2a3238");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 128);
  const sun = g.createRadialGradient(70, 34, 2, 70, 34, 26);
  sun.addColorStop(0, "rgba(255,250,235,1)");
  sun.addColorStop(1, "rgba(255,225,170,0)");
  g.fillStyle = sun;
  g.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromEquirectangular(tex);
  pmrem.dispose();
  tex.dispose();
  return { texture: target.texture, dispose: () => target.dispose() };
}
