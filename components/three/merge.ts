import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { applyTile } from "./surfaces";

type Rot = { rx?: number; ry?: number; rz?: number };

/**
 * Junta geometrias estáticas por material: cada material vira UMA malha (uma chamada de desenho),
 * não importa quantas caixas, árvores ou cercas existam.
 */
export class StaticBatch {
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private tmp = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();

  /** Adiciona uma geometria já criada, posicionada e girada. A geometria original não é alterada. */
  add(geom: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rot: Rot = {}, scale?: THREE.Vector3) {
    const g = geom.clone();
    this.e.set(rot.rx ?? 0, rot.ry ?? 0, rot.rz ?? 0);
    this.q.setFromEuler(this.e);
    this.tmp.compose(new THREE.Vector3(x, y, z), this.q, scale ?? new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(this.tmp);
    (this.buckets.get(mat) ?? this.buckets.set(mat, []).get(mat)!).push(g);
  }

  /** Caixa com UV em escala real quando o material é texturizado. */
  box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, rot: Rot = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    const tile = mat.userData.tile as number | undefined;
    if (tile) applyTile(g, w, h, d, tile);
    this.add(g, mat, x, y, z, rot);
    g.dispose();
  }

  /** Cria uma malha por material e devolve as malhas (e as geometrias, para descarte). */
  build(parent: THREE.Object3D, opts: { cast?: boolean; receive?: boolean } = {}) {
    const meshes: THREE.Mesh[] = [];
    this.buckets.forEach((list, mat) => {
      const anyNonIndexed = list.some((g) => !g.index);
      const prepared = list.map((g) => {
        let r = g;
        if (anyNonIndexed && g.index) r = g.toNonIndexed();
        // todas precisam ter os mesmos atributos
        (Object.keys(r.attributes) as string[]).forEach((k) => {
          if (k !== "position" && k !== "normal" && k !== "uv") r.deleteAttribute(k);
        });
        return r;
      });
      const merged = mergeGeometries(prepared, false);
      list.forEach((g) => g.dispose());
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = !!opts.cast;
      mesh.receiveShadow = !!opts.receive;
      parent.add(mesh);
      meshes.push(mesh);
    });
    this.buckets.clear();
    return meshes;
  }
}
