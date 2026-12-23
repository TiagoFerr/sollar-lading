import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { applyTile } from "./surfaces";

type Rot = { rx?: number; ry?: number; rz?: number };
/** Número = cor lisa (vai para o material único de cores); material = textura, metal ou vidro. */
export type Fill = THREE.Material | number;

const ONE = new THREE.Vector3(1, 1, 1);
/** Direção da câmera padrão, vista da cena (ver frameCamera em house.ts). */
const TO_CAMERA = new THREE.Vector3(0.84, 0.6, 0.54);

/** Quanto a peça está à frente das outras para a câmera padrão. */
function nearness(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  return g.boundingBox!.getCenter(new THREE.Vector3()).dot(TO_CAMERA);
}

/** Da frente para trás: a GPU descarta o que fica encoberto antes de calcular a cor. */
export function frontToBack(list: THREE.BufferGeometry[]) {
  return list
    .map((g) => ({ g, near: nearness(g) }))
    .sort((a, b) => b.near - a.near)
    .map(({ g }) => g);
}

/** Pinta todos os vértices de uma geometria com a mesma cor. */
export function paint(geom: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
  const c = new THREE.Color(color);
  const data = new Float32Array(geom.attributes.position.count * 3);
  for (let i = 0; i < data.length; i += 3) c.toArray(data, i);
  geom.setAttribute("color", new THREE.BufferAttribute(data, 3));
  return geom;
}

/** Junta geometrias descartando os atributos fora de `keep` e criando índice onde falta. */
export function fuse(list: THREE.BufferGeometry[], keep: readonly string[]) {
  list.forEach((g) => {
    Object.keys(g.attributes).forEach((k) => {
      if (!keep.includes(k)) g.deleteAttribute(k);
    });
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  });
  const merged = mergeGeometries(list, false);
  list.forEach((g) => g.dispose());
  if (!merged) throw new Error("Geometrias incompatíveis na fusão.");
  return merged;
}

/**
 * Junta as peças estáticas: todas as cores lisas viram UMA malha (cor por vértice) e cada
 * material especial vira mais uma, não importa quantas caixas, árvores ou cercas existam.
 */
export class StaticBatch {
  private flat: THREE.BufferGeometry[] = [];
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();

  /** Adiciona uma cópia da geometria, posicionada e girada. Se ela já tem cor por vértice, a cor é mantida. */
  add(geom: THREE.BufferGeometry, fill: Fill, x = 0, y = 0, z = 0, rot: Rot = {}, scale: THREE.Vector3 = ONE) {
    const g = geom.clone();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot.rx ?? 0, rot.ry ?? 0, rot.rz ?? 0));
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, scale));
    if (typeof fill === "number") {
      if (!g.attributes.color) paint(g, fill);
      this.flat.push(g);
      return;
    }
    const list = this.buckets.get(fill);
    if (list) list.push(g);
    else this.buckets.set(fill, [g]);
  }

  /** Como `add`, mas descarta a geometria original. */
  put(geom: THREE.BufferGeometry, fill: Fill, x = 0, y = 0, z = 0, rot: Rot = {}, scale?: THREE.Vector3) {
    this.add(geom, fill, x, y, z, rot, scale);
    geom.dispose();
  }

  /** Caixa com UV em escala real quando o material é texturizado. */
  box(w: number, h: number, d: number, fill: Fill, x: number, y: number, z: number, rot: Rot = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    const tile = typeof fill === "number" ? undefined : (fill.userData.tile as number | undefined);
    if (tile) applyTile(g, w, h, d, tile);
    this.put(g, fill, x, y, z, rot);
  }

  /** Caixa de quinas arredondadas, para estofados e eletrodomésticos. */
  soft(w: number, h: number, d: number, fill: Fill, x: number, y: number, z: number, radius = 0.06, rot: Rot = {}) {
    this.put(new RoundedBoxGeometry(w, h, d, 1, Math.min(radius, w / 2.01, h / 2.01, d / 2.01)), fill, x, y, z, rot);
  }

  /** Cria as malhas em `parent`; quem chama descarta tudo de uma vez com `dispose`. */
  build(parent: THREE.Object3D) {
    const flatMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const meshes: THREE.Mesh[] = [];
    const make = (list: THREE.BufferGeometry[], mat: THREE.Material, keep: string[]) => {
      const mesh = new THREE.Mesh(fuse(frontToBack(list), keep), mat);
      // vidro e luz própria não projetam sombra
      const solid = !mat.transparent && !(mat instanceof THREE.MeshBasicMaterial);
      mesh.castShadow = mesh.receiveShadow = solid;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      meshes.push(mesh);
    };
    if (this.flat.length) make(this.flat, flatMat, ["position", "normal", "color"]);
    this.buckets.forEach((list, mat) => make(list, mat, ["position", "normal", "uv"]));
    this.flat = [];
    this.buckets.clear();
    return {
      meshes,
      dispose: () => {
        meshes.forEach((m) => m.geometry.dispose());
        flatMat.dispose();
      },
    };
  }
}
