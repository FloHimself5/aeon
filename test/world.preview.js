// node test/world.preview.js [seed ...]: writes one equirectangular PNG per seed (needs ffmpeg).
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
require("../js/common.js"); require("../js/world.js");
const OUT = process.env.OUT || "/private/tmp/claude-501/s/673218213181/scratchpad/world";
const seeds = process.argv.slice(2), W = 1100, H = 550;
if (!seeds.length) seeds.push("aeon", "ember", "willow", "orrery", "saltmarsh", "lantern");
fs.mkdirSync(OUT, { recursive: true });
const rgb = AEON.World.BIOMES.map((b) => [1, 3, 5].map((k) => parseInt(b.color.slice(k, k + 2), 16)));
for (const seed of seeds) {
  const w = AEON.World.create(seed), img = Buffer.alloc(W * H * 3), hs = new Float32Array(W * H);
  const dir = (px, py) => { const la = Math.PI / 2 - ((py + 0.5) / H) * Math.PI, lo = ((px + 0.5) / W) * 2 * Math.PI - Math.PI; return [Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) hs[y * W + x] = w.elevationAt(...dir(x, y));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = dir(x, y), i = w.nearestCell(...p), e = hs[y * W + x]; let c;
    if (e < 0) { const t = Math.min(1, -e * 1.6); c = w.biome[i] === 2 ? rgb[2] : [72 - 52 * t, 146 - 98 * t, 160 - 84 * t]; }
    else {
      c = [0, 0, 0]; let s = 0; // blend biome colours over the cell and its neighbours
      for (let k = -1; k < 6; k++) {
        const j = k < 0 ? i : w.nbr[6 * i + k]; if (j < 0 || w.elev[j] < 0) continue;
        const d = p[0] * w.pos[3 * j] + p[1] * w.pos[3 * j + 1] + p[2] * w.pos[3 * j + 2], g = Math.exp((d - 1) * 2200) + 1e-9;
        s += g; for (let m = 0; m < 3; m++) c[m] += g * rgb[w.biome[j]][m];
      }
      c = s ? c.map((v) => v / s) : rgb[6];
      const sh = 1 + Math.max(-0.45, Math.min(0.45, (e - hs[Math.max(0, y - 1) * W + Math.max(0, x - 1)]) * 9)); c = c.map((v) => v * sh);
    }
    for (let m = 0; m < 3; m++) img[3 * (y * W + x) + m] = Math.max(0, Math.min(255, c[m]));
  }
  const px = (i) => { const la = Math.asin(w.pos[3 * i + 1]), lo = Math.atan2(-w.pos[3 * i + 2], w.pos[3 * i]); return [((lo + Math.PI) / (2 * Math.PI)) * W, ((Math.PI / 2 - la) / Math.PI) * H]; };
  for (const path of w.riverPaths) for (let k = 0; k + 1 < path.length; k++) {
    const a = px(path[k]), b = px(path[k + 1]); if (Math.abs(a[0] - b[0]) > W / 2) continue;
    for (let t = 0; t <= 24; t++) { const x = Math.floor(a[0] + ((b[0] - a[0]) * t) / 24), y = Math.floor(a[1] + ((b[1] - a[1]) * t) / 24), o = y * W + x; if (hs[o] >= 0) img.set([58, 118, 160], 3 * o); }
  }
  const ppm = path.join(OUT, seed + ".ppm"), png = path.join(OUT, seed + ".png");
  fs.writeFileSync(ppm, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), img]));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", ppm, png]); fs.unlinkSync(ppm);
  const kinds = {}; w.regions.forEach((q) => (kinds[q.kind] = (kinds[q.kind] || 0) + 1));
  const bc = new Array(12).fill(0); let land = 0; w.biome.forEach((b, i) => { bc[b]++; if (w.elev[i] >= 0) land++; });
  console.log(seed, w.archetype, "land", (land / w.n).toFixed(3), "rivers", w.riverPaths.length, JSON.stringify(kinds), "biomes", bc.join(" "));
}
