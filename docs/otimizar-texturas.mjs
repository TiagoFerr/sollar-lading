// Gera as texturas usadas pela cena 3D a partir das fotos originais (CC0, Poly Haven).
// Uso: node docs/otimizar-texturas.mjs <pasta-com-os-originais>
// Espera <pasta>/<id>/diff.jpg e grava public/textures/<id>/diff.webp.
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const source = process.argv[2] ?? "public/textures";
const target = "public/textures";
// A correção de cor fica na própria imagem: tons neutros, para o laranja da marca não competir com o piso.
const plan = {
  laminate_floor_02: { w: 512, saturation: 0.62, brightness: 1.22 },
  concrete_pavement: { w: 512, saturation: 0.3, brightness: 1.3 },
  wood_planks_dirt: { w: 512, saturation: 0.72, brightness: 1.3 },
};
let total = 0;
for (const [id, { w, saturation, brightness }] of Object.entries(plan)) {
  const buf = await sharp(fs.readFileSync(path.join(source, id, "diff.jpg")))
    .resize(w)
    .modulate({ saturation, brightness })
    .webp({ quality: 68, effort: 6 })
    .toBuffer();
  fs.mkdirSync(path.join(target, id), { recursive: true });
  fs.writeFileSync(path.join(target, id, "diff.webp"), buf);
  total += buf.length;
}
console.log("texturas:", (total / 1024).toFixed(0), "kB");
