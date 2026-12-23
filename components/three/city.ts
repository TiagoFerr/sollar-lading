import * as THREE from "three";
import { leafBlob } from "./foliage";
import { StaticBatch } from "./merge";
import type { Surfaces } from "./surfaces";

export type City = {
  root: THREE.Group;
  dispose: () => void;
};

/** Chão que se dissolve no fundo da página. */
function groundTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  r.addColorStop(0, "rgba(34,50,62,1)");
  r.addColorStop(0.55, "rgba(34,50,62,1)");
  r.addColorStop(1, "rgba(34,50,62,0)");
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
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.025, 4, false);
}

/** Posição do poste da rede, ao lado do terreno. */
export const POLE = new THREE.Vector3(7.0, 0, -2.2);

const C = {
  lawn: [0x3f6a40, 0x477347],
  asphalt: 0x2b353e,
  curb: 0x98a2aa,
  paint: 0xe9edf0,
  yellow: 0xd9b44a,
  wall: 0xb3bcc3,
  cap: 0x5a6872,
  glass: 0x26394a,
  frame: 0xb4bdc4,
  slab: 0x55626c,
  trunk: 0x6b5644,
  leaves: [0x41703f, 0x55874a, 0x37623d],
  soil: 0x4a3d33,
  pot: 0x55626c,
  lamp: 0x3a4a56,
  pole: 0x7a6857,
  insulator: 0xcfd6db,
  wire: 0x1d2730,
} as const;

/**
 * Ambiente urbano da maquete: lote gramado com muro baixo, calçada com meio-fio, rua com faixas,
 * postes de iluminação, o poste da rede, casas vizinhas e árvores em canteiros.
 */
