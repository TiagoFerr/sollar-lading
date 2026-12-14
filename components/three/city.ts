import * as THREE from "three";
import { StaticBatch } from "./merge";
import type { Surfaces } from "./surfaces";

export type City = {
  root: THREE.Group;
  dispose: () => void;
};

function feather(inner: string, outer: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  r.addColorStop(0, inner);
  r.addColorStop(0.6, inner);
  r.addColorStop(1, outer);
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function wire(a: THREE.Vector3, b: THREE.Vector3, sag: number) {
  const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const p = a.clone().lerp(b, t);
    p.y -= sag * Math.sin(Math.PI * t);
    return p;
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.03, 4, false);
}

/** Posição do poste da rede, na calçada em frente ao terreno. */
export const POLE = new THREE.Vector3(7.0, 0, -2.2);

/**
 * Ambiente urbano da maquete: lote com muro baixo, calçada com meio-fio, rua com faixas,
 * postes de iluminação, o poste da rede, casas vizinhas modernas e simples e árvores em canteiros.
 * Chão escuro que se dissolve no fundo, com sombra de contato desenhada (barata).
 */
export function buildCity(surfaces: Surfaces, attach: THREE.Vector3): City {
  const root = new THREE.Group();
  const S = surfaces.mat;
  const batch = new StaticBatch();
  const mats: THREE.Material[] = [];
  const geoms: THREE.BufferGeometry[] = [];
  const texs: THREE.Texture[] = [];
  const plain = (color: number) => {
    const m = new THREE.MeshLambertMaterial({ color });
    mats.push(m);
    return m;
  };
  const glowMat = (color: number) => {
    const m = new THREE.MeshBasicMaterial({ color });
    mats.push(m);
    return m;
  };

  /* chão escuro com borda esmaecida e sombra de contato */
  const groundTex = feather("rgba(30,42,52,1)", "rgba(30,42,52,0)");
  const shadowTex = feather("rgba(0,0,0,0.55)", "rgba(0,0,0,0)");
  texs.push(groundTex, shadowTex);
  const flat = (tex: THREE.Texture, w: number, d: number, y: number, z: number, order: number) => {
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
    mats.push(m);
    const g = new THREE.PlaneGeometry(w, d);
    geoms.push(g);
    const o = new THREE.Mesh(g, m);
    o.rotation.x = -Math.PI / 2;
    o.position.set(0, y, z);
    o.renderOrder = order;
    root.add(o);
  };
  flat(groundTex, 44, 36, -0.3, 1.5, -3);
  flat(shadowTex, 15, 12, -0.27, 0.6, -2);

  /* lote: terraço de concreto, gramado curto e caminho até a calçada */
  const lawn = plain(0x35603f);
  batch.box(12.2, 0.1, 9.6, S.concrete, 0, -0.24, 0.5);
  batch.box(1.7, 0.08, 3.6, S.concrete, 2.2, -0.2, 6.7);
  batch.box(5.2, 0.06, 2.2, lawn, -3.4, -0.22, 6.5);
  batch.box(4.4, 0.06, 2.2, lawn, 6.1, -0.22, 6.5);
  batch.box(3.0, 0.06, 6.0, lawn, -8.2, -0.22, 2.0);

  /* calçada, meio-fio e rua */
  const asphalt = plain(0x27313a);
  const curb = plain(0xb9c0c6);
  const paint = plain(0xf1f4f7);
  const yellow = plain(0xf2c94c);
  batch.box(34, 0.14, 2.4, S.concrete, 0, -0.17, 8.5);
  batch.box(34, 0.18, 0.18, curb, 0, -0.17, 9.8);
  batch.box(34, 0.1, 5.6, asphalt, 0, -0.24, 12.7);
  for (let i = 0; i < 8; i++) batch.box(1.6, 0.02, 0.14, paint, -14 + i * 4, -0.18, 12.7);
  for (let i = 0; i < 7; i++) batch.box(0.5, 0.02, 3.4, paint, 3.4 + i * 0.8, -0.18, 12.2); // faixa de pedestres
  batch.box(34, 0.14, 2.0, S.concrete, 0, -0.17, 16.6);
  batch.box(34, 0.18, 0.18, curb, 0, -0.17, 15.5);
  batch.box(34, 0.02, 0.1, yellow, 0, -0.18, 15.2);

  /* muro baixo na frente do lote, com abertura para o caminho */
  const wall = plain(0xcfd5d9);
  const cap = plain(0x4b5963);
  ([[-9, 1.1], [3.3, 9]] as const).forEach(([x0, x1]) => {
    batch.box(x1 - x0, 0.9, 0.22, wall, (x0 + x1) / 2, 0.2, 7.6);
    batch.box(x1 - x0 + 0.1, 0.08, 0.3, cap, (x0 + x1) / 2, 0.69, 7.6);
  });
  [1.1, 3.3].forEach((x) => batch.box(0.3, 1.2, 0.3, cap, x, 0.35, 7.6)); // pilares do portão

  /* casas vizinhas modernas e simples (caixas de dois andares, telhado plano, janelas acesas) */
  const glass = plain(0x1c2b37);
  const lit = glowMat(0xffd08a);
  const tones = [plain(0xc9cfd4), plain(0xe3ddd2), plain(0x98a3ab)];
  const slab = plain(0x2a343c);
  const neighbor = (x: number, z: number, w: number, d: number, h: number, k: number, litMask: number) => {
    batch.box(w, h, d, tones[k % 3], x, h / 2 - 0.2, z);
    batch.box(w + 0.5, 0.18, d + 0.5, slab, x, h - 0.1, z); // laje de cobertura
    [0, 1].forEach((floor) =>
      [-1, 0, 1].forEach((c) => {
        const on = ((litMask >> (floor * 3 + c + 1)) & 1) === 1;
        batch.box(w * 0.22, h * 0.26, 0.06, on ? lit : glass, x + c * w * 0.3, 1.2 + floor * h * 0.45, z + d / 2 + 0.03);
      }),
    );
    batch.box(w * 0.2, h * 0.34, 0.06, slab, x + w * 0.33, 0.9, z + d / 2 + 0.04); // garagem/porta
  };
  neighbor(-14.5, -1, 6, 5.6, 5.4, 0, 0b010110);
  neighbor(-4, -11, 6.4, 5.4, 5.8, 1, 0b101001);
  neighbor(13.5, -11, 6.4, 5.4, 5.4, 2, 0b011010);

  /* árvores em canteiros e arbustos em vasos */
  const trunkMat = plain(0x5a4a3a);
  const crowns = [plain(0x3d6e42), plain(0x4f8a4f), plain(0x2f5a3a)];
  const trunkG = new THREE.CylinderGeometry(0.09, 0.14, 1.6, 7);
  const crownG = new THREE.IcosahedronGeometry(1, 1);
  const pit = plain(0x1b242b);
  const tree = (x: number, z: number, s: number, k: number) => {
    batch.box(1.0, 0.12, 1.0, pit, x, -0.12, z);
    batch.add(trunkG, trunkMat, x, 0.65 * s, z, {}, new THREE.Vector3(s, s, s));
    batch.add(crownG, crowns[k % 3], x, 2.0 * s, z, {}, new THREE.Vector3(1.15 * s, 1.0 * s, 1.15 * s));
    batch.add(crownG, crowns[(k + 1) % 3], x + 0.5 * s, 1.6 * s, z + 0.2 * s, {}, new THREE.Vector3(0.7 * s, 0.65 * s, 0.7 * s));
  };
  ([[-8.5, 8.5, 1.1, 0], [-1.5, 8.5, 1.0, 1], [-10.5, 4.0, 0.95, 1]] as const).forEach(([x, z, s, k]) => tree(x, z, s, k));
  trunkG.dispose();
  crownG.dispose();
  const potG = new THREE.CylinderGeometry(0.28, 0.22, 0.5, 10);
  const shrubG = new THREE.IcosahedronGeometry(0.4, 1);
  const potMat = plain(0x3b4650);
  [[-4.6, 6.4], [-6.6, 6.4], [6.5, 6.4], [8.2, 6.4]].forEach(([x, z], i) => {
    batch.add(potG, potMat, x, 0.05, z);
    batch.add(shrubG, crowns[i % 3], x, 0.55, z, {}, new THREE.Vector3(1.1, 1.0, 1.1));
  });
  potG.dispose();
  shrubG.dispose();

  /* postes de iluminação na calçada */
  const lampMetal = plain(0x2b3a45);
  const lampGlow = glowMat(0xffe0a8);
  [-11, -3, 10, 15].forEach((x) => {
    batch.box(0.12, 5.2, 0.12, lampMetal, x, 2.4, 9.2);
    batch.box(0.12, 0.12, 1.4, lampMetal, x, 5.0, 9.8);
    batch.box(0.5, 0.1, 0.3, lampGlow, x, 4.92, 10.3);
  });

  /* poste da rede elétrica na calçada, com o ramal de entrada até o medidor da casa */
  const woodPole = plain(0x6b5a48);
  const insul = plain(0xcfd6db);
  const wireMat = plain(0x1d2730);
  batch.box(0.28, 7.4, 0.28, woodPole, POLE.x, 3.4, POLE.z);
  batch.box(2.2, 0.14, 0.14, woodPole, POLE.x, 6.7, POLE.z);
  [-0.9, 0, 0.9].forEach((k) => batch.box(0.1, 0.22, 0.1, insul, POLE.x + k, 6.88, POLE.z));
  batch.box(0.4, 0.6, 0.4, plain(0x8a949c), POLE.x + 0.1, 5.6, POLE.z - 0.35);
  [-0.12, 0.12].forEach((k) => {
    const w = wire(new THREE.Vector3(POLE.x + k, 6.2, POLE.z), attach.clone().add(new THREE.Vector3(0.05, 0, k * 0.6)), 0.8);
    batch.add(w, wireMat);
    w.dispose();
  });

  const meshes = batch.build(root);
  meshes.forEach((m) => geoms.push(m.geometry));

  function dispose() {
    geoms.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  }
  return { root, dispose };
}
