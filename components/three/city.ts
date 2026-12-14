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

/**
 * Ambiente da maquete: sem rua, vizinhas ou bloco de terreno. A casa fica sobre um chão escuro
 * que se dissolve no fundo, com uma sombra de contato desenhada (barata) e vegetação nos cantos.
 */
function wire(a: THREE.Vector3, b: THREE.Vector3, sag: number) {
  const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const p = a.clone().lerp(b, t);
    p.y -= sag * Math.sin(Math.PI * t);
    return p;
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.03, 4, false);
}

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

  /* chão: elipse escura com borda esmaecida, e a sombra de contato por cima */
  const groundTex = feather("rgba(38,66,46,1)", "rgba(38,66,46,0)");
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
  flat(groundTex, 34, 28, -0.3, 0.8, -3);
  flat(shadowTex, 15, 12, -0.27, 0.6, -2);

  /* terraço de concreto em volta da casa e caminho até a escada */
  batch.box(12.2, 0.1, 9.6, S.concrete, 0, -0.24, 0.5);
  batch.box(1.7, 0.08, 3.4, S.concrete, 2.2, -0.2, 6.6);

  /* poste da rede elétrica, com o ramal de entrada até o medidor da casa */
  const woodPole = plain(0x6b5a48);
  const insul = plain(0xcfd6db);
  const wireMat = plain(0x1d2730);
  batch.box(0.28, 7.4, 0.28, woodPole, 7.6, 3.4, -0.55);
  batch.box(0.14, 0.14, 2.2, woodPole, 7.6, 6.7, -0.55);
  [-0.9, 0, 0.9].forEach((k) => batch.box(0.1, 0.22, 0.1, insul, 7.6, 6.88, -0.55 + k));
  batch.box(0.4, 0.6, 0.4, plain(0x8a949c), 7.85, 5.6, -0.55);
  [-0.12, 0.12].forEach((k) => {
    const w = wire(new THREE.Vector3(7.6, 6.2, -0.55 + k), attach.clone().add(new THREE.Vector3(0.05, 0, k * 0.6)), 0.7);
    batch.add(w, wireMat);
    w.dispose();
  });

  /* vegetação nos cantos: capim e arbustos escuros */
  const tones = [plain(0x2f5a3a), plain(0x3d6e42), plain(0x254a31)];
  const bush = new THREE.IcosahedronGeometry(0.5, 1);
  const blade = new THREE.ConeGeometry(0.09, 0.9, 4);
  const cluster = (x: number, z: number, n: number, k: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k;
      const r = 0.5 + (i % 3) * 0.35;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (i % 2 === 0) batch.add(bush, tones[(i + k) % 3], px, 0.1, pz, {}, new THREE.Vector3(1.0, 0.8, 1.0));
      else batch.add(blade, tones[(i + k + 1) % 3], px, 0.3, pz, { rz: 0.12 * (i % 3) });
    }
  };
  ([
    [-7.0, 5.4, 9, 0], [8.4, 0.8, 7, 2], [-7.6, -0.5, 8, 1], [-6.2, -5.2, 9, 2], [6.4, -5.4, 8, 0], [0.2, -6.2, 6, 1],
  ] as const).forEach(([x, z, n, k]) => cluster(x, z, n, k));
  bush.dispose();
  blade.dispose();

  /* cerca de madeira na frente do terreno, com abertura para o caminho */
  const fenceWood = S.wood;
  for (let x = -9; x <= 9.01; x += 1.5) {
    if (x > 1.2 && x < 3.4) continue;
    batch.box(0.12, 1.0, 0.12, fenceWood, x, 0.3, 7.6);
  }
  [[-9, 1.2], [3.4, 9]].forEach(([x0, x1]) => {
    [0.35, 0.75].forEach((y) => batch.box(x1 - x0, 0.07, 0.05, fenceWood, (x0 + x1) / 2, y, 7.6));
  });

  /* piscina no jardim da direita */
  const water = new THREE.MeshLambertMaterial({ color: 0x2f9ec8, emissive: 0x0d4a66 });
  mats.push(water);
  batch.box(4.4, 0.14, 3.2, S.concrete, 8.6, -0.18, 5.4);
  batch.box(3.8, 0.06, 2.6, water, 8.6, -0.12, 5.4);
  batch.box(0.9, 0.05, 0.4, plain(0xf1f4f7), 7.0, -0.08, 7.2); // espreguiçadeira
  batch.box(0.9, 0.05, 0.4, plain(0xf1f4f7), 8.2, -0.08, 7.2);

  /* pinheiros ao fundo e nas laterais */
  const trunkMat = plain(0x5a4a3a);
  const pineTrunk = new THREE.CylinderGeometry(0.12, 0.18, 1.2, 6);
  const pineCone = new THREE.ConeGeometry(1, 2.2, 7);
  const pine = (x: number, z: number, s0: number, k: number) => {
    const s = s0 * 0.7;
    batch.add(pineTrunk, trunkMat, x, 0.5 * s, z, {}, new THREE.Vector3(s, s, s));
    [0, 1, 2].forEach((i) => batch.add(pineCone, tones[(k + i) % 3], x, (1.4 + i * 1.05) * s, z, {}, new THREE.Vector3((1.5 - i * 0.35) * s, s, (1.5 - i * 0.35) * s)));
  };
  ([
    [-14, -4, 1.6, 0], [-12, -9, 1.9, 1], [-7, -10, 1.7, 2], [-2, -11, 2.0, 0], [4, -10.5, 1.8, 1], [10, -9, 1.9, 2],
    [13.5, -4, 1.7, 0], [14.5, 2, 1.5, 1], [-14.5, 3, 1.6, 2], [-12, 8, 1.4, 0], [13, 9, 1.4, 1],
  ] as const).forEach(([x, z, s, k]) => pine(x, z, s, k));
  pineTrunk.dispose();
  pineCone.dispose();

  /* canteiros de flores e luminárias do caminho */
  const flowerG = new THREE.IcosahedronGeometry(0.16, 0);
  const petals = [plain(0xe86a9a), plain(0xf2c94c), plain(0xf5f7fa), plain(0xff7a1a)];
  for (let i = 0; i < 16; i++) {
    const x = i < 10 ? -4.2 + i * 0.5 : 3.7 + (i - 10) * 0.45;
    batch.add(flowerG, petals[i % 4], x, 0.12 + (i % 3) * 0.03, 5.2 + (i % 2) * 0.25);
  }
  flowerG.dispose();
  const lampPost = plain(0x2b3a45);
  const lampGlow = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  mats.push(lampGlow);
  const lampBulb = new THREE.SphereGeometry(0.1, 8, 8);
  [[1.1, 6.0], [3.5, 6.0], [1.1, 7.2], [3.5, 7.2]].forEach(([x, z]) => {
    batch.box(0.07, 0.55, 0.07, lampPost, x, 0.08, z);
    batch.add(lampBulb, lampGlow, x, 0.42, z);
  });
  lampBulb.dispose();

  const meshes = batch.build(root);
  meshes.forEach((m) => geoms.push(m.geometry));

  function dispose() {
    geoms.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  }
  return { root, dispose };
}