export function buildCity(surfaces: Surfaces, attach: THREE.Vector3): City {
  const root = new THREE.Group();
  const S = surfaces.mat;
  const batch = new StaticBatch();
  const glow = new THREE.MeshBasicMaterial({ color: 0xffd08a }); // janelas e luminárias acesas

  const groundTex = groundTexture();
  const groundMat = new THREE.MeshLambertMaterial({ map: groundTex, transparent: true, depthWrite: false });
  const groundGeom = new THREE.PlaneGeometry(46, 40);
  const ground = new THREE.Mesh(groundGeom, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.3, 0);
  ground.renderOrder = -3; // antes dos demais transparentes
  ground.receiveShadow = true;
  root.add(ground);

  /** gramado em faixas de dois tons, como recém-aparado */
  const lawn = (x0: number, x1: number, z0: number, z1: number, step = 1) => {
    const n = Math.round((x1 - x0) / step);
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) batch.box(w, 0.08, z1 - z0, C.lawn[i % 2], x0 + (i + 0.5) * w, -0.26, (z0 + z1) / 2);
  };

  /* lote: gramado inteiro, terraço de concreto por cima e caminho até a calçada */
  lawn(-9.6, 9.4, -5.6, 7.5);
  batch.box(12.2, 0.1, 8.6, S.concrete, 0, -0.24, 0.6);
  batch.box(1.7, 0.1, 2.7, S.concrete, 2.2, -0.24, 6.2);
  [
    [-9.6, -5.6, 9.4, -5.6],
    [-9.6, -5.6, -9.6, 7.5],
    [9.4, -5.6, 9.4, 7.5],
  ].forEach(([x0, z0, x1, z1]) => batch.box(x1 - x0 + 0.14, 0.16, z1 - z0 + 0.14, C.curb, (x0 + x1) / 2, -0.22, (z0 + z1) / 2)); // borda do lote

  /* calçada, meio-fio e rua */
  batch.box(34, 0.14, 2.3, S.concrete, 0, -0.17, 8.6);
  batch.box(34, 0.18, 0.18, C.curb, 0, -0.17, 9.8);
  batch.box(34, 0.1, 5.6, C.asphalt, 0, -0.24, 12.7);
  for (let i = 0; i < 8; i++) batch.box(1.6, 0.02, 0.14, C.paint, -14 + i * 4, -0.18, 12.7);
  for (let i = 0; i < 7; i++) batch.box(0.5, 0.02, 3.4, C.paint, 3.4 + i * 0.8, -0.18, 12.2); // faixa de pedestres
  batch.box(34, 0.14, 2.0, S.concrete, 0, -0.17, 16.6);
  batch.box(34, 0.18, 0.18, C.curb, 0, -0.17, 15.5);
  batch.box(34, 0.02, 0.1, C.yellow, 0, -0.18, 15.2);

  /* muro baixo na frente do lote, com abertura para o caminho */
  ([[-9.6, 1.1], [3.3, 9.4]] as const).forEach(([x0, x1]) => {
    batch.box(x1 - x0, 0.9, 0.2, C.wall, (x0 + x1) / 2, 0.2, 7.5);
    batch.box(x1 - x0 + 0.1, 0.08, 0.32, C.cap, (x0 + x1) / 2, 0.69, 7.5);
  });
  [1.1, 3.3].forEach((x) => {
    batch.box(0.34, 1.25, 0.34, C.wall, x, 0.36, 7.5); // pilares do portão
    batch.box(0.44, 0.08, 0.44, C.cap, x, 1.02, 7.5);
  });

  /* casas vizinhas: dois andares, platibanda, janelas com caixilho, sacada e porta */
  const tones = [0x7d8993, 0x948c80, 0x6f7d88];
  const neighbor = (x: number, z: number, w: number, d: number, h: number, k: number, litMask: number) => {
    const wall = tones[k % 3];
    lawn(x - w / 2 - 1.1, x + w / 2 + 1.1, z - d / 2 - 0.8, z + d / 2 + 1.6);
    batch.box(w, h, d, wall, x, h / 2 - 0.2, z);
    batch.box(w + 0.06, 0.35, d + 0.06, C.slab, x, -0.05, z); // rodapé
    batch.box(w + 0.12, 0.14, d + 0.12, C.frame, x, h * 0.48, z); // friso entre os andares
    batch.box(w + 0.4, 0.16, d + 0.4, C.slab, x, h - 0.16, z); // laje
    ([[0, d / 2, w + 0.4, 0.16], [0, -d / 2, w + 0.4, 0.16], [w / 2, 0, 0.16, d + 0.4], [-w / 2, 0, 0.16, d + 0.4]] as const).forEach(
      ([ox, oz, bw, bd]) => batch.box(bw, 0.36, bd, C.frame, x + ox * 1.03, h + 0.08, z + oz * 1.03),
    ); // platibanda
    batch.box(1.0, 0.55, 0.8, C.wall, x - w * 0.22, h + 0.18, z - d * 0.15); // condensadora
    batch.box(1.3, 0.7, 1.3, C.wall, x + w * 0.25, h + 0.25, z - d * 0.2); // caixa-d'água
    const pane = (on: boolean, px: number, py: number, pz: number, ww: number, wh: number, side: boolean) => {
      const dims = (t: number, extra: number): [number, number, number] =>
        side ? [t, wh + extra, ww + extra] : [ww + extra, wh + extra, t];
      batch.box(...dims(0.08, 0.16), C.frame, px, py, pz);
      batch.box(...dims(0.12, 0), on ? glow : C.glass, px, py, pz);
      batch.box(...dims(0.14, 0).map((v, i) => (i === (side ? 2 : 0) ? 0.06 : v)) as [number, number, number], C.frame, px, py, pz); // montante
    };
    [0, 1].forEach((floor) => {
      const y = 1.35 + floor * h * 0.47;
      [-1, 0, 1].forEach((c) => {
        if (floor === 0 && c === 1) return; // lugar da porta
        const on = ((litMask >> (floor * 3 + c + 1)) & 1) === 1;
        pane(on, x + c * w * 0.3, y, z + d / 2, w * 0.2, h * 0.24, false);
      });
      [-1, 1].forEach((c) => pane(((litMask >> (floor + 1 + c)) & 1) === 1, x + w / 2, y, z + c * d * 0.24, d * 0.22, h * 0.24, true));
    });
    batch.box(w * 0.18, 2.1, 0.12, C.cap, x + w * 0.3, 0.9, z + d / 2); // porta
    batch.box(w * 0.26, 0.1, 0.9, C.slab, x + w * 0.3, 2.1, z + d / 2 + 0.4); // marquise
  };
  neighbor(-14.5, -1, 6, 5.6, 5.4, 0, 0b010110);
  neighbor(-4, -11, 6.4, 5.4, 5.8, 1, 0b101001);
  neighbor(13.5, -11, 6.4, 5.4, 5.4, 2, 0b011010);

  /* árvores em canteiros e arbustos em vasos */
  const blobs = C.leaves.map((color, i) => leafBlob(color, i + 1));
  const trunkG = new THREE.CylinderGeometry(0.07, 0.15, 1.7, 7);
  const v3 = (x: number, y = x, z = x) => new THREE.Vector3(x, y, z);
  const tree = (x: number, z: number, s: number, k: number, planter: boolean) => {
    if (planter) {
      batch.box(1.2, 0.12, 1.2, C.curb, x, -0.12, z);
      batch.box(1.0, 0.14, 1.0, C.soil, x, -0.12, z);
    }
    const turn = k * 1.7;
    batch.add(trunkG, C.trunk, x, 0.6 * s, z, {}, v3(s));
    batch.add(trunkG, C.trunk, x + 0.2 * s, 1.45 * s, z, { rz: -0.6 }, v3(0.5 * s));
    (
      [
        [0, 2.25, 0, 0.95],
        [0.62, 1.85, 0.2, 0.66],
        [-0.55, 1.8, 0.32, 0.62],
        [0.05, 1.75, -0.6, 0.64],
        [0.15, 2.85, 0.1, 0.58],
      ] as const
    ).forEach(([bx, by, bz, r], i) => {
      const cx = bx * Math.cos(turn) - bz * Math.sin(turn);
      const cz = bx * Math.sin(turn) + bz * Math.cos(turn);
      batch.add(blobs[(k + i) % 3], 0, x + cx * s, by * s, z + cz * s, { ry: turn + i }, v3(r * s, r * 0.88 * s, r * s));
    });
  };
  tree(-8.2, 8.6, 1.1, 0, true);
  tree(-1.8, 8.6, 1.0, 1, true);
  tree(-7.9, 2.6, 1.05, 2, false);
  tree(-7.4, -4.0, 1.2, 1, false);
  tree(8.0, -4.2, 1.0, 0, false);
  const potG = new THREE.CylinderGeometry(0.3, 0.22, 0.5, 12);
  [[-4.6, 6.7], [-6.6, 6.7], [5.2, 6.7], [7.4, 6.7]].forEach(([x, z], i) => {
    batch.add(potG, C.pot, x, 0.03, z);
    batch.add(blobs[i % 3], 0, x, 0.55, z, { ry: i }, v3(0.44, 0.42, 0.44));
  });
  [trunkG, potG, ...blobs].forEach((g) => g.dispose());

  /* postes de iluminação na calçada */
  const postG = new THREE.CylinderGeometry(0.05, 0.09, 5.2, 8);
  [-11, -3.6, 10, 15].forEach((x) => {
    batch.add(postG, C.lamp, x, 2.4, 9.3);
    batch.box(0.3, 0.16, 0.3, C.lamp, x, -0.04, 9.3);
    batch.box(0.07, 0.07, 1.3, C.lamp, x, 5.0, 9.9);
    batch.soft(0.3, 0.12, 0.62, C.lamp, x, 5.0, 10.5, 0.05);
    batch.box(0.22, 0.04, 0.5, glow, x, 4.93, 10.5);
  });
  postG.dispose();

  /* poste da rede elétrica, com o ramal de entrada até o medidor da casa */
  batch.put(new THREE.CylinderGeometry(0.11, 0.17, 7.5, 10), C.pole, POLE.x, 3.45, POLE.z);
  batch.box(2.2, 0.14, 0.12, C.pole, POLE.x, 6.7, POLE.z);
  const insulatorG = new THREE.CylinderGeometry(0.05, 0.08, 0.24, 8);
  [-0.9, 0, 0.9].forEach((k) => batch.add(insulatorG, C.insulator, POLE.x + k, k === 0 ? 7.3 : 6.88, POLE.z));
  insulatorG.dispose();
  batch.put(new THREE.CylinderGeometry(0.26, 0.26, 0.75, 14), 0x9aa5ad, POLE.x + 0.05, 5.6, POLE.z - 0.42); // transformador
  batch.put(new THREE.CylinderGeometry(0.29, 0.29, 0.06, 14), C.cap, POLE.x + 0.05, 5.99, POLE.z - 0.42);
  [-0.12, 0.12].forEach((k) =>
    batch.put(wire(new THREE.Vector3(POLE.x + k, 6.2, POLE.z), attach.clone().add(new THREE.Vector3(0.05, 0, k * 0.6)), 0.8), C.wire),
  );

  const built = batch.build(root);
  built.meshes.forEach((m) => (m.renderOrder = 1)); // depois da casa, que encobre parte da rua e dos vizinhos

  function dispose() {
    built.dispose();
    [groundGeom, groundMat, groundTex, glow].forEach((r) => r.dispose());
  }
  return { root, dispose };
}
