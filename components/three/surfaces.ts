import * as THREE from "three";

/**
 * Materiais com textura fotográfica (CC0, Poly Haven) e UV em escala real.
 * Só entram as superfícies em que a foto dá acabamento; o resto da cena usa cor por vértice.
 */
const SETS = {
  floor: { dir: "laminate_floor_02", tile: 2.4, base: 0xb39c80 },
  concrete: { dir: "concrete_pavement", tile: 2.4, base: 0xa5a09a },
  wood: { dir: "wood_planks_dirt", tile: 1.4, base: 0x94785f },
} as const;

export type SurfaceName = keyof typeof SETS;

export type Surfaces = {
  mat: Record<SurfaceName, THREE.MeshLambertMaterial>;
  /** Carrega as fotos; até lá (ou se falharem) a cena usa as cores base. */
  load: () => Promise<void>;
  dispose: () => void;
};

export function createSurfaces(): Surfaces {
  const names = Object.keys(SETS) as SurfaceName[];
  const loaded: THREE.Texture[] = [];
  const mat = Object.fromEntries(
    names.map((k) => {
      const m = new THREE.MeshLambertMaterial({ color: SETS[k].base });
      m.userData.tile = SETS[k].tile; // lido por applyTile para dimensionar o UV
      return [k, m];
    }),
  ) as Surfaces["mat"];

  async function load() {
    const loader = new THREE.TextureLoader();
    await Promise.all(
      names.map(async (k) => {
        const t = await loader.loadAsync(`/textures/${SETS[k].dir}/diff.webp`).catch(() => null);
        if (!t) return;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 2;
        t.colorSpace = THREE.SRGBColorSpace;
        loaded.push(t);
        mat[k].map = t;
        mat[k].color.set(0xffffff); // a cor passa a vir da foto
        mat[k].needsUpdate = true;
      }),
    );
  }

  function dispose() {
    names.forEach((k) => mat[k].dispose());
    loaded.forEach((t) => t.dispose());
  }

  return { mat, load, dispose };
}

/**
 * Reescala o UV de uma caixa para que a textura tenha tamanho real em cada face
 * (sem isso, paredes largas e finas esticam a foto).
 */
export function applyTile(geom: THREE.BoxGeometry, w: number, h: number, d: number, tile: number) {
  const uv = geom.attributes.uv as THREE.BufferAttribute;
  // ordem das faces do BoxGeometry: +x, -x, +y, -y, +z, -z (4 vértices cada)
  const dims: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  dims.forEach(([u, v], f) => {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, (uv.getX(idx) * u) / tile, (uv.getY(idx) * v) / tile);
    }
  });
  uv.needsUpdate = true;
}
