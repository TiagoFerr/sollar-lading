import * as THREE from "three";

/** Cor do horizonte, usada também na neblina para o chão se fundir ao céu. */
export const HORIZON = 0xf6eee2;

export type Sky = {
  root: THREE.Group;
  /** mapa de reflexo (para vidros e painéis) gerado a partir do próprio céu */
  environment: (renderer: THREE.WebGLRenderer) => THREE.Texture;
  dispose: () => void;
};

function skyTexture() {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#5f9fdc"); // zênite
  grad.addColorStop(0.45, "#9cc8ec");
  grad.addColorStop(0.72, "#cfe3f3");
  grad.addColorStop(0.9, "#f6eee2"); // horizonte quente
  grad.addColorStop(1, "#f6eee2");
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function cloudTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,.95)");
  r.addColorStop(0.55, "rgba(255,255,255,.55)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function buildSky(): Sky {
  const root = new THREE.Group();
  const geoms: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const skyTex = skyTexture();
  texs.push(skyTex);
  const domeGeom = new THREE.SphereGeometry(150, 32, 24);
  const domeMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false });
  geoms.push(domeGeom);
  mats.push(domeMat);
  const dome = new THREE.Mesh(domeGeom, domeMat);
  dome.renderOrder = -10;
  root.add(dome);

  // nuvens: grupos de manchas suaves, paradas (a animação fica só na casa)
  const cloudTex = cloudTexture();
  texs.push(cloudTex);
  const puffs: [number, number, number, number][][] = [
    [[-40, 38, -90, 30], [-28, 40, -90, 38], [-16, 37, -90, 28], [-34, 35, -90, 24]],
    [[30, 52, -100, 34], [44, 55, -100, 40], [58, 51, -100, 30]],
    [[-70, 30, -60, 22], [-60, 32, -60, 26]],
    [[75, 34, -70, 24], [86, 36, -70, 28], [64, 32, -70, 20]],
    [[6, 60, -110, 36], [20, 62, -110, 30]],
  ];
  puffs.flat().forEach(([x, y, z, s]) => {
    const m = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
    mats.push(m);
    const sp = new THREE.Sprite(m);
    sp.position.set(x, y, z);
    sp.scale.set(s * 1.7, s * 0.8, 1);
    root.add(sp);
  });

  function environment(renderer: THREE.WebGLRenderer) {
    const tmp = new THREE.Scene();
    const m = new THREE.Mesh(domeGeom, new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }));
    tmp.add(m);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromScene(tmp, 0.02);
    pmrem.dispose();
    (m.material as THREE.Material).dispose();
    return rt.texture;
  }

  function dispose() {
    geoms.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  }

  return { root, environment, dispose };
}
