import * as THREE from "three";
import { leafBlob } from "./foliage";
import type { Label } from "./labels";
import { Emitters } from "./lights";
import { StaticBatch } from "./merge";
import { createPolyline, type Polyline } from "./path";
import type { Surfaces } from "./surfaces";

/** Duração (s) de um ciclo completo da animação. */
export const CYCLE = 13;

/** Ponto da fachada onde o ramal da rede elétrica chega à casa (usado pela vizinhança). */
export const GRID_ATTACH = new THREE.Vector3(5.25, 1.1, -0.55);

export type HouseFrame = {
  /** tempo da linha do tempo, em segundos (0..CYCLE) */
  t: number;
  /** relógio contínuo, para a oscilação dos feixes de luz */
  clock: number;
  camera: THREE.PerspectiveCamera;
  reduce: boolean;
  /** true depois que o usuário mexeu na câmera: a casa não a reposiciona mais */
  freeCam?: boolean;
};

export type House = {
  root: THREE.Group;
  update: (f: HouseFrame) => void;
  /** ponto para onde a câmera olha (centro da órbita) */
  target: THREE.Vector3;
  labels: Label[];
  dispose: () => void;
};

const PET = 0x0f3d56;
const SOL = 0xff7a1a;
const C = {
  wall: 0xe9e2d6,
  trim: 0xf2efe9,
  dark: 0x2a3640,
  roof: 0x59656e,
  seam: 0x66737c,
  hedge: 0x4a7a4c,
  flower: 0xd8678f,
  rug: 0x7f9db2,
  fabric: 0x3f5a70,
  cushion: 0xc9d5de,
  walnut: 0x7a583e,
  white: 0xf1f4f7,
  stone: 0xe4e0d8,
  sky: 0x9ccbe6,
  steel: 0xa8b2b9,
  cable: 0x16202a,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (x: number) => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Módulo monocristalino: 10 x 6 células de cantos chanfrados, com barramentos finos e moldura clara. */
function panelTexture() {
  const t = canvasTexture(1024, 512, (g) => {
    g.fillStyle = "#c3ccd3"; // moldura
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = "#6f8799"; // fundo entre as células
    g.fillRect(14, 14, 996, 484);
    const [cw, ch, gap, cut] = [98.4, 79.4, 3, 11];
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 6; j++) {
        const x = 20 + i * cw + gap / 2;
        const y = 18 + j * ch + gap / 2;
        const [w, h] = [cw - gap, ch - gap];
        const cell = g.createLinearGradient(x, y, x + w, y + h);
        cell.addColorStop(0, "#173b63");
        cell.addColorStop(1, "#0b2444");
        g.fillStyle = cell;
        g.beginPath();
        g.moveTo(x + cut, y);
        g.lineTo(x + w - cut, y);
        g.lineTo(x + w, y + cut);
        g.lineTo(x + w, y + h - cut);
        g.lineTo(x + w - cut, y + h);
        g.lineTo(x + cut, y + h);
        g.lineTo(x, y + h - cut);
        g.lineTo(x, y + cut);
        g.closePath();
        g.fill();
        g.fillStyle = "rgba(190,210,228,.45)";
        for (let b = 1; b <= 3; b++) g.fillRect(x, y + (b * h) / 4 - 0.75, w, 1.5);
      }
    }
  });
  t.anisotropy = 8;
  return t;
}

function softTexture(inner: string, outer: string) {
  return canvasTexture(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, inner);
    r.addColorStop(1, outer);
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
}

type Cable = { path: Polyline; start: number; count: number; first: number };

