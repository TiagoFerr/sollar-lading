import * as THREE from "three";
import { paint } from "./merge";

/** Ruído determinístico: o mesmo ponto recebe sempre o mesmo valor, então as faces não se abrem. */
function hash(x: number, y: number, z: number, seed: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 53.3) * 43758.5453;
  return s - Math.floor(s);
}

/** Tufo de folhas facetado, irregular e mais escuro embaixo (raio aproximado de 1). */
export function leafBlob(color: number, seed: number, detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const r = 0.84 + 0.3 * hash(+x.toFixed(3) + 0, +y.toFixed(3) + 0, +z.toFixed(3) + 0, seed);
    pos.setXYZ(i, x * r, y * r, z * r);
  }
  g.computeVertexNormals();
  paint(g, color);
  const col = g.attributes.color as THREE.BufferAttribute;
  for (let f = 0; f < pos.count; f += 3) {
    const y = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3;
    const k = 0.62 + 0.4 * (y * 0.5 + 0.5) + 0.16 * (hash(f, seed, 1, seed) - 0.5);
    for (let i = f; i < f + 3; i++) col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
  }
  return g;
}
