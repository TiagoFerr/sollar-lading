import * as THREE from "three";
import { StaticBatch } from "./merge";
import { applyTile, type Surfaces } from "./surfaces";

/** Duração (s) de um ciclo completo da animação. */
export const CYCLE = 13;

/** Ponto da fachada onde o ramal da rede elétrica chega à casa (usado pela vizinhança). */
export const GRID_ATTACH = new THREE.Vector3(5.25, 1.1, -0.55);

const PET = 0x0f3d56;
const SOL = 0xff7a1a;

export type Hud = {
  kw: number;
  atendida: number;
  badge: boolean;
  step: 0 | 1 | 2 | 3;
};

export type HouseFrame = {
  /** tempo da linha do tempo, em segundos (0..CYCLE) */
  t: number;
  clock: number;
  camera: THREE.PerspectiveCamera;
  reduce: boolean;
  /** true depois que o usuário mexeu na câmera: a casa não a reposiciona mais */
  freeCam?: boolean;
};

export type House = {
  root: THREE.Group;
  update: (f: HouseFrame) => Hud;
  /** ponto para onde a câmera olha (centro da órbita) */
  target: THREE.Vector3;
  /** etiquetas em HTML: posição 3D e o quanto já apareceram (0..1) */
  labels: Label[];
  dispose: () => void;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (x: number) => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};

function panelTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0b2a42";
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = "rgba(150,190,225,.5)";
  g.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    g.beginPath();
    g.moveTo((i * 256) / 6, 0);
    g.lineTo((i * 256) / 6, 128);
    g.stroke();
  }
  for (let j = 1; j < 3; j++) {
    g.beginPath();
    g.moveTo(0, j * 43);
    g.lineTo(256, j * 43);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}

function softTexture(inner: string, outer: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, inner);
  r.addColorStop(1, outer);
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export type Label = { text: string; pos: THREE.Vector3; start: number; k: number; dy?: number };
type Glow = { start: number; apply: (k: number) => void };
type Cable = { path: THREE.CurvePath<THREE.Vector3>; start: number; count: number; first: number };

