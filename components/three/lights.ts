import * as THREE from "three";
import { fuse, paint } from "./merge";

type Emitter = { start: number; first: number; count: number; off: THREE.Color; on: THREE.Color; k: number };

/**
 * Telas, lâmpadas e LEDs que acendem com a energia: uma malha só, com cor por vértice.
 * A cor de cada peça só é reescrita quando o brilho dela muda.
 */
export class Emitters {
  private geoms: THREE.BufferGeometry[] = [];
  private items: Emitter[] = [];
  private total = 0;
  private mesh: THREE.Mesh | null = null;
  private mixed = new THREE.Color();

  add(geom: THREE.BufferGeometry, off: number, on: THREE.Color | number, start: number, x: number, y: number, z: number) {
    geom.translate(x, y, z);
    paint(geom, off);
    const count = geom.attributes.position.count;
    this.items.push({ start, first: this.total, count, off: new THREE.Color(off), on: new THREE.Color(on), k: 0 });
    this.total += count;
    this.geoms.push(geom);
  }

  build(parent: THREE.Object3D) {
    this.mesh = new THREE.Mesh(
      fuse(this.geoms, ["position", "normal", "color"]),
      new THREE.MeshBasicMaterial({ vertexColors: true }),
    );
    this.mesh.matrixAutoUpdate = false;
    parent.add(this.mesh);
  }

  /** `level` devolve o brilho (0..1) de quem acende no instante `start`. */
  update(level: (start: number) => number) {
    if (!this.mesh) return;
    const attr = this.mesh.geometry.attributes.color as THREE.BufferAttribute;
    this.items.forEach((e) => {
      const k = level(e.start);
      if (k === e.k) return;
      e.k = k;
      const c = this.mixed.copy(e.off).lerp(e.on, k);
      for (let i = e.first; i < e.first + e.count; i++) attr.setXYZ(i, c.r, c.g, c.b);
      attr.needsUpdate = true;
    });
  }

  dispose() {
    this.mesh?.geometry.dispose();
    (this.mesh?.material as THREE.Material | undefined)?.dispose();
  }
}