export function buildHouse(surfaces: Surfaces): House {
  const root = new THREE.Group();
  const house = new THREE.Group();
  root.add(house);

  const S = surfaces.mat;
  const batch = new StaticBatch();
  const lights = new Emitters();
  const trash: { dispose: () => void }[] = [];
  const own = <T extends { dispose: () => void }>(r: T) => {
    trash.push(r);
    return r;
  };
  const v3 = (x: number, y = x, z = x) => new THREE.Vector3(x, y, z);

  /* ---------- luz: o sol projeta sombra (calculada uma vez, ver SolarScene) ---------- */
  root.add(new THREE.HemisphereLight(0xc4dcf0, 0x7d6a58, 1.0));
  const sunLight = new THREE.DirectionalLight(0xffd6a3, 3.5);
  sunLight.position.set(15, 19, 6);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -21, right: 21, top: 17, bottom: -17, near: 1, far: 60 });
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.03;
  root.add(sunLight, sunLight.target);

  /* ---------- medidas ---------- */
  const W = 9;
  const D = 6.4;
  const HX = W / 2;
  const HZ = D / 2;
  const H1 = 2.8; // pé-direito do térreo
  const TOP = 3.03; // piso do andar de cima (topo da laje)
  const YB = 7.6; // altura do telhado na borda alta
  const YF = 6.3; // altura da borda baixa do telhado
  const ZF = 0.4; // até onde o telhado cobre: dali para a frente o andar de cima fica aberto
  // telhado de uma água que cai para a direita (+x); u é a distância ao longo da queda, a partir da borda alta
  const RX0 = -HX - 0.5;
  const RZ = -1.4; // centro do telhado em z
  const RD = ZF + HZ + 0.6; // largura do telhado
  const a = Math.atan((YB - YF) / (W + 1));
  const L = Math.hypot(W + 1, YB - YF);
  const nrm = new THREE.Vector3(Math.sin(a), Math.cos(a), 0);
  const pt = (u: number, lift = 0) =>
    new THREE.Vector3(RX0 + u * Math.cos(a), YB - u * Math.sin(a), RZ).addScaledVector(nrm, lift);

  const alu = own(new THREE.MeshStandardMaterial({ color: 0xb8c1c8, roughness: 0.38, metalness: 0.85 }));
  const glass = own(
    new THREE.MeshStandardMaterial({ color: 0xbfe0f0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }),
  );

  /* ---------- estrutura (corte nos dois andares) ---------- */
  batch.box(W + 0.4, 0.18, D + 0.4, S.concrete, 0, -0.11, 0); // base
  batch.box(W, 0.2, D, S.floor, 0, -0.1, 0); // piso do térreo
  batch.box(W, H1, 0.2, C.wall, 0, H1 / 2, -HZ + 0.1); // parede do fundo (térreo)
  batch.box(0.2, H1, D, C.wall, -HX + 0.1, H1 / 2, 0); // parede da esquerda (térreo)
  batch.box(0.24, 0.06, D + 0.04, C.trim, -HX + 0.1, H1 + 0.01, 0);
  batch.box(W + 0.1, 0.25, ZF + HZ + 0.1, C.trim, 0, H1 + 0.1, (ZF - HZ) / 2); // laje só sobre a metade dos fundos
  batch.box(W - 0.3, 0.04, ZF + HZ - 0.2, S.floor, 0, TOP + 0.01, (ZF - HZ) / 2); // piso do andar de cima
  ([[HX - 0.15, ZF - 0.15], [HX - 0.15, -HZ + 0.15]] as const).forEach(([x, z]) => batch.box(0.26, H1, 0.26, C.trim, x, H1 / 2, z)); // pilares
  batch.box(0.2, 3.1, 0.2, C.trim, HX - 0.15, TOP + 1.55, -HZ + 0.15); // apoio do telhado
  const backProfile = new THREE.Shape(); // parede dos fundos do andar de cima, acompanha a queda do telhado
  backProfile.moveTo(-HX, TOP);
  backProfile.lineTo(HX, TOP);
  backProfile.lineTo(HX, YF - 0.06);
  backProfile.lineTo(-HX, YB - 0.2);
  backProfile.closePath();
  batch.put(new THREE.ExtrudeGeometry(backProfile, { depth: 0.2, bevelEnabled: false }), C.wall, 0, 0, -HZ);
  batch.box(0.2, YB - 0.2 - TOP, ZF + HZ, C.wall, -HX + 0.1, (YB - 0.2 + TOP) / 2, (ZF - HZ) / 2); // parede da esquerda (cima)
  for (let i = 0; i < 17; i++) batch.box(0.1, 2.5, 0.05, C.walnut, -2.9 + i * 0.175, TOP + 1.3, -HZ + 0.23); // ripado atrás da cama

  /** janela que atravessa a parede: caixilho, vidro claro e montante; `side` = parede da esquerda */
  const windowAt = (side: boolean, along: number, y: number, w: number, h: number) => {
    const part = (len: number, hh: number, t: number, color: number, shift = 0) =>
      side
        ? batch.box(t, hh, len, color, -HX + 0.1, y, along + shift)
        : batch.box(len, hh, t, color, along + shift, y, -HZ + 0.1);
    part(w + 0.16, h + 0.16, 0.25, C.white);
    part(w, h, 0.28, C.sky);
    part(0.06, h, 0.31, C.white);
    batch.box(side ? 0.4 : w + 0.3, 0.05, side ? w + 0.3 : 0.4, C.stone, side ? -HX + 0.1 : along, y - h / 2 - 0.1, side ? along : -HZ + 0.1); // peitoril
  };
  windowAt(true, -1.5, 1.65, 1.5, 1.2);
  windowAt(true, -1.3, TOP + 1.75, 1.7, 1.4);
  windowAt(false, 2.4, TOP + 2.15, 1.8, 0.8);

  /* escada encostada na parede da esquerda, com degraus de madeira */
  const steps = 10;
  for (let i = 0; i < steps; i++) batch.box(0.95, 0.07, 0.32, C.walnut, -3.72, ((i + 1) * TOP) / (steps + 1), 3.0 - i * 0.26);
  const rise = (steps * TOP) / (steps + 1);
  [-4.16, -3.28].forEach((x) =>
    batch.box(0.05, 0.16, Math.hypot(rise, steps * 0.26), C.dark, x, rise / 2 + 0.05, 3.0 - (steps * 0.26) / 2 + 0.1, { rx: Math.atan(rise / (steps * 0.26)) }),
  );

  /* guarda-corpo de vidro na borda do andar de cima */
  const railX0 = -3.15;
  const railX1 = HX - 0.1;
  batch.box(railX1 - railX0, 0.85, 0.03, glass, (railX0 + railX1) / 2, TOP + 0.5, ZF - 0.06);
  batch.box(railX1 - railX0 + 0.06, 0.05, 0.07, alu, (railX0 + railX1) / 2, TOP + 0.97, ZF - 0.06);
  for (let i = 0; i <= 5; i++) batch.box(0.045, 0.95, 0.045, alu, railX0 + ((railX1 - railX0) * i) / 5, TOP + 0.48, ZF - 0.06);

  /* ---------- telhado metálico (uma água): chapa, nervuras, acabamento e calha ---------- */
  const rc = pt(L / 2, -0.08);
  batch.box(L, 0.16, RD, C.roof, rc.x, rc.y, rc.z, { rz: -a });
  const seams = 10;
  for (let i = 0; i < seams; i++) {
    const p = pt(L / 2, 0.02);
    batch.box(L, 0.05, 0.035, C.seam, p.x, p.y, RZ - RD / 2 + ((i + 0.5) * RD) / seams, { rz: -a });
  }
  [-1, 1].forEach((s) => {
    const p = pt(L / 2, -0.07);
    batch.box(L + 0.06, 0.24, 0.07, C.trim, p.x, p.y, RZ + (s * RD) / 2, { rz: -a }); // testeira
  });
  const high = pt(0, -0.07);
  batch.box(0.07, 0.24, RD + 0.07, C.trim, high.x, high.y, RZ, { rz: -a });
  const gutter = new THREE.CylinderGeometry(0.09, 0.09, RD + 0.1, 10, 1, false, 0, Math.PI);
  batch.put(gutter, C.steel, 5.06, YF - 0.02, RZ, { rx: Math.PI / 2, ry: Math.PI / 2 });
  batch.put(new THREE.CylinderGeometry(0.045, 0.045, YF - 0.1, 8), C.steel, 5.06, (YF - 0.1) / 2 - 0.1, -3.4); // descida da calha
  batch.box(0.6, 1.7, 0.45, C.wall, -3.6, 8.0, -3.08); // chaminé
  batch.box(0.76, 0.1, 0.6, C.dark, -3.6, 8.88, -3.08);
  batch.box(0.36, 0.2, 0.24, C.dark, -3.6, 9.0, -3.08);

  /* ---------- exterior ---------- */
  batch.box(W + 0.4, 0.12, 0.9, S.wood, 0, -0.05, HZ + 0.6); // deck
  batch.box(2.2, 0.1, 0.4, S.concrete, 2.2, -0.14, HZ + 1.25); // degrau
  const hedge = leafBlob(C.hedge, 5, 1);
  const flower = leafBlob(C.flower, 6, 1);
  for (let x = -4.4, i = 0; x <= 4.5; x += 0.62, i++) {
    if (x > 0.9 && x < 3.5) continue; // caminho até a escada
    batch.add(hedge, 0, x, 0.08, 4.62, { ry: i * 1.3 }, v3(0.42, 0.36, 0.36));
    if (i % 3 === 1) batch.add(flower, 0, x + 0.28, 0.3, 4.82, { ry: i }, v3(0.13));
  }
  batch.box(0.07, 1.1, 0.07, S.wood, 0.7, 0.3, 6.9); // caixa de correio
  batch.soft(0.3, 0.28, 0.44, PET, 0.7, 0.95, 6.9, 0.08);

  const plant = (x: number, y: number, z: number) => {
    batch.put(new THREE.CylinderGeometry(0.22, 0.16, 0.4, 12), C.cushion, x, y + 0.2, z);
    ([[0, 0.72, 0, 0.32], [0.14, 0.98, 0.06, 0.24], [-0.12, 1.08, -0.06, 0.22]] as const).forEach(([ox, oy, oz, r]) =>
      batch.add(hedge, 0, x + ox, y + oy, z + oz, { ry: oy * 9 }, v3(r, r * 1.2, r)),
    );
  };
  plant(3.95, 0, 2.5);
  plant(3.9, TOP, -0.35);

  /* ---------- interior do térreo (em corte) ---------- */
  batch.box(3.4, 0.02, 2.4, C.rug, -2.3, 0.02, -1.3); // tapete
  batch.soft(2.3, 0.34, 0.95, C.fabric, -2.3, 0.27, -0.5, 0.08); // sofá
  batch.soft(2.3, 0.75, 0.24, C.fabric, -2.3, 0.48, -0.1, 0.08);
  [-3.38, -1.22].forEach((x) => batch.soft(0.24, 0.52, 0.95, C.fabric, x, 0.38, -0.5, 0.08));
  [-2.8, -1.8].forEach((x) => batch.soft(0.96, 0.16, 0.7, 0x4b6a82, x, 0.5, -0.6, 0.06));
  batch.soft(0.45, 0.4, 0.14, C.cushion, -3.0, 0.75, -0.32, 0.06, { rx: -0.25 });
  batch.soft(0.4, 0.36, 0.14, SOL, -1.6, 0.73, -0.32, 0.06, { rx: -0.25 });
  batch.box(1.1, 0.06, 0.6, C.walnut, -2.3, 0.36, -1.6); // mesa de centro
  ([[-2.78, -1.82], [-1.82, -1.82], [-2.78, -1.38], [-1.82, -1.38]] as const).forEach(([x, z]) => batch.box(0.05, 0.34, 0.05, C.dark, x, 0.17, z));
  batch.box(0.32, 0.05, 0.22, C.white, -2.1, 0.41, -1.6); // livro
  batch.box(2.2, 0.42, 0.45, C.walnut, -2.4, 0.29, -2.76); // rack da TV
  [-2.95, -2.4, -1.85].forEach((x) => batch.box(0.5, 0.3, 0.02, 0x8d694c, x, 0.29, -2.53));
  batch.box(2.85, 0.84, 0.6, C.white, 1.92, 0.46, -2.8); // bancada
  for (let i = 0; i < 5; i++) batch.box(0.02, 0.74, 0.02, C.steel, 0.5 + (i + 0.02) * 0.57, 0.47, -2.49);
  batch.box(2.9, 0.07, 0.66, C.stone, 1.92, 0.92, -2.79);
  batch.box(2.85, 0.5, 0.03, C.cushion, 1.92, 1.22, -2.98); // rodabanca
  batch.box(0.62, 0.02, 0.4, C.steel, 1.2, 0.96, -2.78); // cuba
  batch.box(0.04, 0.3, 0.04, C.steel, 1.2, 1.1, -2.94); // torneira
  batch.box(0.04, 0.04, 0.2, C.steel, 1.2, 1.25, -2.86);
  batch.box(0.7, 0.02, 0.46, C.dark, 2.5, 0.96, -2.78); // cooktop
  for (let i = 0; i < 4; i++) batch.box(0.69, 0.7, 0.36, C.white, 0.85 + i * 0.713, 2.0, -2.86); // armários altos
  batch.soft(1.8, 0.07, 1.0, C.walnut, 2.2, 0.75, -0.7, 0.03); // mesa de jantar
  [1.5, 2.9].forEach((x) => batch.box(0.07, 0.72, 0.7, C.dark, x, 0.36, -0.7));
  ([[1.75, 0.02], [2.65, 0.02], [1.75, -1.42], [2.65, -1.42]] as const).forEach(([x, z]) => {
    const back = z > -0.7 ? 1 : -1;
    batch.soft(0.42, 0.06, 0.42, C.cushion, x, 0.46, z, 0.03);
    batch.soft(0.42, 0.46, 0.05, C.cushion, x, 0.74, z + back * 0.19, 0.02);
    [-0.17, 0.17].forEach((dx) => [-0.17, 0.17].forEach((dz) => batch.box(0.035, 0.44, 0.035, C.walnut, x + dx, 0.22, z + dz)));
  });
  batch.box(W - 0.4, 0.12, 0.04, C.trim, 0.1, 0.06, -HZ + 0.22); // rodapé
  batch.box(0.04, 0.12, D - 0.4, C.trim, -HX + 0.22, 0.06, 0);

  /* ---------- aparelhos que acendem ---------- */
  const bright = (color: number, gain: number) => new THREE.Color(color).multiplyScalar(gain);
  const amber = bright(SOL, 1.6);
  const warm = bright(0xffd9a0, 1.7);
  const screenOn = bright(0x4aa3d8, 1.1);
  const led = (x: number, y: number, z: number, r: number, start: number) =>
    lights.add(new THREE.IcosahedronGeometry(r, 1), 0x333333, amber, start, x, y, z);

  batch.box(1.8, 1.0, 0.07, C.dark, -2.4, 1.3, -2.92); // TV
  lights.add(new THREE.PlaneGeometry(1.68, 0.88), 0x14212b, screenOn, 6.8, -2.4, 1.3, -2.87);
  lights.add(new THREE.CircleGeometry(0.17, 24), 0x14212b, amber, 6.8, -2.4, 1.36, -2.86);
  batch.soft(1.2, 0.34, 0.26, C.white, -0.4, 2.35, -2.86, 0.07); // ar-condicionado
  lights.add(new THREE.PlaneGeometry(0.95, 0.045), 0xaab6bf, bright(0x7cc4e8, 1.4), 6.0, -0.4, 2.24, -2.72);
  batch.soft(0.8, 0.92, 0.7, C.white, -0.15, 0.47, -2.72, 0.05); // máquina de lavar
  batch.put(new THREE.TorusGeometry(0.25, 0.035, 8, 24), C.steel, -0.15, 0.45, -2.36);
  lights.add(new THREE.CircleGeometry(0.24, 24), 0x2a3640, bright(0x7cc4e8, 1.1), 7.4, -0.15, 0.45, -2.355);
  batch.soft(0.92, 2.0, 0.72, 0xd5dce1, 3.86, 1.01, -2.7, 0.06); // geladeira
  batch.box(0.9, 0.02, 0.02, C.dark, 3.86, 1.32, -2.335);
  [1.65, 0.95].forEach((y) => batch.box(0.04, 0.42, 0.05, C.steel, 3.52, y, -2.31));
  lights.add(new THREE.PlaneGeometry(0.2, 0.28), 0x2a3640, bright(0x7cc4e8, 1.3), 8.0, 3.95, 1.62, -2.33);
  led(4.18, 1.86, -2.33, 0.035, 8.0);

  /* lâmpadas, com um halo por ponto (todos num só desenho) */
  const halos: { start: number }[] = [];
  const haloPos: number[] = [];
  const lamp = (x: number, y: number, z: number, r: number, start: number) => {
    lights.add(new THREE.IcosahedronGeometry(r, 2), 0xdedbd2, warm, start, x, y, z);
    halos.push({ start });
    haloPos.push(x, y, z);
  };
  ([[-2.3, -1.5, 5.0], [2.2, -0.7, 5.4]] as const).forEach(([x, z, start]) => {
    batch.box(0.02, 0.55, 0.02, C.dark, x, 2.5, z);
    batch.put(new THREE.CylinderGeometry(0.07, 0.24, 0.2, 16, 1, true), C.dark, x, 2.19, z);
    lamp(x, 2.07, z, 0.12, start);
  });

  /* carregador veicular, num totem ao lado da casa */
  batch.box(0.16, 0.85, 0.12, C.dark, 5.3, 0.23, -1.7);
  batch.soft(0.3, 0.6, 0.22, PET, 5.3, 0.9, -1.7, 0.06);
  led(5.3, 1.08, -1.58, 0.045, 8.6);

  /* ---------- andar de cima: quarto e escritório ---------- */
  batch.box(2.6, 0.02, 1.7, C.rug, -1.5, TOP + 0.04, -1.0); // tapete do quarto
  batch.soft(2.0, 0.3, 2.3, C.walnut, -1.5, TOP + 0.22, -1.85, 0.04); // cama
  batch.soft(1.9, 0.28, 2.2, C.white, -1.5, TOP + 0.48, -1.85, 0.09);
  batch.soft(1.98, 0.14, 1.35, C.fabric, -1.5, TOP + 0.6, -1.45, 0.06);
  batch.soft(1.98, 0.1, 0.3, C.cushion, -1.5, TOP + 0.65, -2.1, 0.04); // dobra do lençol
  [-1.95, -1.05].forEach((x) => batch.soft(0.72, 0.2, 0.42, C.white, x, TOP + 0.7, -2.62, 0.09, { rx: 0.25 }));
  batch.soft(2.1, 1.0, 0.1, C.walnut, -1.5, TOP + 0.6, -2.94, 0.04); // cabeceira
  batch.soft(0.5, 0.45, 0.42, C.walnut, -2.9, TOP + 0.26, -2.72, 0.03); // criado-mudo
  batch.box(0.03, 0.3, 0.03, C.dark, -2.9, TOP + 0.62, -2.72);
  lamp(-2.9, TOP + 0.86, -2.72, 0.14, 9.2);
  batch.box(1.8, 0.05, 0.7, C.walnut, 2.2, TOP + 0.75, -2.65); // escrivaninha
  [1.35, 3.05].forEach((x) => batch.box(0.05, 0.74, 0.62, C.dark, x, TOP + 0.37, -2.65));
  batch.soft(0.5, 0.08, 0.48, C.fabric, 2.2, TOP + 0.47, -1.9, 0.03); // cadeira
  batch.soft(0.48, 0.55, 0.06, C.fabric, 2.2, TOP + 0.8, -1.66, 0.03);
  batch.put(new THREE.CylinderGeometry(0.03, 0.22, 0.42, 10), C.dark, 2.2, TOP + 0.23, -1.9);
  batch.box(0.95, 0.56, 0.04, C.dark, 2.2, TOP + 1.18, -2.86); // monitor
  batch.box(0.06, 0.2, 0.06, C.dark, 2.2, TOP + 0.86, -2.86);
  batch.box(0.55, 0.02, 0.18, C.white, 2.2, TOP + 0.79, -2.52); // teclado
  lights.add(new THREE.PlaneGeometry(0.88, 0.49), 0x14212b, screenOn, 9.8, 2.2, TOP + 1.18, -2.835);
  batch.box(1.0, 2.3, 0.6, C.white, 3.9, TOP + 1.17, -2.68); // guarda-roupa
  batch.box(0.02, 2.2, 0.02, C.steel, 3.9, TOP + 1.17, -2.37);
  [3.82, 3.98].forEach((x) => batch.box(0.025, 0.4, 0.04, C.dark, x, TOP + 1.2, -2.36));

  /* ---------- coluna de equipamentos: inversor, medidor e quadro ---------- */
  batch.box(0.6, 6.1, 0.8, C.wall, 4.75, 3.05, -0.4);
  batch.soft(0.22, 0.85, 0.5, C.white, 5.16, 2.0, -0.4, 0.06); // inversor
  batch.box(0.02, 0.1, 0.48, SOL, 5.27, 1.66, -0.4);
  for (let i = 0; i < 6; i++) batch.box(0.16, 0.05, 0.02, C.steel, 5.14, 2.45, -0.55 + i * 0.06); // aletas
  batch.soft(0.16, 0.42, 0.32, C.cushion, 5.13, 1.05, -0.58, 0.04); // medidor
  batch.put(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 18), PET, 5.22, 1.1, -0.58, { rz: Math.PI / 2 });
  batch.soft(0.16, 0.6, 0.42, C.steel, 5.13, 0.35, -0.56, 0.03); // quadro elétrico
  batch.box(0.02, 0.5, 0.33, 0x8a949c, 5.21, 0.35, -0.56);
  const display = document.createElement("canvas");
  display.width = 128;
  display.height = 96;
  const dg = display.getContext("2d")!;
  const displayTex = own(new THREE.CanvasTexture(display));
  displayTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(own(new THREE.PlaneGeometry(0.36, 0.27)), own(new THREE.MeshBasicMaterial({ map: displayTex })));
  screen.position.set(5.275, 2.12, -0.4);
  screen.rotation.y = Math.PI / 2;
  house.add(screen);
  led(5.28, 1.85, -0.4, 0.03, 1.6);
  let lastKw = -1;
  const drawScreen = (kw: number) => {
    const v = Math.round(kw * 10) / 10;
    if (v === lastKw) return;
    lastKw = v;
    dg.fillStyle = "#0A2A3D";
    dg.fillRect(0, 0, 128, 96);
    dg.fillStyle = "#FF7A1A";
    dg.font = "700 44px sans-serif";
    dg.textAlign = "center";
    dg.fillText(v.toFixed(1).replace(".", ","), 64, 56);
    dg.fillStyle = "#fff";
    dg.font = "500 18px sans-serif";
    dg.fillText("kW", 64, 84);
    displayTex.needsUpdate = true;
  };

  /* ---------- painéis solares: 12 módulos num só desenho ---------- */
  const panelMat = own(
    new THREE.MeshStandardMaterial({ map: own(panelTexture()), roughness: 0.16, metalness: 0.35, envMapIntensity: 0.9 }),
  );
  const panelStart: number[] = [];
  const panelRows = [-2.2, -1.1, 0.0];
  const panelCols = [1.3, 3.3, 5.3, 7.3];
  const panels = new THREE.InstancedMesh(own(new THREE.BoxGeometry(1.92, 0.06, 1.04)), panelMat, panelRows.length * panelCols.length);
  const m4 = new THREE.Matrix4();
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -a));
  const panelOff = new THREE.Color(0.5, 0.52, 0.55);
  const panelOn = new THREE.Color(1.0, 1.1, 1.2);
  const tint = new THREE.Color();
  panelRows.forEach((z) =>
    panelCols.forEach((u) => {
      const i = panelStart.length;
      panels.setMatrixAt(i, m4.compose(pt(u, 0.17).setZ(z), tilt, v3(1)));
      panels.setColorAt(i, panelOff);
      panelStart.push(0.2 + 0.081 * i);
    }),
  );
  panels.castShadow = panels.receiveShadow = true;
  house.add(own(panels));
  panelRows.forEach((z) =>
    [-0.3, 0.3].forEach((dz) => {
      const p = pt(4.3, 0.1);
      batch.box(8.1, 0.05, 0.05, alu, p.x, p.y, z + dz, { rz: -a }); // trilhos de fixação
    }),
  );

  /* ---------- cabos e energia correndo ---------- */
  const cables: Cable[] = [];
  let total = 0;
  const yAxis = v3(0, 1, 0);
  const joint = new THREE.IcosahedronGeometry(0.045, 1);
  const addCable = (pts: [number, number, number][], start: number, count: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const from = v3(...pts[i]);
      const dir = v3(...pts[i + 1]).sub(from);
      const len = dir.length();
      const seg = new THREE.CylinderGeometry(0.04, 0.04, len, 6, 1, true);
      seg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(yAxis, dir.clone().normalize()));
      const mid = from.clone().addScaledVector(dir, 0.5);
      batch.put(seg, C.cable, mid.x, mid.y, mid.z);
      if (i > 0) batch.add(joint, C.cable, from.x, from.y, from.z);
    }
    cables.push({ path: createPolyline(pts), start, count, first: total });
    total += count;
  };
  const pe = pt(L - 0.9, 0.2);
  addCable([[pe.x, pe.y, -0.4], [5.22, pe.y - 0.14, -0.4], [5.22, 2.42, -0.4]], 1.0, 8); // painéis → inversor
  addCable([[5.2, 1.58, -0.3], [5.2, 0.08, -0.3], [4.65, 0.08, -0.3], [4.65, 0.08, 3.0], [-4.24, 0.08, 3.0], [-4.24, 0.08, -2.95], [4.3, 0.08, -2.95]], 3.2, 24); // piso
  addCable([[-4.24, 0.08, -2.95], [-4.24, 2.65, -2.95]], 4.0, 6);
  addCable([[-4.24, 2.65, -2.95], [4.3, 2.65, -2.95]], 4.2, 12); // teto
  addCable([[-2.3, 2.65, -2.95], [-2.3, 2.72, -1.5], [-2.3, 2.25, -1.5]], 4.4, 4);
  addCable([[2.2, 2.65, -2.95], [2.2, 2.72, -0.7], [2.2, 2.25, -0.7]], 4.8, 4);
  addCable([[-0.4, 2.65, -2.95], [-0.4, 2.5, -2.95]], 5.4, 2);
  addCable([[4.3, 0.08, -2.95], [5.3, 0.08, -2.95], [5.3, 0.08, -1.7], [5.3, 0.6, -1.7]], 7.6, 8);
  addCable([[-4.24, 2.65, -2.95], [-4.24, TOP + 0.1, -2.93], [4.3, TOP + 0.1, -2.93]], 8.6, 18); // andar de cima
  addCable([[-2.9, TOP + 0.1, -2.95], [-2.9, TOP + 0.5, -2.95]], 9.0, 3);
  addCable([[2.2, TOP + 0.1, -2.95], [2.2, TOP + 0.8, -2.95]], 9.4, 3);
  joint.dispose();

  const particles = own(
    new THREE.InstancedMesh(own(new THREE.IcosahedronGeometry(0.08, 1)), own(new THREE.MeshBasicMaterial({ color: bright(SOL, 1.35) })), total),
  );
  particles.frustumCulled = false;
  house.add(particles);

  const labels: Label[] = [
    { text: "Painel solar", pos: pt(4.3, 0.4).setZ(-1.1), start: 0.4, k: 0 },
    { text: "Inversor", pos: v3(5.28, 2.0, -0.4), start: 1.6, k: 0, dy: -5 },
    { text: "Medidor", pos: v3(5.24, 1.1, -0.58), start: 1.6, k: 0 },
    { text: "Quadro elétrico", pos: v3(5.22, 0.35, -0.56), start: 3.0, k: 0, dy: 5 },
    { text: "Rede elétrica", pos: v3(7.0, 7.0, -2.2), start: 0, k: 0 },
  ];

  /* ---------- halos das lâmpadas ---------- */
  const haloGeom = own(new THREE.BufferGeometry());
  haloGeom.setAttribute("position", new THREE.Float32BufferAttribute(haloPos, 3));
  const haloCol = new THREE.Float32BufferAttribute(new Float32Array(haloPos.length), 3);
  haloGeom.setAttribute("color", haloCol);
  const haloMat = own(
    new THREE.PointsMaterial({
      map: own(softTexture("rgba(255,220,160,.55)", "rgba(255,200,120,0)")),
      size: 5.2,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  house.add(new THREE.Points(haloGeom, haloMat));

  /* ---------- clarão do sol e feixes de luz sobre os painéis ---------- */
  const SUN = v3(2.2, 21, -13);
  const sunTex = own(softTexture("rgba(255,246,220,1)", "rgba(255,190,110,0)"));
  const sun = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, opacity: 0.5 })));
  sun.scale.setScalar(9);
  sun.position.copy(SUN);
  root.add(sun);
  const shaftTex = own(
    canvasTexture(4, 128, (g) => {
      const grad = g.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.5, "rgba(255,255,255,.4)");
      grad.addColorStop(0.8, "rgba(255,255,255,.9)");
      grad.addColorStop(1, "rgba(255,255,255,0)"); // dissolve ao tocar o telhado
      g.fillStyle = grad;
      g.fillRect(0, 0, 4, 128);
    }),
  );
  const shaftMat = own(new THREE.MeshBasicMaterial({ map: shaftTex, color: 0xfff0c8, transparent: true, depthWrite: false }));
  const shaftBatch = new StaticBatch();
  (
    [
      [0.35, 1.5, 0, 0],
      [0.12, 0.45, -3, 0.2],
      [0.12, 0.45, 1.6, 0.4],
    ] as const
  ).forEach(([r0, r1, ox, oz]) => {
    const foot = v3(ox, 6.9 - ox * 0.13, -1.4 + oz);
    const dir = SUN.clone().sub(foot);
    const g = new THREE.CylinderGeometry(r0, r1, dir.length(), 24, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(yAxis, dir.clone().normalize()));
    foot.addScaledVector(dir, 0.5);
    shaftBatch.put(g, shaftMat, foot.x, foot.y, foot.z);
  });
  const shafts = own(shaftBatch.build(root));
  shafts.meshes.forEach((m) => (m.renderOrder = 5));

  own(batch.build(house));
  lights.build(house);

  /* ---------- quadro a quadro ---------- */
  const target = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const pq = new THREE.Quaternion();
  const ps = new THREE.Vector3();
  const panelK = panelStart.map(() => 0);
  const haloK = halos.map(() => 0);

  /** Câmera alta, na diagonal, parada: a casa fica à direita do texto (desktop) ou abaixo dele (celular). */
  function frameCamera(camera: THREE.PerspectiveCamera) {
    const aspect = camera.aspect;
    const portrait = aspect < 1;
    const az = 1.0;
    const dist = portrait ? 18.5 / aspect : Math.max(24, 19 / aspect);
    const shift = aspect > 1.15 ? Math.min(9.5, 0.152 * dist * aspect) : 0;
    target.set(-Math.cos(az) * shift, portrait ? 11.2 : 4.2, Math.sin(az) * shift);
    camera.position.set(target.x + Math.sin(az) * dist, target.y + dist * 0.6, target.z + Math.cos(az) * dist);
    camera.lookAt(target);
  }

  function update({ t, clock, camera, freeCam, reduce }: HouseFrame) {
    const fade = t > CYCLE - 1 ? clamp(CYCLE - t, 0, 1) : 1;
    const on = (s: number) => smooth((t - s) / 0.5) * fade;
    if (!freeCam) frameCamera(camera);

    shaftMat.opacity = 0.24 * (0.88 + 0.12 * Math.sin((reduce ? 0 : clock) * 0.9));

    let sum = 0;
    panelStart.forEach((start, i) => {
      const k = on(start);
      sum += k;
      if (k === panelK[i]) return;
      panelK[i] = k;
      panels.setColorAt(i, tint.copy(panelOff).lerp(panelOn, k));
      panels.instanceColor!.needsUpdate = true;
    });
    drawScreen((4.8 * sum * fade) / panelStart.length);

    lights.update(on);
    halos.forEach((h, i) => {
      const k = on(h.start);
      if (k === haloK[i]) return;
      haloK[i] = k;
      haloCol.setXYZ(i, k, k, k);
      haloCol.needsUpdate = true;
    });
    labels.forEach((l) => (l.k = on(l.start)));

    cables.forEach((c) => {
      const k = on(c.start);
      ps.setScalar(k > 0.01 ? 0.7 + 0.5 * k : 0);
      for (let i = 0; i < c.count; i++) {
        c.path.at((t * 0.3 + i / c.count) % 1, pv);
        particles.setMatrixAt(c.first + i, m4.compose(pv, pq, ps));
      }
    });
    particles.instanceMatrix.needsUpdate = true;
  }

  drawScreen(0);

  function dispose() {
    trash.forEach((r) => r.dispose());
    lights.dispose();
    sunLight.dispose();
  }

  return { root, update, target, labels, dispose };
}
