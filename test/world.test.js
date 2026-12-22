// node test/world.test.js
require("../js/common.js"); require("../js/world.js");
const { create, BIOMES } = AEON.World, SEEDS = ["aeon", "", "Ünïcode 星", "a", "b", "ember", "willow", "orrery", "saltmarsh", "lantern"];
while (SEEDS.length < 30) SEEDS.push("seed-" + SEEDS.length);
let failed = 0; const checks = {}, times = [], samples = [], kinds = {};
const ok = (name, seed, pass, note) => { const c = (checks[name] = checks[name] || { pass: 0, fail: 0 }); if (pass) c.pass++; else { c.fail++; failed++; console.log(`FAIL ${name} [${seed}] ${note === undefined ? "" : note}`); } };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const F32 = ["pos", "elev", "temp", "moist", "river", "fertility"], prints = new Set();
let lo = 1, hi = 0;
for (const seed of SEEDS) {
  let t = performance.now(); const w = create(seed); times.push(performance.now() - t);
  const { n, pos, nbr, elev } = w, v = create(seed);
  ok("determinism", seed, F32.concat("nbr", "biome").every((k) => same(w[k], v[k])) && JSON.stringify(w.riverPaths) === JSON.stringify(v.riverPaths) && JSON.stringify(w.regions) === JSON.stringify(v.regions));
  prints.add(AEON.hash(Array.from(elev).join()));
  ok("sizes", seed, n === 10242 && pos.length === 3 * n && nbr.length === 6 * n && F32.slice(1).every((k) => w[k].length === n));
  ok("no NaN", seed, F32.every((k) => w[k].every(Number.isFinite)));
  ok("ranges", seed, elev.every((e) => e >= -1 && e <= 1) && ["temp", "moist", "river", "fertility"].every((k) => w[k].every((x) => x >= 0 && x <= 1)));
  let land = 0; for (const e of elev) if (e >= 0) land++; land /= n; lo = Math.min(lo, land); hi = Math.max(hi, land);
  ok("land 25-45%", seed, land >= 0.25 && land <= 0.45, land);
  let sym = true, five = 0;
  for (let i = 0; i < n; i++) { const l = Array.from(nbr.subarray(6 * i, 6 * i + 6)); if (l[5] < 0) five++; if (new Set(l).size !== 6 || l.slice(0, 5).some((j) => j < 0)) sym = false; for (const j of l) if (j >= 0 && !nbr.subarray(6 * j, 6 * j + 6).includes(i)) sym = false; }
  ok("neighbours symmetric, 12 pentagons", seed, sym && five === 12, five);
  let gap = 0, sign = 0; for (let i = 0; i < n; i++) { const e = w.elevationAt(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); gap = Math.max(gap, Math.abs(e - elev[i])); if (e < 0 !== elev[i] < 0) sign++; }
  ok("elevationAt matches elev and sea", seed, gap < 1e-5 && !sign, [gap, sign]);
  const r = AEON.rng(seed + ":test"); let jump = 0, wrong = 0;
  for (let k = 0; k < 4000; k++) {
    let p = [r() - 0.5, r() - 0.5, r() - 0.5]; const l = Math.hypot(...p); p = p.map((x) => x / l);
    jump = Math.max(jump, Math.abs(w.elevationAt(...p) - w.elevationAt(p[0] + 1e-6, p[1] - 1e-6, p[2] + 1e-6)));
    if (k < 150) { let b = 0, bd = -2; for (let i = 0; i < n; i++) { const d = pos[3 * i] * p[0] + pos[3 * i + 1] * p[1] + pos[3 * i + 2] * p[2]; if (d > bd) { bd = d; b = i; } } const c = w.nearestCell(...p); if (c !== b) { const d = pos[3 * c] * p[0] + pos[3 * c + 1] * p[1] + pos[3 * c + 2] * p[2]; if (bd - d > 1e-7) wrong++; } }
  }
  ok("elevationAt continuous", seed, jump < 1e-3, jump); ok("nearestCell equals brute force", seed, !wrong, wrong);
  let up = 0, broken = 0, loose = 0; const on = new Set();
  for (const p of w.riverPaths) {
    for (let k = 0; k + 1 < p.length; k++) { if (!(elev[p[k + 1]] < elev[p[k]])) up++; if (!nbr.subarray(6 * p[k], 6 * p[k] + 6).includes(p[k + 1]) || elev[p[k]] < 0 || !(w.river[p[k]] > 0)) broken++; }
    const e = p[p.length - 1]; if (elev[e] >= 0 && !on.has(e)) loose++; p.forEach((c) => on.add(c));
  }
  ok("rivers never uphill", seed, !up, up); ok("river steps adjacent, on land", seed, !broken, broken); ok("rivers reach water or a listed river", seed, !loose, loose);
  // The whole river field, not only the listed paths: every river cell has a lower neighbour that is river or sea.
  let stuck = 0, wetSea = 0; for (let i = 0; i < n; i++) { if (elev[i] < 0) { if (w.river[i] || w.fertility[i]) wetSea++; } else if (w.river[i] > 0) { let good = false; for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0 && elev[j] < elev[i] && (elev[j] < 0 || w.river[j] >= w.river[i])) good = true; } if (!good) stuck++; } }
  ok("every river cell drains", seed, !stuck, stuck); ok("no river or fertility on sea", seed, !wetSea, wetSea);
  ok("river count", seed, w.riverPaths.length >= 15 && w.riverPaths.length <= 120, w.riverPaths.length);
  const count = new Array(12).fill(0); w.biome.forEach((b) => count[b]++);
  ok("biomes valid", seed, w.biome.every((b, i) => b < BIOMES.length && (elev[i] < 0 ? b <= 2 : b >= 2)));
  let landB = new Array(12).fill(0); w.biome.forEach((b, i) => { if (elev[i] >= 0) landB[b]++; }); const total = land * n;
  ok("biome variety", seed, landB.filter((c) => c / total > 0.01).length >= 7 && Math.max(...landB) / total < 0.4, landB.join(" "));
  const kc = {}; w.regions.forEach((g) => (kc[g.kind] = (kc[g.kind] || 0) + 1));
  ok("regions sound", seed, w.regions.every((g, i) => g.id === i && g.cells.length && g.cells.includes(g.center)) && kc.ocean >= 2 && kc.range >= 1 && kc.island >= 2 && (kc.continent || 0) + kc.island >= 4, JSON.stringify(kc));
  kinds[w.archetype] = (kinds[w.archetype] || 0) + 1;
  t = performance.now(); let s = 0; for (let k = 0; k < 160000; k++) { const i = k % n; s += w.elevationAt(pos[3 * i] + 0.01, pos[3 * i + 1], pos[3 * i + 2] - 0.01); } samples.push(performance.now() - t); if (s === 1) console.log(s);
}
ok("time under 1500 ms", "all", Math.max(...times) < 1500, Math.max(...times)); ok("seeds differ", "all", prints.size === SEEDS.length);
for (const [k, c] of Object.entries(checks)) console.log(`${c.fail ? "FAIL" : "ok  "} ${k}: ${c.pass}/${c.pass + c.fail}`);
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1].toFixed(0);
console.log(`create: first ${times[0].toFixed(0)} ms, median ${med(times)}, max ${Math.max(...times).toFixed(0)}; 160k elevationAt: median ${med(samples)} ms, max ${Math.max(...samples).toFixed(0)}`);
console.log(`land ${(lo * 100).toFixed(1)}-${(hi * 100).toFixed(1)}%; archetypes ${JSON.stringify(kinds)}`);
process.exit(failed ? 1 : 0);