export function buildHouse(surfaces: Surfaces, lowPower = false): House {
  const root = new THREE.Group();
  const house = new THREE.Group();
  root.add(house);

  const geoms: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const S = surfaces.mat;
  const batch = new StaticBatch();

  const lambert = (color: number) => {
    const m = new THREE.MeshLambertMaterial({ color });
    mats.push(m);
    return m;
  };
  /** material com brilho próprio que acende com a energia */
  const lit = (color: number, em: number, rough = 0.5) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, emissive: em, emissiveIntensity: 0 });
    mats.push(m);
    return m;
  };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = house) => {
    geoms.push(g);
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };

  /* luzes e sombras */
  root.add(new THREE.HemisphereLight(0xcfe0ee, 0x6b5a48, 0.85));
  const sunLight = new THREE.DirectionalLight(0xffe0b8, 4.6);
  sunLight.castShadow = !lowPower;
  sunLight.shadow.mapSize.set(1024, 1024);
  Object.assign(sunLight.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 70 });
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.04;
  root.add(sunLight, sunLight.target);

  /* ---------- medidas ---------- */
  const W = 9;
  const D = 6.4;
  const HX = W / 2;
  const HZ = D / 2;
  const H1 = 2.8; // pé-direito do térreo
  const TOP = 3.03; // piso do andar de cima (topo da laje)
  const YB = 7.6; // altura do telhado junto à parede dos fundos
  const YF = 6.3; // altura da borda baixa do telhado
  const ZF = 0.4; // até onde o telhado cobre: dali para a frente o andar de cima fica aberto
  // telhado de uma água que cai para a direita (+x); u é a distância ao longo da queda, a partir da borda alta
  const RX0 = -HX - 0.5;
  const RZ = -1.4; // centro do telhado em z
  const a = Math.atan((YB - YF) / (W + 1));
  const L = Math.hypot(W + 1, YB - YF);
  const pt = (u: number) => new THREE.Vector3(RX0 + u * Math.cos(a), YB - u * Math.sin(a), RZ);
  const nrm = new THREE.Vector3(Math.sin(a), Math.cos(a), 0);

  const trim = lambert(0xf2efe9);
  const dark = lambert(0x1f2a33);
  const slateMat = S.slate;
  const alu = new THREE.MeshStandardMaterial({ color: 0xaab3ba, roughness: 0.4, metalness: 0.9 });
  mats.push(alu);

  /* ---------- estrutura (corte nos dois andares) ---------- */
  batch.box(W + 0.4, 0.18, D + 0.4, S.concrete, 0, -0.11, 0); // base
  batch.box(W, 0.2, D, S.floor, 0, -0.1, 0); // piso do térreo
  batch.box(W, H1, 0.2, S.wall, 0, H1 / 2, -HZ + 0.1); // parede do fundo (térreo)
  batch.box(0.2, H1, D, S.wall, -HX + 0.1, H1 / 2, 0); // parede da esquerda (térreo)
  batch.box(W + 0.1, 0.25, ZF + HZ + 0.1, trim, 0, H1 + 0.1, (ZF - HZ) / 2); // laje só sobre a metade dos fundos
  batch.box(W - 0.3, 0.04, ZF + HZ - 0.2, S.floor, 0, TOP + 0.01, (ZF - HZ) / 2); // piso do andar de cima
  ([[HX - 0.15, ZF - 0.15], [HX - 0.15, -HZ + 0.15], [-HX + 0.15, ZF - 0.15]] as const).forEach(([x, z]) =>
    batch.box(0.3, H1, 0.3, trim, x, H1 / 2, z),
  ); // pilares do térreo
  const backProfile = new THREE.Shape(); // parede dos fundos do andar de cima, acompanha a queda do telhado
  backProfile.moveTo(-HX, TOP);
  backProfile.lineTo(HX, TOP);
  backProfile.lineTo(HX, YF - 0.1);
  backProfile.lineTo(-HX, YB - 0.1);
  backProfile.closePath();
  const backWall = new THREE.ExtrudeGeometry(backProfile, { depth: 0.2, bevelEnabled: false });
  batch.add(backWall, S.wall, 0, 0, -HZ);
  backWall.dispose();
  const sideProfile = new THREE.Shape(); // parede da esquerda do andar de cima
  sideProfile.moveTo(HZ, TOP);
  sideProfile.lineTo(-HZ, TOP);
  sideProfile.lineTo(-HZ, YB - 0.1);
  sideProfile.lineTo(-ZF, YB - 0.1);
  sideProfile.lineTo(-ZF, TOP + 1.1);
  sideProfile.lineTo(HZ, TOP + 1.1);
  sideProfile.closePath();
  const sideWall = new THREE.ExtrudeGeometry(sideProfile, { depth: 0.2, bevelEnabled: false });
  batch.add(sideWall, S.wall, -HX, 0, 0, { ry: Math.PI / 2 });
  sideWall.dispose();
  batch.box(2.8, 2.3, 0.06, S.wood, -1.5, TOP + 1.5, -HZ + 0.23); // ripado de madeira atrás da cama

  /* ---------- telhado de ardósia (uma água, só sobre os painéis) ---------- */
  const roofG = new THREE.BoxGeometry(L, 0.16, ZF + HZ + 0.6);
  applyTile(roofG, L, 0.16, ZF + HZ + 0.6, slateMat.userData.tile as number);
  const rc = pt(L / 2).addScaledVector(nrm, -0.08);
  batch.add(roofG, slateMat, rc.x, rc.y, rc.z, { rz: -a });
  roofG.dispose();
  batch.box(0.6, 1.6, 0.6, S.wall, -3.6, 8.0, -3.0); // chaminé
  batch.box(0.8, 0.14, 0.8, dark, -3.6, 8.85, -3.0);

  /* ---------- exterior ---------- */
  batch.box(W + 0.4, 0.12, 0.8, S.wood, 0, -0.04, HZ + 0.6); // deck
  [0.15, 0.3].forEach((h, i) => batch.box(2.4, h, 0.4, S.concrete, 2.2, h / 2 - 0.15, HZ + 1.2 + i * 0.4)); // degraus
  const hedge = lambert(0x2f5a3a);
  const flower = lambert(0xd8678f);
  const hg = new THREE.IcosahedronGeometry(0.38, 1);
  for (let x = -4.2; x <= 4.2; x += 0.8) {
    if (x > 1.2 && x < 3.4) continue; // caminho até a escada
    batch.add(hg, hedge, x, 0.22, 4.4, {}, new THREE.Vector3(1, 0.8, 1));
  }
  [-3.4, -0.9, 3.9].forEach((x, i) => batch.add(hg, flower, x + 0.35, 0.18 + (i % 2) * 0.03, 4.35, {}, new THREE.Vector3(0.45, 0.45, 0.45)));
  hg.dispose();
  batch.box(0.07, 1.1, 0.07, S.wood, -1.6, 0.5, 5.6); // caixa de correio
  batch.box(0.4, 0.28, 0.26, lambert(PET), -1.6, 1.15, 5.6);

  /* ---------- interior do térreo (em corte) ---------- */
  const rug = lambert(0x6f93ad);
  const fabric = lambert(0x34495a);
  const cushion = lambert(0xc9d5de);
  const woodDark = lambert(0x5a3a24);
  const white = lambert(0xf1f4f7);
  const stone = lambert(0xf7f5f0);
  batch.box(3.4, 0.02, 2.6, rug, -2.4, 0.02, -1.3); // tapete
  batch.box(2.2, 0.45, 0.9, fabric, -2.4, 0.25, -0.5); // sofá
  batch.box(2.2, 0.55, 0.22, fabric, -2.4, 0.55, -0.1);
  batch.box(0.22, 0.4, 0.9, fabric, -3.4, 0.45, -0.5);
  batch.box(0.22, 0.4, 0.9, fabric, -1.4, 0.45, -0.5);
  batch.box(0.5, 0.25, 0.1, cushion, -3.0, 0.62, -0.62);
  batch.box(0.5, 0.25, 0.1, cushion, -1.8, 0.62, -0.62);
  batch.box(1.0, 0.32, 0.6, woodDark, -2.4, 0.17, -1.55); // mesa de centro
  batch.box(2.1, 0.55, 0.5, woodDark, -2.4, 0.28, -2.8); // rack da TV
  batch.box(3.0, 0.9, 0.6, stone, 1.95, 0.45, -2.8); // bancada
  batch.box(3.1, 0.06, 0.66, woodDark, 1.95, 0.93, -2.8);
  batch.box(3.0, 0.7, 0.36, white, 1.95, 2.0, -2.93); // armário alto
  batch.box(1.7, 0.07, 1.0, woodDark, 2.2, 0.75, -0.6); // mesa de jantar
  ([[1.5, -0.2], [2.9, -0.2], [1.5, -1.0], [2.9, -1.0]] as const).forEach(([x, z]) => {
    batch.box(0.4, 0.05, 0.4, cushion, x, 0.47, z);
    batch.box(0.4, 0.5, 0.05, cushion, x, 0.72, z + (z > -0.6 ? 0.18 : -0.18));
  });
  ([[1.55, -0.55], [2.85, -0.55]] as const).forEach(([x, z]) => batch.box(0.06, 0.7, 0.06, woodDark, x, 0.37, z));
  const pot = new THREE.CylinderGeometry(0.22, 0.17, 0.4, 10);
  const leaves = new THREE.IcosahedronGeometry(0.42, 1);
  batch.add(pot, lambert(0xc9d5de), -4.0, 0.2, 1.7);
  batch.add(leaves, hedge, -4.0, 0.75, 1.7, {}, new THREE.Vector3(1, 1.3, 1));
  pot.dispose();
  leaves.dispose();
  batch.box(W - 0.4, 0.12, 0.04, trim, 0.1, 0.06, -HZ + 0.22); // rodapé
  batch.box(0.04, 0.12, D - 0.4, trim, -HX + 0.22, 0.06, 0);

  /* ---------- aparelhos que acendem ---------- */
  const glows: Glow[] = [];
  batch.box(1.8, 1.0, 0.08, dark, -2.4, 1.25, -2.85); // TV
  const tvMat = lit(0x14212b, 0x3a86b4);
  mesh(new THREE.PlaneGeometry(1.64, 0.86), tvMat, -2.4, 1.25, -2.8);
  const tvSun = new THREE.MeshBasicMaterial({ color: SOL, transparent: true, opacity: 0 });
  mats.push(tvSun);
  mesh(new THREE.CircleGeometry(0.16, 20), tvSun, -2.4, 1.3, -2.79);
  glows.push({ start: 6.8, apply: (k) => { tvMat.emissiveIntensity = k * 1.2; tvSun.opacity = k; } });
  batch.box(1.3, 0.38, 0.26, white, -0.4, 2.35, -3.0); // ar-condicionado
  const acMat = lit(0xdde6ed, 0x7cc4e8);
  mesh(new THREE.PlaneGeometry(1.1, 0.05), acMat, -0.4, 2.2, -2.86);
  glows.push({ start: 6.0, apply: (k) => (acMat.emissiveIntensity = k * 1.6) });
  batch.box(0.95, 0.95, 0.8, white, -0.1, 0.475, -2.7); // máquina de lavar
  const doorMat = lit(0xdde6ed, 0x7cc4e8);
  const door = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 22), doorMat, -0.1, 0.45, -2.28);
  door.rotation.x = Math.PI / 2;
  glows.push({ start: 7.4, apply: (k) => (doorMat.emissiveIntensity = k * 1.3) });
  batch.box(0.95, 2.0, 0.8, white, 3.85, 1.0, -2.7); // geladeira
  batch.box(0.95, 0.03, 0.02, dark, 3.85, 1.35, -2.29);
  batch.box(0.05, 0.4, 0.04, dark, 3.5, 1.7, -2.28);
  batch.box(0.05, 0.4, 0.04, dark, 3.5, 0.9, -2.28);
  const fridgeMat = lit(0xdcebf5, 0x7cc4e8);
  mesh(new THREE.PlaneGeometry(0.8, 1.8), fridgeMat, 3.85, 1.0, -2.285);
  const fridgeLed = lit(0x333333, SOL);
  mesh(new THREE.SphereGeometry(0.04, 8, 8), fridgeLed, 4.15, 1.85, -2.27);
  glows.push({ start: 8.0, apply: (k) => { fridgeMat.emissiveIntensity = k * 0.6; fridgeLed.emissiveIntensity = k * 2; } });
  const haloTex = softTexture("rgba(255,236,190,.9)", "rgba(255,200,120,0)");
  texs.push(haloTex);
  ([[-2.4, -1.6, 5.0], [2.2, -0.6, 5.4]] as const).forEach(([x, z, start]) => {
    batch.box(0.02, 0.6, 0.02, dark, x, 2.45, z);
    const bm = lit(0xffffff, 0xffb070);
    mesh(new THREE.SphereGeometry(0.14, 12, 12), bm, x, 2.05, z);
    const hm = new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, opacity: 0 });
    mats.push(hm);
    const sp = new THREE.Sprite(hm);
    sp.position.set(x, 2.05, z);
    sp.scale.setScalar(1.8);
    house.add(sp);
    glows.push({ start, apply: (k) => { bm.emissiveIntensity = k * 1.8; hm.opacity = k * 0.8; } });
  });
  batch.box(0.3, 0.6, 0.22, lambert(PET), 5.0, 0.9, -1.5); // carregador (fora da casa)
  const chLed = lit(0x333333, SOL);
  mesh(new THREE.SphereGeometry(0.05, 8, 8), chLed, 5.0, 1.1, -1.38);
  glows.push({ start: 8.6, apply: (k) => (chLed.emissiveIntensity = k * 2.2) });

  /* ---------- andar de cima: quarto e escritório ---------- */
  const bedBase = lambert(0xf1f4f7);
  batch.box(2.0, 0.4, 2.3, woodDark, -1.5, TOP + 0.2, -1.9); // cama
  batch.box(1.9, 0.25, 2.2, bedBase, -1.5, TOP + 0.52, -1.9);
  batch.box(1.9, 0.1, 1.2, fabric, -1.5, TOP + 0.68, -1.45);
  batch.box(0.7, 0.15, 0.4, cushion, -1.9, TOP + 0.72, -2.8);
  batch.box(0.7, 0.15, 0.4, cushion, -1.1, TOP + 0.72, -2.8);
  batch.box(2.1, 0.9, 0.1, woodDark, -1.5, TOP + 0.7, -3.0); // cabeceira
  batch.box(0.5, 0.5, 0.45, woodDark, -3.0, TOP + 0.25, -2.8); // criado-mudo
  batch.box(0.03, 0.35, 0.03, dark, -3.0, TOP + 0.67, -2.8);
  const lampBulb = lit(0xffffff, 0xffb070);
  mesh(new THREE.SphereGeometry(0.15, 12, 12), lampBulb, -3.0, TOP + 0.95, -2.8);
  const lampHalo = new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, opacity: 0 });
  mats.push(lampHalo);
  const lampSp = new THREE.Sprite(lampHalo);
  lampSp.position.set(-3.0, TOP + 0.95, -2.8);
  lampSp.scale.setScalar(2);
  house.add(lampSp);
  glows.push({ start: 9.2, apply: (k) => { lampBulb.emissiveIntensity = k * 1.8; lampHalo.opacity = k * 0.8; } });
  batch.box(1.8, 0.06, 0.7, woodDark, 2.4, TOP + 0.75, -2.75); // escrivaninha
  batch.box(0.06, 0.72, 0.6, woodDark, 1.55, TOP + 0.36, -2.75);
  batch.box(0.06, 0.72, 0.6, woodDark, 3.25, TOP + 0.36, -2.75);
  batch.box(0.5, 0.06, 0.5, cushion, 2.4, TOP + 0.45, -2.0); // cadeira
  batch.box(0.5, 0.5, 0.05, cushion, 2.4, TOP + 0.72, -1.78);
  batch.box(0.9, 0.55, 0.05, dark, 2.4, TOP + 1.15, -3.0); // monitor
  const monMat = lit(0x14212b, 0x3a86b4);
  mesh(new THREE.PlaneGeometry(0.82, 0.47), monMat, 2.4, TOP + 1.15, -2.97);
  glows.push({ start: 9.8, apply: (k) => (monMat.emissiveIntensity = k * 1.3) });
  batch.box(1.0, 2.3, 0.6, bedBase, 4.0, TOP + 1.15, -2.7); // guarda-roupa
  batch.box(0.04, 0.5, 0.04, dark, 3.8, TOP + 1.2, -2.38);
  batch.box(3.0, 0.02, 2.0, rug, 0.2, TOP + 0.01, -0.4); // tapete do quarto
  const pot2 = new THREE.CylinderGeometry(0.22, 0.17, 0.4, 10);
  const leaves2 = new THREE.IcosahedronGeometry(0.42, 1);
  batch.add(pot2, lambert(0xc9d5de), -4.0, TOP + 0.2, 1.7);
  batch.add(leaves2, hedge, -4.0, TOP + 0.75, 1.7, {}, new THREE.Vector3(1, 1.3, 1));
  pot2.dispose();
  leaves2.dispose();

  /* ---------- coluna de equipamentos: inversor, medidor e quadro ---------- */
  batch.box(0.2, 6.1, 0.7, bedBase, 4.95, 3.05, -0.4);
  batch.box(0.16, 0.9, 0.5, lambert(PET), 5.13, 2.0, -0.4); // inversor
  batch.box(0.16, 0.4, 0.3, lambert(0xc9d5de), 5.13, 1.0, -0.55); // medidor
  batch.box(0.16, 0.6, 0.4, lambert(0x8a949c), 5.13, 0.3, -0.55); // quadro elétrico
  const sc = document.createElement("canvas");
  sc.width = 128;
  sc.height = 96;
  const sg = sc.getContext("2d")!;
  const scTex = new THREE.CanvasTexture(sc);
  scTex.colorSpace = THREE.SRGBColorSpace;
  texs.push(scTex);
  const scMat = new THREE.MeshBasicMaterial({ map: scTex });
  mats.push(scMat);
  const screen = mesh(new THREE.PlaneGeometry(0.36, 0.27), scMat, 5.22, 2.1, -0.4);
  screen.rotation.y = Math.PI / 2;
  const invLed = lit(0x333333, SOL);
  mesh(new THREE.SphereGeometry(0.03, 8, 8), invLed, 5.22, 1.7, -0.4);
  let lastKw = -1;
  const drawScreen = (kw: number) => {
    const v = Math.round(kw * 10) / 10;
    if (v === lastKw) return;
    lastKw = v;
    sg.fillStyle = "#0A2A3D";
    sg.fillRect(0, 0, 128, 96);
    sg.fillStyle = "#FF7A1A";
    sg.font = "700 44px sans-serif";
    sg.textAlign = "center";
    sg.fillText(v.toFixed(1).replace(".", ","), 64, 56);
    sg.fillStyle = "#fff";
    sg.font = "500 18px sans-serif";
    sg.fillText("kW", 64, 84);
    scTex.needsUpdate = true;
  };

  /* ---------- painéis solares ---------- */
  const pTex = panelTexture();
  texs.push(pTex);
  const panelGeom = new THREE.BoxGeometry(1.86, 0.05, 0.98);
  geoms.push(panelGeom);
  const panels: { mat: THREE.MeshStandardMaterial; start: number }[] = [];
  [-2.2, -1.1, 0.0].forEach((z, r) => {
    [1.3, 3.3, 5.3, 7.3].forEach((u, i) => {
      const mat = new THREE.MeshStandardMaterial({
        map: pTex,
        roughness: 0.22,
        metalness: 0.55,
        envMapIntensity: 1.5,
        emissive: 0x7cc4e8,
        emissiveIntensity: 0,
      });
      mats.push(mat);
      const m = new THREE.Mesh(panelGeom, mat);
      m.position.copy(pt(u)).addScaledVector(nrm, 0.14);
      m.position.z = z;
      m.rotation.z = -a;
      house.add(m);
      panels.push({ mat, start: 0.2 + 0.18 * (r * 4 + i) * 0.45 });
      const fg = new THREE.BoxGeometry(1.94, 0.05, 1.06); // moldura de alumínio
      const fp = pt(u).addScaledVector(nrm, 0.12);
      batch.add(fg, alu, fp.x, fp.y, z, { rz: -a });
      fg.dispose();
    });
  });
  [2.3, 6.3].forEach((u) => {
    const rp = pt(u).addScaledVector(nrm, 0.06); // trilhos de fixação
    batch.box(0.06, 0.05, 3.6, alu, rp.x, rp.y, RZ, { rz: -a });
  });

  /* ---------- cabos e energia correndo ---------- */
  const cableMat = lambert(0x16202a);
  const cables: Cable[] = [];
  let total = 0;
  const addCable = (pts: number[][], start: number, n: number) => {
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < pts.length - 1; i++) {
      path.add(
        new THREE.LineCurve3(
          new THREE.Vector3(...(pts[i] as [number, number, number])),
          new THREE.Vector3(...(pts[i + 1] as [number, number, number])),
        ),
      );
    }
    const tg = new THREE.TubeGeometry(path, Math.max(8, pts.length * 12), 0.045, 6, false);
    batch.add(tg, cableMat);
    tg.dispose();
    if (n > 0) {
      cables.push({ path, start, count: n, first: total });
      total += n;
    }
  };
  const pe = pt(L - 0.6).addScaledVector(nrm, 0.25);
  addCable([[pe.x, pe.y, -0.4], [5.12, pe.y - 0.1, -0.4], [5.12, 2.45, -0.4]], 1.0, 8); // painéis → inversor
  addCable([[5.12, 1.55, -0.15], [5.12, 0.08, -0.15], [4.65, 0.08, -0.15], [4.65, 0.08, 3.0], [-4.3, 0.08, 3.0], [-4.3, 0.08, -3.0], [4.3, 0.08, -3.0]], 3.2, 24); // piso
  addCable([[-4.3, 0.08, -3.0], [-4.3, 2.65, -3.0]], 4.0, 6);
  addCable([[-4.3, 2.65, -3.0], [4.3, 2.65, -3.0]], 4.2, 12); // teto
  addCable([[-2.4, 2.65, -3.0], [-2.4, 2.72, -1.6], [-2.4, 2.15, -1.6]], 4.4, 4);
  addCable([[2.2, 2.65, -3.0], [2.2, 2.72, -0.6], [2.2, 2.15, -0.6]], 4.8, 4);
  addCable([[-0.4, 2.65, -3.0], [-0.4, 2.55, -3.0]], 5.4, 2);
  addCable([[4.3, 0.08, -3.0], [5.0, 0.08, -3.0], [5.0, 0.08, -1.6], [5.0, 0.6, -1.5]], 7.6, 8);
  addCable([[-4.3, 2.65, -3.0], [-4.3, TOP + 0.1, -2.95], [4.3, TOP + 0.1, -2.95]], 8.6, 18); // andar de cima
  addCable([[-3.0, TOP + 0.1, -2.95], [-3.0, TOP + 0.55, -2.95]], 9.0, 3);
  addCable([[2.4, TOP + 0.1, -2.95], [2.4, TOP + 0.8, -2.95]], 9.4, 3);

  const labels: Label[] = [
    { text: "Painel solar", pos: pt(4.3).addScaledVector(nrm, 0.4).setZ(-1.1), start: 0.4, k: 0 },
    { text: "Inversor", pos: new THREE.Vector3(5.22, 2.0, -0.4), start: 1.6, k: 0, dy: -30 },
    { text: "Medidor", pos: new THREE.Vector3(5.22, 1.0, -0.55), start: 1.6, k: 0, dy: 0 },
    { text: "Quadro elétrico", pos: new THREE.Vector3(5.22, 0.3, -0.55), start: 3.0, k: 0, dy: 30 },
    { text: "Rede elétrica", pos: new THREE.Vector3(7.0, 7.0, -2.2), start: 0, k: 0 },
  ];

  const partGeom = new THREE.SphereGeometry(0.09, 8, 8);
  geoms.push(partGeom);
  const partMat = new THREE.MeshBasicMaterial({ color: SOL });
  mats.push(partMat);
  const particles = new THREE.InstancedMesh(partGeom, partMat, Math.max(1, total));
  particles.frustumCulled = false;
  house.add(particles);
  const m4 = new THREE.Matrix4();
  const pv = new THREE.Vector3();
  const pq = new THREE.Quaternion();
  const ps = new THREE.Vector3();

  /* ---------- sol: brilho discreto na origem e feixes de luz ---------- */
  const sunG = new THREE.Group();
  root.add(sunG);
  const sunTex = softTexture("rgba(255,246,220,1)", "rgba(255,190,110,0)");
  texs.push(sunTex);
  [{ s: 7, o: 0.5 }, { s: 18, o: 0.2 }].forEach(({ s, o }) => {
    const hm = new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, opacity: o, fog: false });
    mats.push(hm);
    const sp = new THREE.Sprite(hm);
    sp.scale.setScalar(s);
    sunG.add(sp);
  });
  const sc2 = document.createElement("canvas");
  sc2.width = 4;
  sc2.height = 128;
  const s2 = sc2.getContext("2d")!;
  const sgr = s2.createLinearGradient(0, 0, 0, 128);
  sgr.addColorStop(0, "rgba(255,255,255,0)");
  sgr.addColorStop(0.55, "rgba(255,255,255,0.35)");
  sgr.addColorStop(1, "rgba(255,255,255,1)");
  s2.fillStyle = sgr;
  s2.fillRect(0, 0, 4, 128);
  const shaftTex = new THREE.CanvasTexture(sc2);
  texs.push(shaftTex);
  const TARGET = new THREE.Vector3(0, 6.8, -1.4);
  const shafts = (
    [
      { r0: 0.25, r1: 0.9, o: 0.2, off: [0, 0] },
      { r0: 0.5, r1: 2.5, o: 0.11, off: [0, 0] },
      { r0: 0.12, r1: 0.4, o: 0.26, off: [-3, 0.2] },
      { r0: 0.12, r1: 0.4, o: 0.26, off: [0.4, 0.4] },
    ] as const
  ).map(({ r0, r1, o, off }) => {
    const gm = new THREE.CylinderGeometry(r0, r1, 1, 24, 1, true);
    geoms.push(gm);
    const mm = new THREE.MeshBasicMaterial({ map: shaftTex, color: 0xfff0c8, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, fog: false });
    mats.push(mm);
    const m = new THREE.Mesh(gm, mm);
    m.renderOrder = 5;
    root.add(m);
    return { m, off, mm, o };
  });

  /* ---------- fusão das peças estáticas ---------- */
  const built = batch.build(house, { cast: true, receive: true });
  built.forEach((b) => geoms.push(b.geometry));

  const tA = new THREE.Vector3();
  const tDir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const rightV = new THREE.Vector3();
  const fwdV = new THREE.Vector3();

  const target = new THREE.Vector3();
  function update({ t, clock, camera, freeCam, reduce }: HouseFrame): Hud {
    const fade = t > CYCLE - 1 ? clamp(CYCLE - t, 0, 1) : 1;
    const on = (s: number) => smooth((t - s) / 0.5) * fade;

    /* câmera alta, na diagonal, parada */
    const aspect = camera.aspect;
    const portrait = aspect < 1;
    const az = 1.0; // ~41° à direita da frente
    const dist = portrait ? 18 / aspect : Math.max(24, 19 / aspect);
    const height = dist * 0.6;
    const shift = aspect > 1.15 ? Math.min(9.5, 0.152 * dist * aspect) : 0; // casa à direita do texto, proporcional à largura
    rightV.set(Math.cos(az), 0, -Math.sin(az));
    const tx = -rightV.x * shift;
    const tz = -rightV.z * shift;
    const ty = portrait ? 8 : 4.2;
    target.set(tx, ty, tz);
    if (!freeCam) {
      camera.position.set(tx + Math.sin(az) * dist, ty + height, tz + Math.cos(az) * dist);
      camera.lookAt(tx, ty, tz);
    }

    /* sol no canto superior direito do quadro */
    fwdV.set(-Math.sin(az), 0, -Math.cos(az));
    sunG.position.set(tx, ty, tz).addScaledVector(rightV, 15).addScaledVector(fwdV, 8);
    sunG.position.y += 17;
    sunLight.position.copy(sunG.position);
    sunLight.target.position.set(0, 1.5, 0);
    sunLight.target.updateMatrixWorld();
    shafts.forEach((sh) => {
      tA.set(TARGET.x + sh.off[0], TARGET.y, TARGET.z + sh.off[1]);
      tDir.subVectors(sunG.position, tA);
      const len = tDir.length();
      sh.m.scale.set(1, len, 1);
      sh.m.position.copy(tA).addScaledVector(tDir, 0.5);
      sh.m.quaternion.setFromUnitVectors(up, tDir.normalize());
    });

    const tt = reduce ? 0 : clock;
    shafts.forEach((sh, i) => (sh.mm.opacity = sh.o * (0.85 + 0.15 * Math.sin(tt * 0.9 + i * 1.3))));


    /* energia */
    let avg = 0;
    panels.forEach((p) => {
      const k = on(p.start);
      p.mat.emissiveIntensity = k * 0.5;
      avg += k;
    });
    avg /= panels.length;
    glows.forEach((g) => g.apply(on(g.start)));
    labels.forEach((l) => (l.k = on(l.start)));
    invLed.emissiveIntensity = on(1.6) * 2;

    cables.forEach((c) => {
      const k = on(c.start);
      const s = k > 0.01 ? 0.7 + 0.5 * k : 0;
      ps.set(s, s, s);
      for (let i = 0; i < c.count; i++) {
        const u = (((t * 0.3 + i / c.count) % 1) + 1) % 1;
        c.path.getPointAt(u, pv);
        m4.compose(pv, pq, ps);
        particles.setMatrixAt(c.first + i, m4);
      }
    });
    particles.instanceMatrix.needsUpdate = true;

    const kw = 4.8 * avg * fade;
    drawScreen(kw);
    const used = Math.round(
      100 * (on(5.0) * 0.12 + on(5.4) * 0.12 + on(6.0) * 0.2 + on(6.8) * 0.16 + on(7.4) * 0.14 + on(8.0) * 0.18 + on(8.6) * 0.08),
    );
    return {
      kw,
      atendida: used,
      badge: t > 10.2 && t < CYCLE - 0.5,
      step: t > 5.0 ? 3 : t > 1.6 ? 2 : t > 0.2 ? 1 : 0,
    };
  }

  drawScreen(0);

  function dispose() {
    geoms.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
    particles.dispose();
  }

  return { root, update, target, labels, dispose };
}
