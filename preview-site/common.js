// Shared deterministic helpers. Owned by the lead: do not edit.
(function (root) {
  const A = (root.AEON = root.AEON || {});
  A.hash = function (s) { // any string -> uint32
    s = String(s); let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  };
  A.rng = function (seed) { // rng() in [0,1), plus helpers
    let a = A.hash(seed);
    const r = function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.range = (lo, hi) => lo + r() * (hi - lo);
    r.int = (lo, hi) => Math.floor(lo + r() * (hi - lo + 1)); // inclusive
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.chance = (p) => r() < p;
    return r;
  };
  A.noise3 = function (seed) { // gradient noise (x,y,z) -> about [-1,1]
    const r = A.rng("noise:" + seed), p = new Uint8Array(512), b = [];
    for (let i = 0; i < 256; i++) b[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = b[i]; b[i] = b[j]; b[j] = t; }
    for (let i = 0; i < 512; i++) p[i] = b[i & 255];
    const f = (t) => t * t * t * (t * (t * 6 - 15) + 10), l = (a, c, t) => a + t * (c - a);
    const g = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
    return function (x, y, z) {
      const X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z), X = X0 & 255, Y = Y0 & 255, Z = Z0 & 255;
      x -= X0; y -= Y0; z -= Z0;
      const u = f(x), v = f(y), w = f(z), a = p[X] + Y, aa = p[a] + Z, ab = p[a + 1] + Z, c = p[X + 1] + Y, ba = p[c] + Z, bb = p[c + 1] + Z;
      return l(l(l(g(p[aa], x, y, z), g(p[ba], x - 1, y, z), u), l(g(p[ab], x, y - 1, z), g(p[bb], x - 1, y - 1, z), u), v),
        l(l(g(p[aa + 1], x, y, z - 1), g(p[ba + 1], x - 1, y, z - 1), u), l(g(p[ab + 1], x, y - 1, z - 1), g(p[bb + 1], x - 1, y - 1, z - 1), u), v), w);
    };
  };
})(typeof window !== "undefined" ? window : globalThis);
