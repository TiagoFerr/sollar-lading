import * as THREE from "three";

/**
 * Materiais com textura fotográfica (CC0, Poly Haven) e UV em escala real.
 * Usam MeshLambertMaterial (sombreamento barato) e não têm mapa de relevo: o desempenho
 * do hero depende disso. Só painéis e vidros usam materiais físicos (em house.ts).
 */

const SETS = {
  wall: { dir: "beige_wall_001", tile: 2.2, base: 0xe6dccb, after: 0xffffff, rough: false },
  roof: { dir: "roof_tiles_14", tile: 1.6, base: 0x8a4a35, after: 0xffffff, rough: false },
  slate: { dir: "roof_slates_02", tile: 1.8, base: 0x4a4f55, after: 0xffffff, rough: false },
  floor: { dir: "laminate_floor_02", tile: 2.4, base: 0x7a4b2b, after: 0xb98a63, rough: false },
  concrete: { dir: "concrete_pavement", tile: 2.4, base: 0x8d949a, after: 0xa9b0b5, rough: false },
  asphalt: { dir: "asphalt_02", tile: 7, base: 0x4a525a, after: 0xcdd3d8, rough: false },
  grass: { dir: "grass_path_2", tile: 3.2, base: 0x3f6b45, after: 0xb4dc8a, rough: false },
  wood: { dir: "wood_planks_dirt", tile: 1.4, base: 0x7d5232, after: 0xb58a62, rough: false },
  dirt: { dir: "dirt_floor", tile: 2.6, base: 0x8a6a4a, after: 0xe6cfae, rough: false },
} as const;

// Estilo de cores sólidas: sem fotos, cada superfície usa só a cor base (mais leve e mais limpo).
const USE_PHOTOS = true;
// só estas superfícies recebem foto (leve, só onde dá acabamento); o resto fica em cor sólida
const PHOTO = new Set<string>(["floor", "wood", "concrete"]);

export type SurfaceName = keyof typeof SETS;

export type Surfaces = {
  mat: Record<SurfaceName, THREE.MeshLambertMaterial>;
  /** Cópia do material com outra cor (multiplica a foto), para variar as casas vizinhas. */
  variant: (name: SurfaceName, tint: number) => THREE.MeshLambertMaterial;
  /** Carrega as texturas e aplica nos materiais; a cena já aparece com as cores base antes disso. */
  load: () => Promise<void>;
  dispose: () => void;
};

export function createSurfaces(): Surfaces {
  const names = Object.keys(SETS) as SurfaceName[];
  const registry = {} as Record<SurfaceName, { m: THREE.MeshLambertMaterial; tint: number }[]>;
  const cache: Partial<Record<SurfaceName, THREE.Texture | null>> = {};
  const mat = {} as Record<SurfaceName, THREE.MeshLambertMaterial>;

  function apply(name: SurfaceName, m: THREE.MeshLambertMaterial, tint: number) {
    const t = cache[name];
    if (!t) return;
    m.map = t;
    m.color.set(tint === SETS[name].base ? SETS[name].after : tint); // a cor passa a vir da foto
    m.needsUpdate = true;
  }

  function make(name: SurfaceName, tint: number) {
    const m = new THREE.MeshLambertMaterial({ color: tint });
    m.userData.tile = SETS[name].tile; // lido por applyTile para dimensionar o UV
    registry[name].push({ m, tint });
    if (name in cache) apply(name, m, tint);
    return m;
  }

  names.forEach((k) => {
    registry[k] = [];
    mat[k] = make(k, SETS[k].base);
  });

  const loaded: THREE.Texture[] = [];
  const loader = new THREE.TextureLoader();

  async function load() {
    // Cores sólidas: com USE_PHOTOS desligado nenhuma foto é carregada.
    if (!USE_PHOTOS) return;
    await Promise.all(
      names.filter((k) => PHOTO.has(k)).map(
        (k) =>
          new Promise<void>((resolve) => {
            loader.load(
              `/textures/${SETS[k].dir}/diff.jpg`,
              (t) => {
                t.wrapS = t.wrapT = THREE.RepeatWrapping;
                t.anisotropy = 2;
                t.colorSpace = THREE.SRGBColorSpace;
                loaded.push(t);
                cache[k] = t;
                registry[k].forEach(({ m, tint }) => apply(k, m, tint));
                resolve();
              },
              undefined,
              () => {
                cache[k] = null;
                resolve();
              },
            );
          }),
      ),
    );
  }

  function dispose() {
    names.forEach((k) => registry[k].forEach(({ m }) => m.dispose()));
    loaded.forEach((t) => t.dispose());
  }

  return { mat, variant: (name, tint) => make(name, tint), load, dispose };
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

/** Plano (chão) com UV em escala real. */
export function tilePlane(geom: THREE.PlaneGeometry, w: number, h: number, tile: number) {
  const uv = geom.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  uv.needsUpdate = true;
}

