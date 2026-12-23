import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildCity } from "@/components/three/city";
import { buildHouse, CYCLE, GRID_ATTACH } from "@/components/three/house";
import { StaticBatch } from "@/components/three/merge";
import { createSurfaces } from "@/components/three/surfaces";

beforeEach(() => {
  // o jsdom não desenha em canvas: basta um contexto que aceite as chamadas
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy({}, { get: (_, k) => (String(k).startsWith("create") ? () => gradient : () => {}), set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
});
afterEach(() => vi.restoreAllMocks());

function drawables(...roots: THREE.Object3D[]) {
  const list: THREE.Mesh[] = [];
  roots.forEach((r) =>
    r.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Sprite || o instanceof THREE.Points) list.push(o as THREE.Mesh);
    }),
  );
  return list;
}

function setup() {
  const surfaces = createSurfaces();
  const house = buildHouse(surfaces);
  const city = buildCity(surfaces, GRID_ATTACH);
  const camera = new THREE.PerspectiveCamera(38, 1.6, 1, 160);
  const frame = (t: number, over: { reduce?: boolean; freeCam?: boolean } = {}) =>
    house.update({ t, clock: t, camera, reduce: false, ...over });
  return { surfaces, house, city, camera, frame };
}

describe("StaticBatch", () => {
  it("funde todas as cores lisas numa malha e cada material em outra", () => {
    const batch = new StaticBatch();
    const root = new THREE.Group();
    const glass = new THREE.MeshLambertMaterial({ transparent: true });
    batch.box(1, 1, 1, 0xff0000, 0, 0, 0);
    batch.soft(1, 1, 1, 0x00ff00, 2, 0, 0);
    batch.put(new THREE.IcosahedronGeometry(1, 1), 0x0000ff, 4, 0, 0);
    batch.box(1, 1, 1, glass, 0, 2, 0);
    const built = batch.build(root);
    expect(root.children).toHaveLength(2);
    const [flat, pane] = built.meshes;
    expect(flat.geometry.attributes.color.count).toBe(flat.geometry.attributes.position.count);
    expect(flat.castShadow).toBe(true);
    expect(pane.castShadow).toBe(false);
  });
});

describe("cena do hero", () => {
  it("cabe no orçamento de desenho: até 25 chamadas e 40 mil triângulos", () => {
    const { house, city } = setup();
    const list = drawables(house.root, city.root);
    expect(list.length).toBeLessThanOrEqual(25);
    const tris = list.reduce((sum, m) => {
      const g = m.geometry;
      const n = (g.index?.count ?? g.attributes.position.count) / 3;
      return sum + n * (m instanceof THREE.InstancedMesh ? m.count : 1);
    }, 0);
    expect(tris).toBeLessThanOrEqual(40_000);
  });

  it("acende as etiquetas na ordem da energia e apaga no fim do ciclo", () => {
    const { house, frame } = setup();
    const k = (text: string) => house.labels.find((l) => l.text === text)!.k;
    frame(1.2);
    expect(k("Painel solar")).toBe(1);
    expect(k("Quadro elétrico")).toBe(0);
    frame(10.5);
    expect(house.labels.every((l) => l.k === 1)).toBe(true);
    frame(CYCLE);
    expect(house.labels.every((l) => l.k === 0)).toBe(true);
  });

  it("respeita a câmera do usuário depois do arraste", () => {
    const { camera, frame } = setup();
    frame(1);
    const parked = camera.position.clone();
    expect(parked.length()).toBeGreaterThan(20);
    camera.position.set(1, 2, 3);
    frame(2, { freeCam: true });
    expect(camera.position.toArray()).toEqual([1, 2, 3]);
    frame(3, { reduce: true });
    expect(camera.position.distanceTo(parked)).toBeCloseTo(0);
  });

  it("não gera coordenadas inválidas e descarta tudo sem erro", () => {
    const { house, city, surfaces, frame } = setup();
    frame(6);
    drawables(house.root, city.root).forEach((m) => {
      if (m instanceof THREE.Sprite) return;
      expect(Array.from(m.geometry.attributes.position.array).every(Number.isFinite)).toBe(true);
    });
    expect(() => {
      house.dispose();
      city.dispose();
      surfaces.dispose();
    }).not.toThrow();
  });

  it("usa as fotos quando carregam e mantém a cor base quando falham", async () => {
    const surfaces = createSurfaces();
    const base = surfaces.mat.wood.color.getHex();
    vi.spyOn(THREE.TextureLoader.prototype, "loadAsync").mockImplementation((url) =>
      url.includes("wood") ? Promise.reject(new Error("404")) : Promise.resolve(new THREE.Texture() as never),
    );
    await surfaces.load();
    expect(surfaces.mat.floor.map).toBeInstanceOf(THREE.Texture);
    expect(surfaces.mat.wood.map).toBeNull();
    expect(surfaces.mat.wood.color.getHex()).toBe(base);
    surfaces.dispose();
  });
});
