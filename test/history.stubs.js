// Contract-shaped stand-ins for world.js and culture.js, so history.js can be tested alone.
(function (root) {
  const A = root.AEON;
  const BIOMES = [["deep ocean", "#12304f"], ["shallow sea", "#2b6285"], ["ice", "#e6eef2"], ["tundra", "#a9aa95"], ["boreal forest", "#48634f"],
    ["temperate forest", "#5b7f4a"], ["grassland", "#9aa95c"], ["desert", "#d3b77d"], ["savanna", "#b7a556"], ["rainforest", "#2f6b3f"],
    ["mountain", "#857a70"], ["wetland", "#5d7f6c"]].map((b, id) => ({ id, name: b[0], color: b[1] }));
  function ico(sub) {
    const p = (1 + Math.sqrt(5)) / 2; let v = [], f;
    const add = (a) => { const l = Math.hypot(...a); v.push([a[0] / l, a[1] / l, a[2] / l]); return v.length - 1; };
    [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]].forEach(add);
    f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let s = 0; s < sub; s++) {
      const m = new Map(), mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!m.has(k)) m.set(k, add([v[a][0] + v[b][0], v[a][1] + v[b][1], v[a][2] + v[b][2]])); return m.get(k); };
      const g = []; for (const [a, b, c] of f) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); g.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); } f = g;
    }
    return { v, f };
  }
  let geo;
  A.World = A.World || { BIOMES, create(seed) {
    geo = geo || ico(5); const n = geo.v.length, pos = new Float32Array(3 * n), sets = Array.from({ length: n }, () => new Set());
    geo.v.forEach((q, i) => pos.set(q, 3 * i)); for (const [a, b, c] of geo.f) { sets[a].add(b).add(c); sets[b].add(a).add(c); sets[c].add(a).add(b); }
    const nbr = new Int32Array(6 * n).fill(-1); sets.forEach((s, i) => { let k = 0; for (const j of s) nbr[6 * i + k++] = j; });
    const N = A.noise3(seed), M = A.noise3(seed + "m"), raw = new Float32Array(n), F = (g, x, y, z) => g(x * 1.6, y * 1.6, z * 1.6) + 0.5 * g(x * 3.3, y * 3.3, z * 3.3) + 0.25 * g(x * 7, y * 7, z * 7);
    for (let i = 0; i < n; i++) raw[i] = F(N, pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);
    const cut = Array.from(raw).sort((a, b) => a - b)[Math.floor(n * 0.66)];
    const elev = new Float32Array(n), temp = new Float32Array(n), moist = new Float32Array(n), river = new Float32Array(n), biome = new Uint8Array(n), fertility = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const e = elev[i] = Math.max(-1, Math.min(1, (raw[i] - cut) * 1.3)), y = Math.abs(pos[3 * i + 1]);
      const t = temp[i] = Math.max(0, Math.min(1, 1.05 - y * y * 1.1 - Math.max(0, e) * 0.4)); const m = moist[i] = Math.max(0, Math.min(1, 0.5 + 0.6 * F(M, pos[3 * i], pos[3 * i + 1], pos[3 * i + 2])));
      if (e < 0) { biome[i] = e < -0.15 ? 0 : 1; continue; }
      biome[i] = e > 0.6 ? 10 : t < 0.12 ? 2 : t < 0.25 ? 3 : t < 0.42 ? 4 : t < 0.7 ? (m > 0.5 ? 5 : m > 0.28 ? 6 : 7) : m > 0.65 ? 9 : m > 0.38 ? 8 : 7;
    }
    const riverPaths = []; const R = A.rng(seed + ":riv");
    for (let k = 0; k < 400 && riverPaths.length < 80; k++) { let i = R.int(0, n - 1); if (elev[i] < 0.3) continue; const path = [i]; while (elev[i] >= 0) { let b = -1; for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j >= 0 && (b < 0 || elev[j] < elev[b])) b = j; } if (elev[b] >= elev[i]) break; i = b; if (elev[i] >= 0) path.push(i); } if (elev[i] < 0 && path.length > 4) { riverPaths.push(path); path.forEach((c, q) => river[c] = Math.min(1, river[c] + 0.2 + 0.5 * q / path.length)); } }
    const base = [0, 0, 0, 0.08, 0.3, 0.65, 0.7, 0.06, 0.5, 0.4, 0.08, 0.5];
    for (let i = 0; i < n; i++) if (elev[i] >= 0) fertility[i] = Math.min(1, base[biome[i]] + river[i] * 0.35);
    return { seed, n, pos, nbr, elev, temp, moist, river, biome, fertility, riverPaths, regions: [] };
  } };
  const C = "b d f g h k l m n p r s t v z th sh kh".split(" "), V = "a e i o u ae ia".split(" ");
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  A.Culture = A.Culture || { createLanguage(seed, parent) {
    const w = (k, lo, hi) => { const r = A.rng("w:" + (parent ? parent.name : "") + seed + k); let s = ""; for (let i = r.int(lo, hi); i--;) s += r.pick(C) + r.pick(V); return s; };
    return { name: cap(w("n", 2, 3)), word: (m) => w(m, 1, 2), placeName: (k) => cap(w("p" + k, 2, 3)), personName: (k) => cap(w("h" + k, 2, 3)), peopleName: (k) => cap(w("c" + k, 1, 2)) + "i", phonology: "stub" };
  }, sigil: () => "<svg/>", myth: (c) => ({ title: "How " + c.people + " began", text: "They came out of the water." }),
  describe: (e, c) => ({ title: e.type + ": " + (c.civ ? c.civ.name : "") + (c.other ? " / " + c.other.name : "") + (c.city ? " @ " + c.city.name : ""), text: "[" + e.type + "]" }) };
})(typeof window !== "undefined" ? window : globalThis);
