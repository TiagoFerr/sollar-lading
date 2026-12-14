import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const base = "public/textures";
// largura final e quais mapas manter
const plan = {
  beige_wall_001: { w: 512, maps: ["diff", "nor_gl", "rough"] },
  roof_tiles_14: { w: 768, maps: ["diff", "nor_gl", "rough"] },
  laminate_floor_02: { w: 512, maps: ["diff", "rough"] },
  concrete_pavement: { w: 512, maps: ["diff", "rough"] },
  asphalt_02: { w: 512, maps: ["diff", "rough"] },
  grass_path_2: { w: 512, maps: ["diff", "rough"] },
  wood_planks_dirt: { w: 512, maps: ["diff", "rough"] },
};
let total = 0;
for (const [id, { w, maps }] of Object.entries(plan)) {
  for (const m of ["diff", "nor_gl", "rough"]) {
    const f = path.join(base, id, `${m}.jpg`);
    if (!maps.includes(m)) { fs.rmSync(f, { force: true }); continue; }
    const buf = await sharp(fs.readFileSync(f)).resize(w).jpeg({ quality: m === "nor_gl" ? 85 : 78, mozjpeg: true }).toBuffer();
    fs.writeFileSync(f, buf);
    total += buf.length;
  }
}
// HDRI: 1K já é pequeno; mantém
console.log("texturas:", (total / 1024).toFixed(0), "KB");
