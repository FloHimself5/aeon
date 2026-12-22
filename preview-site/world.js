// The planet: icosphere, tectonic terrain, climate, rivers, biomes, regions.
//
// Terrain is one analytic function (blobs of crust + plate-boundary belts + noise), so any mesh can sample it.
// On top sits `delta`, a small per-cell correction (filled basins, river valleys) interpolated across the
// cell triangles. elev[i] is elevationAt(pos[i]), so coastlines cannot disagree.
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const LEVELS = 5, N = 10242, SHORE = 0.004, STEP = 0.0006;

  const BIOMES = [
    ["deep ocean", "#16334f"], ["shallow sea", "#3a7f94"], ["ice", "#e9f0f2"], ["tundra", "#a3a58d"],
    ["boreal forest", "#4a6b55"], ["temperate forest", "#5d8a4a"], ["grassland", "#a9b665"], ["desert", "#dcbc82"],
    ["savanna", "#c4a957"], ["rainforest", "#2c6b41"], ["mountain", "#857a72"], ["wetland", "#5b8877"],
  ].map((b, id) => ({ id, name: b[0], color: b[1] }));

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const quantile = (arr, q) => {
    if (!arr.length) return 0;
    const s = Float64Array.from(arr).sort();
    return s[clamp(Math.floor(q * s.length), 0, s.length - 1)];
  };

  // ---------- Icosphere (identical for every world, built once) ----------
  let GRID = null;
  function grid() {
    if (GRID) return GRID;
    const t = (1 + Math.sqrt(5)) / 2, P = [];
    const add = (x, y, z) => { const l = Math.hypot(x, y, z); P.push(x / l, y / l, z / l); return P.length / 3 - 1; };
    [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
      .forEach((v) => add(v[0], v[1], v[2]));
    const base = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
      3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    const centres = new Float64Array(60);
    for (let f = 0; f < 20; f++) {
      const s = [0, 1, 2].map((k) => P[3 * base[3 * f] + k] + P[3 * base[3 * f + 1] + k] + P[3 * base[3 * f + 2] + k]);
      const l = Math.hypot(s[0], s[1], s[2]);
      for (let k = 0; k < 3; k++) centres[3 * f + k] = s[k] / l;
    }
    const crossInto = (out, o, a, b) => {
      out[o] = P[a + 1] * P[b + 2] - P[a + 2] * P[b + 1];
      out[o + 1] = P[a + 2] * P[b] - P[a] * P[b + 2];
      out[o + 2] = P[a] * P[b + 1] - P[a + 1] * P[b];
    };
    // Children of face f are 4f..4f+3: corners a, b, c, then the middle. cuts hold the three corner planes.
    let tri = base; const cuts = [], mids = new Map();
    const mid = (i, j) => {
      const key = i < j ? i * 20000 + j : j * 20000 + i;
      let m = mids.get(key);
      if (m === undefined) { m = add(P[3 * i] + P[3 * j], P[3 * i + 1] + P[3 * j + 1], P[3 * i + 2] + P[3 * j + 2]); mids.set(key, m); }
      return m;
    };
    for (let L = 0; L < LEVELS; L++) {
      const F = tri.length / 3, next = new Array(F * 12), cut = new Float64Array(F * 9);
      for (let f = 0; f < F; f++) {
        const a = tri[3 * f], b = tri[3 * f + 1], c = tri[3 * f + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        const kids = [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca];
        for (let k = 0; k < 12; k++) next[12 * f + k] = kids[k];
        [[ab, ca, a], [bc, ab, b], [ca, bc, c]].forEach((q, k) => {
          const o = 9 * f + 3 * k; crossInto(cut, o, 3 * q[0], 3 * q[1]);
          if (cut[o] * P[3 * q[2]] + cut[o + 1] * P[3 * q[2] + 1] + cut[o + 2] * P[3 * q[2] + 2] < 0) for (let m = 0; m < 3; m++) cut[o + m] = -cut[o + m];
        });
      }
      cuts.push(cut); tri = next;
    }
    const n = P.length / 3, F = tri.length / 3, bary = new Float64Array(F * 9), sets = Array.from({ length: n }, () => new Map());
    for (let f = 0; f < F; f++) {
      const a = tri[3 * f], b = tri[3 * f + 1], c = tri[3 * f + 2];
      crossInto(bary, 9 * f, 3 * b, 3 * c); crossInto(bary, 9 * f + 3, 3 * c, 3 * a); crossInto(bary, 9 * f + 6, 3 * a, 3 * b);
      sets[a].set(b, c); sets[b].set(c, a); sets[c].set(a, b); // next neighbour going round
    }
    const nbr = new Int32Array(6 * n).fill(-1);
    for (let i = 0; i < n; i++) { let j = sets[i].keys().next().value; for (let k = 0; k < sets[i].size; k++) { nbr[6 * i + k] = j; j = sets[i].get(j); } }
    return (GRID = { n, pos: Float32Array.from(P), nbr, tri: Int32Array.from(tri), cuts, bary, centres });
  }

  function locate(G, x, y, z) { // index of the finest triangle holding the direction
    let f = 0, best = -Infinity; const c = G.centres;
    for (let i = 0, o = 0; i < 20; i++, o += 3) { const d = c[o] * x + c[o + 1] * y + c[o + 2] * z; if (d > best) { best = d; f = i; } }
    for (let L = 0; L < LEVELS; L++) {
      const q = G.cuts[L], o = 9 * f;
      f = 4 * f + (q[o] * x + q[o + 1] * y + q[o + 2] * z > 0 ? 0 : q[o + 3] * x + q[o + 4] * y + q[o + 5] * z > 0 ? 1 : q[o + 6] * x + q[o + 7] * y + q[o + 8] * z > 0 ? 2 : 3);
    }
    return f;
  }

  // ---------- Terrain ----------
  const dirOf = (lat, lon) => [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
  const nudge = (r, d, s) => { const v = d.map((c) => c + (r() - 0.5) * 2 * s), l = Math.hypot(v[0], v[1], v[2]); return v.map((c) => c / l); };
  const randomDir = (r, maxSin) => dirOf(Math.asin(r.range(-1, 1) * (maxSin || 1)), r.range(0, 2 * Math.PI));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function spread(r, count, gap, maxSin) { // random directions that keep their distance
    const out = []; let g = gap;
    for (let t = 0; out.length < count && t < 4000; t++) {
      const d = randomDir(r, maxSin);
      if (out.every((o) => dot(o, d) < Math.cos(g))) out.push(d); else g *= 0.998;
    }
    return out;
  }

  // Each plan returns crust blobs [direction, radius, height], target land share, and coast roughness.
  const PLANS = {
    supercontinent(r) {
      const c = randomDir(r, 0.45), b = [[c, 0.62, 1]];
      for (let i = 0; i < 6; i++) b.push([nudge(r, c, 0.75), r.range(0.3, 0.5), r.range(0.75, 1)]);
      spread(r, 12, 0.6).filter((d) => dot(d, c) < -0.05).slice(0, 5).forEach((d) => b.push([d, r.range(0.1, 0.2), 0.75]));
      return { blobs: b, land: r.range(0.31, 0.37), rough: 0.5 };
    },
    twins(r) {
      const c = randomDir(r, 0.3), o = nudge(r, c.map((v) => -v), 0.35), b = [];
      [c, o].forEach((q, k) => { b.push([q, 0.5, 1]); for (let i = 0; i < 4; i++) b.push([nudge(r, q, 0.55), r.range(0.24, 0.42) * (k ? 0.85 : 1), r.range(0.8, 1)]); });
      return { blobs: b, land: r.range(0.29, 0.35), rough: 0.5 };
    },
    archipelago(r) {
      const b = spread(r, 34, 0.42, 0.92).map((d) => [d, r.range(0.1, 0.24), r.range(0.6, 1)]);
      return { blobs: b, land: r.range(0.265, 0.3), rough: 0.72 };
    },
    innersea(r) { // a broken ring of lands around a sheltered sea
      const c = randomDir(r, 0.4), u = nudge(r, [c[1], c[2], c[0]], 0.2), k = dot(u, c), b = [];
      const e = u.map((v, i) => v - k * c[i]), l = Math.hypot(e[0], e[1], e[2]); for (let i = 0; i < 3; i++) e[i] /= l;
      const f = [c[1] * e[2] - c[2] * e[1], c[2] * e[0] - c[0] * e[2], c[0] * e[1] - c[1] * e[0]], tilt = r.range(0.72, 0.88), gap = r.range(0.4, 0.7);
      for (let i = 0; i < 10; i++) {
        const a = gap + (i / 9) * (2 * Math.PI - 2 * gap), s = Math.sin(tilt), t = Math.cos(tilt);
        b.push([nudge(r, [0, 1, 2].map((m) => c[m] * t + s * (Math.cos(a) * e[m] + Math.sin(a) * f[m])), 0.1), r.range(0.24, 0.38), r.range(0.8, 1)]);
      }
      for (let i = 0; i < 5; i++) b.push([nudge(r, c, 0.3), 0.08, 0.7]);
      spread(r, 10, 0.6, 0.8).filter((d) => dot(d, c) < -0.3).slice(0, 3).forEach((d) => b.push([d, r.range(0.14, 0.26), 0.85]));
      return { blobs: b, land: r.range(0.29, 0.35), rough: 0.48 };
    },
    scattered(r) {
      const b = [];
      spread(r, 7, 1.0, 0.85).forEach((d) => { const s = r.range(0.24, 0.42); b.push([d, s, 1], [nudge(r, d, 0.35), s * 0.8, 0.95], [nudge(r, d, 0.45), s * 0.6, 0.85]); });
      return { blobs: b, land: r.range(0.3, 0.38), rough: 0.55 };
    },
    spine(r) { // one long winding land, nearly pole to pole, and an island world behind it
      const lon = r.range(0, 6.28), sway = r.range(0.35, 0.7), ph = r.range(0, 6.28), b = [];
      for (let i = 0; i < 9; i++) { const la = -1.2 + (2.4 * i) / 8; b.push([nudge(r, dirOf(la, lon + (sway * Math.sin(ph + la * 2.3)) / Math.max(0.5, Math.cos(la))), 0.08), r.range(0.22, 0.4), r.range(0.85, 1)]); }
      spread(r, 16, 0.5, 0.8).filter((d) => dot(d, dirOf(0, lon)) < 0.1).slice(0, 7).forEach((d) => b.push([d, r.range(0.1, 0.26), 0.8]));
      return { blobs: b, land: r.range(0.28, 0.34), rough: 0.52 };
    },
    shattered(r) { // one old continent broken up: big, lace-edged, full of gulfs and inland seas
      const b = spread(r, 11, 0.7, 0.9).map((d) => [d, r.range(0.32, 0.5), r.range(0.65, 0.85)]);
      return { blobs: b, land: r.range(0.37, 0.42), rough: 0.95 };
    },
  };

  function makeTerrain(seed) {
    const r = A.rng(seed + ":terrain"), names = Object.keys(PLANS), kind = r.pick(names), plan = PLANS[kind](r);
    const nW = A.noise3(seed + ":warp"), nH = A.noise3(seed + ":height"), nR = A.noise3(seed + ":ridge");
    const B = plan.blobs.length, bl = new Float64Array(B * 5);
    plan.blobs.forEach((b, i) => { bl.set(b[0], 5 * i); bl[5 * i + 3] = 1 / (b[1] * b[1]); bl[5 * i + 4] = b[2]; });

    // Plates: spin each one, then see which boundaries close.
    const centres = spread(r, r.int(11, 16), 0.75), K = centres.length, pc = new Float64Array(3 * K), close = new Float64Array(K * K);
    centres.forEach((c, i) => pc.set(c, 3 * i));
    const spins = centres.map(() => randomDir(r).map((v) => v * r.range(0.4, 1)));
    for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) if (i !== j) {
      const a = centres[i], b = centres[j], w = spins[i].map((v, k) => v - spins[j][k]), m = a.map((v, k) => v + b[k]), nrm = b.map((v, k) => v - a[k]);
      const v = [w[1] * m[2] - w[2] * m[1], w[2] * m[0] - w[0] * m[2], w[0] * m[1] - w[1] * m[0]];
      close[i * K + j] = clamp((1.5 * dot(v, nrm)) / (Math.hypot(m[0], m[1], m[2]) * Math.hypot(nrm[0], nrm[1], nrm[2])), -1, 1);
    }
    // Hotspots: chains of volcanoes, each older and lower than the last.
    const hot = [];
    for (let c = r.int(2, 4); c > 0; c--) {
      let d = randomDir(r, 0.85); const s = randomDir(r).map((v) => v * 0.085), len = r.int(4, 8);
      for (let i = 0; i < len; i++) { hot.push(d[0], d[1], d[2], r.range(0.75, 1) * (1 - (0.6 * i) / len)); d = nudge(r, d.map((v, k) => v + s[k]), 0.018); }
    }
    const H = Float64Array.from(hot), BAND = 0.15, wt = new Float64Array(K), T = { kind, land: plan.land, sea: 0, gain: 1 };
    let h = 0, belt = 0, rift = 0, ridge = 0, crust = 0, peaks = 0; // outputs of raw()

    function raw(x, y, z) {
      const a = x * 1.35 + 11.3, b = y * 1.35 + 7.7, c = z * 1.35 + 5.1, a2 = x * 3.9 + 31.7, b2 = y * 3.9 + 3.3, c2 = z * 3.9 + 17.9;
      const wx = 0.42 * nW(a, b, c) + 0.13 * nW(a2, b2, c2), wy = 0.42 * nW(b, c + 40.5, a) + 0.13 * nW(b2, c2 + 20.5, a2), wz = 0.42 * nW(c, a, b + 60.5) + 0.13 * nW(c2, a2, b2 + 9.5);
      const qx = x + wx, qy = y + wy, qz = z + wz;
      let gap = 1;
      for (let i = 0, o = 0; i < B; i++, o += 5) {
        const dx = qx - bl[o], dy = qy - bl[o + 1], dz = qz - bl[o + 2], e = (dx * dx + dy * dy + dz * dz) * bl[o + 3];
        if (e < 9) gap *= 1 - bl[o + 4] * Math.exp(-e);
      }
      crust = 1 - gap;
      const px = x + wx * 0.7, py = y + wy * 0.7, pz = z + wz * 0.7; let top = -9;
      for (let i = 0, o = 0; i < K; i++, o += 3) { const d = pc[o] * px + pc[o + 1] * py + pc[o + 2] * pz; wt[i] = d; if (d > top) top = d; }
      let sum = 0; top -= BAND;
      for (let i = 0; i < K; i++) { const d = wt[i] - top; sum += wt[i] = d > 0 ? d * d : 0; }
      belt = rift = 0;
      for (let i = 0; i < K; i++) if (wt[i] > 0) for (let j = i + 1; j < K; j++) if (wt[j] > 0) {
        const m = (4 * wt[i] * wt[j]) / (sum * sum), q = close[i * K + j]; if (q > 0) belt += m * q; else rift -= m * q;
      }
      const f1 = nH(x * 2.1 + 3.7, y * 2.1 + 9.1, z * 2.1 + 1.3), f2 = nH(qx * 4.5 + 13.7, qy * 4.5 + 2.9, qz * 4.5 + 8.3);
      const f3 = nH(qx * 9.3 + 1.9, qy * 9.3 + 23.1, qz * 9.3 + 6.7), f4 = nH(x * 19 + 5.3, y * 19 + 14.9, z * 19 + 27.1), f5 = nH(x * 38 + 8.1, y * 38 + 4.7, z * 38 + 12.3);
      const r1 = 1 - Math.abs(nR(qx * 5.2 + 2.3, qy * 5.2 + 6.1, qz * 5.2 + 9.7)) * 1.8, r2 = 1 - Math.abs(nR(x * 12.5 + 7.9, y * 12.5 + 3.1, z * 12.5 + 15.7)) * 1.8;
      ridge = clamp(0.6 * r1 + 0.3 * r2 + 0.1 + 0.25 * f5, 0, 1);
      h = crust + plan.rough * (0.46 * f1 + 0.36 * f2 + 0.24 * f3 + 0.14 * f4 + 0.07 * f5);
      const inland = smooth(0.2, 0.65, crust), beads = smooth(0.35, 0.85, 0.5 + 0.9 * f3 + 0.5 * f4);
      h += belt * (0.22 * inland + 0.72 * beads * (1 - inland)) - rift * 0.2 * inland;
      peaks = Math.pow(belt, 1.4) * clamp(0.85 + 1.1 * f1 + 0.5 * f3, 0.2, 1.2) * (0.45 + 0.55 * inland); // ranges swell and fade; arcs stay low
      for (let o = 0; o < H.length; o += 4) {
        const dx = x - H[o], dy = y - H[o + 1], dz = z - H[o + 2], d = (dx * dx + dy * dy + dz * dz) * 1100;
        if (d < 9) h += H[o + 3] * 0.95 * (1 - inland) * (1 - d / 9) * Math.exp(-d);
      }
    }
    const mountains = (x) => smooth(0.0, 0.3, x) * (peaks * (0.18 + 0.82 * ridge) + 0.22 * ridge * ridge * smooth(0.25, 0.7, x));
    T.base = function (x, y, z) {
      raw(x, y, z); const t = h - T.sea;
      if (t >= 0) { const e = 0.24 * (1 - Math.exp(-2.6 * t)) + T.gain * mountains(t); return e < 0.55 ? e : 0.55 + 0.45 * (1 - Math.exp((0.55 - e) / 0.45)); }
      return Math.max(-1, 0.42 * t - 0.12 * smooth(0.15, 0.6, -t) - 0.42 * smooth(0.03, 0.35, -t) * (1 - smooth(0.02, 0.5, crust)) - 0.12 * belt * smooth(0.1, 0.4, -t) + 0.08 * rift * smooth(0.2, 0.6, -t));
    };
    T.calibrate = function (pos, n) { // sea level from the land share, then mountain height
      const hs = new Float64Array(n), m = [];
      for (let i = 0; i < n; i++) { raw(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); hs[i] = h; }
      T.sea = quantile(hs, 1 - plan.land);
      for (let i = 0; i < n; i++) if (hs[i] > T.sea) { raw(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); m.push(mountains(h - T.sea)); }
      T.gain = clamp(0.56 / Math.max(0.01, quantile(m, 0.96)), 0.6, 3);
    };
    return T;
  }

  // ---------- Graph helpers ----------
  function components(nbr, n, inside) {
    const seen = new Uint8Array(n), out = [];
    for (let s = 0; s < n; s++) if (!seen[s] && inside(s)) {
      const q = [s]; seen[s] = 1;
      for (let h = 0; h < q.length; h++) for (let k = 0; k < 6; k++) { const j = nbr[6 * q[h] + k]; if (j >= 0 && !seen[j] && inside(j)) { seen[j] = 1; q.push(j); } }
      out.push(q);
    }
    return out;
  }
  function distances(nbr, n, isSource) { // steps to the nearest source cell; large when there is none
    const d = new Int32Array(n).fill(1e6), q = [];
    for (let i = 0; i < n; i++) if (isSource(i)) { d[i] = 0; q.push(i); }
    for (let h = 0; h < q.length; h++) for (let k = 0; k < 6; k++) { const j = nbr[6 * q[h] + k]; if (j >= 0 && d[j] > d[q[h]] + 1) { d[j] = d[q[h]] + 1; q.push(j); } }
    return d;
  }

  // Priority flood from the sea: raises closed basins until every land cell has a strictly lower neighbour.
  function flood(nbr, n, z) {
    const heap = [], key = Float64Array.from(z), done = new Uint8Array(n);
    const less = (a, b) => key[a] < key[b] || (key[a] === key[b] && a < b);
    const push = (c) => { let i = heap.length; heap.push(c); while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; const t = heap[i]; heap[i] = heap[p]; heap[p] = t; i = p; } };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i, l = 2 * i + 1; if (l < heap.length && less(heap[l], heap[m])) m = l; if (++l < heap.length && less(heap[l], heap[m])) m = l; if (m === i) break; const t = heap[i]; heap[i] = heap[m]; heap[m] = t; i = m; } }
      return top;
    };
    for (let i = 0; i < n; i++) if (z[i] < 0) { done[i] = 1; for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0 && z[j] >= 0) { push(i); break; } } }
    while (heap.length) {
      const c = pop(), floor = Math.max(0, key[c]) + STEP;
      for (let k = 0; k < 6; k++) { const j = nbr[6 * c + k]; if (j >= 0 && !done[j]) { done[j] = 1; if (key[j] < floor) key[j] = floor; push(j); } }
    }
    return key;
  }

  // ---------- World ----------
  function create(seed) {
    seed = String(seed);
    const G = grid(), n = G.n, pos = G.pos.slice(), nbr = G.nbr.slice(), r = A.rng(seed + ":climate");
    const T = makeTerrain(seed); T.calibrate(pos, n);
    const z = new Float64Array(n), base = new Float64Array(n);
    for (let i = 0; i < n; i++) z[i] = base[i] = T.base(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);

    // Fill puddles; keep the larger inland waters as lakes. Hold every cell clear of the shoreline itself.
    const waters = components(nbr, n, (i) => z[i] < 0);
    waters.forEach((w) => { if (w.length < 4) w.forEach((i) => { z[i] = SHORE; }); });
    for (let i = 0; i < n; i++) if (Math.abs(z[i]) < SHORE) z[i] = z[i] < 0 ? -SHORE : SHORE;
    const sea = Uint8Array.from(z, (v) => (v < 0 ? 1 : 0)), filled = flood(nbr, n, z), pooled = new Float32Array(n);
    for (let i = 0; i < n; i++) if (!sea[i]) { pooled[i] = filled[i] - z[i]; z[i] = filled[i]; }
    const coast = distances(nbr, n, (i) => sea[i] === 1);

    // Temperature
    const nT = A.noise3(seed + ":temp"), warmth = r.range(-0.07, 0.07), temp = new Float32Array(n), lat = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const x = pos[3 * i], y = pos[3 * i + 1], w = pos[3 * i + 2]; 
      lat[i] = Math.asin(clamp(y, -1, 1)) + 0.17 * nT(x * 1.7 + 14.4, y * 1.7 + 21.9, w * 1.7 + 6.2); // climate latitude: belts meander
      const a = Math.abs(lat[i]) / (Math.PI / 2);
      temp[i] = clamp(1.0 + warmth - 1.05 * Math.pow(a, 1.45) - 0.42 * Math.max(0, z[i] - 0.08) + 0.09 * nT(x * 2.6 + 4.1, y * 2.6 + 8.3, w * 2.6 + 2.7) + 0.03 * nT(x * 8 + 1.1, y * 8 + 5.3, w * 8 + 7.7), 0, 1);
    }

    // Winds: trades, westerlies, polar easterlies. Air picks up water over sea and drops it on rising ground.
    const nV = A.noise3(seed + ":wind"), from = new Float32Array(6 * n);
    for (let i = 0; i < n; i++) {
      const x = pos[3 * i], y = pos[3 * i + 1], w = pos[3 * i + 2], c = Math.max(1e-4, Math.hypot(x, w)), f = lat[i];
      const ea = [w / c, 0, -x / c], no = [(-y * x) / c, c, (-y * w) / c]; // longitude is atan2(-z, x), so east is right with north up
      const u = -Math.cos(4 * f) + 0.5 * nV(x * 1.8 + 3.3, y * 1.8 + 1.7, w * 1.8 + 9.9), v = -0.5 * Math.sin(6 * f) + 0.5 * nV(x * 1.8 + 23.3, y * 1.8 + 11.7, w * 1.8 + 4.9);
      let sum = 0;
      for (let k = 0; k < 6; k++) {
        const j = nbr[6 * i + k]; if (j < 0) continue;
        const dx = x - pos[3 * j], dy = y - pos[3 * j + 1], dz = w - pos[3 * j + 2];
        const g = 0.0025 + Math.max(0, dx * (ea[0] * u + no[0] * v) + dy * no[1] * v + dz * (ea[2] * u + no[2] * v)); from[6 * i + k] = g; sum += g;
      }
      for (let k = 0; k < 6; k++) from[6 * i + k] /= sum;
    }
    let hum = new Float64Array(n).fill(0.4), nextHum = new Float64Array(n); const rain = new Float64Array(n);
    for (let it = 0; it < 70; it++) {
      for (let i = 0; i < n; i++) {
        let q = 0, up = 0;
        for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0) { q += from[6 * i + k] * hum[j]; up += from[6 * i + k] * Math.max(0, z[j]); } }
        if (sea[i]) { q += (0.35 + 0.65 * temp[i] - q) * 0.22; rain[i] = q * 0.1; }
        else { rain[i] = q * Math.min(0.6, 0.055 + 2.2 * Math.max(0, z[i] - up)); q -= rain[i] * 0.85; }
        nextHum[i] = q;
      }
      const t = hum; hum = nextHum; nextHum = t;
    }
    const nM = A.noise3(seed + ":moist"); let m = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const band = 0.62 + 0.38 * Math.cos(6 * lat[i]) * (Math.abs(lat[i]) > 1.05 ? 0.4 : 1);
      m[i] = (Math.sqrt(rain[i]) + 0.45 * hum[i]) * (0.35 + band) + 0.1 * nM(pos[3 * i] * 4 + 2.2, pos[3 * i + 1] * 4 + 6.6, pos[3 * i + 2] * 4 + 3.1);
    }
    for (let s = 0; s < 2; s++) { const o = new Float64Array(n); for (let i = 0; i < n; i++) { let a = 2 * m[i], c = 2; for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0 && sea[j] === sea[i]) { a += m[j]; c++; } } o[i] = a / c; } m = o; }
    // Half absolute, half rank, so that no world is all desert or all jungle.
    const landM = []; for (let i = 0; i < n; i++) if (!sea[i]) landM.push(m[i]);
    const ranked = Float64Array.from(landM).sort(), rank = (v) => { let a = 0, b = ranked.length; while (a < b) { const c = (a + b) >> 1; if (ranked[c] < v) a = c + 1; else b = c; } return a / ranked.length; };
    const dry = quantile(landM, 0.04), wet = quantile(landM, 0.96), damp = r.range(-0.07, 0.07), moist = new Float32Array(n);
    for (let i = 0; i < n; i++) moist[i] = clamp(0.03 + damp + 0.45 * clamp((m[i] - dry) / (wet - dry), 0, 1.2) + 0.52 * rank(m[i]), 0, 1);

    // Rivers: steepest descent on the filled surface, then valleys cut from the mouth up.
    const down = new Int32Array(n).fill(-1), order = [], flow = new Float64Array(n);
    for (let i = 0; i < n; i++) if (!sea[i]) {
      order.push(i); flow[i] = 0.05 + moist[i] * moist[i] * (temp[i] < 0.1 ? 0.3 : 1); let best = Infinity;
      for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0 && z[j] < best) { best = z[j]; down[i] = j; } }
    }
    order.sort((a, b) => z[b] - z[a] || a - b);
    for (const i of order) if (!sea[down[i]]) flow[down[i]] += flow[i];
    let most = 0; for (const i of order) most = Math.max(most, flow[i]);
    // Island worlds have small catchments, so the bar for a river drops until about 25 of drawable length reach the sea.
    const inland = new Map(); // mouth -> strongest flow two cells upstream of it
    for (const i of order) { const a = down[i], b = sea[a] ? -1 : down[a]; if (b >= 0 && !sea[b] && sea[down[b]]) inland.set(b, Math.max(flow[i], inland.get(b) || 0)); }
    const reach = Array.from(inland.values()).sort((a, b) => b - a);
    const least = clamp(0.98 * (reach[25] || 0), 0.4, 1.7), river = new Float32Array(n), span = Math.log(Math.max(most, 12) / least);
    for (const i of order) if (flow[i] > least) river[i] = clamp(0.12 + (0.88 * Math.log(flow[i] / least)) / span, 0, 1);
    for (let q = order.length - 1; q >= 0; q--) { // lowest first
      const i = order[q], d = down[i], floor = sea[d] ? SHORE : z[d] + STEP;
      z[i] = Math.max(floor, z[i] - 0.11 * river[i] * smooth(0, 0.35, z[i]) - 0.02 * river[i]);
    }

    const delta = new Float64Array(n); for (let i = 0; i < n; i++) delta[i] = z[i] - base[i];
    const tri = G.tri, bary = G.bary;
    function elevationAt(x, y, w) {
      const l = 1 / Math.sqrt(x * x + y * y + w * w); x *= l; y *= l; w *= l;
      const f = locate(G, x, y, w), o = 9 * f;
      let a = bary[o] * x + bary[o + 1] * y + bary[o + 2] * w, b = bary[o + 3] * x + bary[o + 4] * y + bary[o + 5] * w, c = bary[o + 6] * x + bary[o + 7] * y + bary[o + 8] * w;
      if (a < 0) a = 0; if (b < 0) b = 0; if (c < 0) c = 0;
      return clamp(T.base(x, y, w) + (a * delta[tri[3 * f]] + b * delta[tri[3 * f + 1]] + c * delta[tri[3 * f + 2]]) / (a + b + c), -1, 1);
    }
    function nearestCell(x, y, w) {
      const f = locate(G, x, y, w); let best = -1, bd = -Infinity;
      for (let k = 0; k < 3; k++) { const i = tri[3 * f + k], d = pos[3 * i] * x + pos[3 * i + 1] * y + pos[3 * i + 2] * w; if (d > bd) { bd = d; best = i; } }
      return best;
    }
    const elev = new Float32Array(n); for (let i = 0; i < n; i++) elev[i] = elevationAt(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);

    // Biomes and fertility
    const biome = new Uint8Array(n), fertility = new Float32Array(n), RICH = [0, 0, 0, 0.1, 0.35, 0.8, 0.9, 0.08, 0.6, 0.5, 0.15, 0.55];
    for (let i = 0; i < n; i++) {
      const e = elev[i], t = temp[i], w = moist[i];
      if (sea[i]) { biome[i] = t < 0.07 ? 2 : e < -0.2 ? 0 : 1; continue; }
      let b;
      if (t < 0.1) b = 2;
      else if (e > 0.43) b = 10;
      else if (t < 0.24) b = 3;
      else if (w > 0.6 && e < 0.17 && t > 0.3 && (pooled[i] > 0.008 || (river[i] > 0.4 && coast[i] <= 4))) b = 11;
      else if (t < 0.42) b = w < 0.16 ? 3 : w < 0.33 ? 6 : 4;
      else if (t < 0.7) b = w < 0.17 ? 7 : w < 0.46 ? 6 : 5;
      else b = w < 0.27 ? 7 : w < 0.6 ? 8 : 9;
      biome[i] = b;
      const mild = smooth(0.12, 0.5, t) * (1 - 0.25 * smooth(0.85, 1, t)), water = clamp(0.45 + 0.6 * w, 0, 1);
      fertility[i] = clamp(RICH[b] * mild * water * (1 - 0.7 * smooth(0.18, 0.5, e)) + 0.45 * river[i] * mild * (1 - smooth(0.25, 0.5, e)) + (coast[i] === 1 ? 0.06 * mild : 0), 0, 1);
    }

    // River paths: from each mouth follow the strongest branch up; side branches end where they join (inclusive).
    const ups = Array.from({ length: n }, () => []), paths = [];
    for (const i of order) if (river[i] > 0) ups[down[i]].push(i);
    const starts = []; for (const i of order) if (river[i] > 0 && sea[down[i]]) starts.push(i);
    while (starts.length) {
      let c = starts.pop(); const path = [down[c]];
      while (c !== undefined) { path.push(c); const u = ups[c].slice().sort((a, b) => flow[b] - flow[a] || a - b); c = u[0]; for (let k = 1; k < u.length; k++) starts.push(u[k]); }
      if (path.length >= 4) paths.push(path.reverse());
    }
    const worth = (p) => flow[p[p.length - 2]] * (1 + p.length / 10);
    paths.sort((a, b) => worth(b) - worth(a) || a[0] - b[0]);
    // A kept side branch must still end on a kept river, so take parents first.
    const kept = [], onRiver = new Uint8Array(n);
    for (let again = true, left = paths; again && kept.length < 120; ) {
      again = false; const later = [];
      for (const p of left) { const end = p[p.length - 1]; if (kept.length < 120 && (sea[end] || onRiver[end])) { kept.push(p); p.forEach((c) => { onRiver[c] = 1; }); again = true; } else later.push(p); }
      left = later;
    }

    const world = {
      seed, n, pos, nbr, elev, temp, moist, river, biome, fertility, riverPaths: kept, elevationAt, nearestCell,
      regions: findRegions({ n, pos, nbr, elev, biome, sea, coast, waters }), archetype: T.kind,
    };
    return world;
  }

  // ---------- Regions ----------
  function findRegions(W) {
    const { n, pos, nbr, elev, biome, sea, coast } = W, out = [];
    const mark = new Int32Array(n).fill(-1); let stamp = 0;
    function add(kind, cells) { // centre: the innermost cell, nearest the middle when several tie
      const id = stamp++; cells.forEach((c) => { mark[c] = id; });
      const m = [0, 0, 0]; cells.forEach((c) => { for (let k = 0; k < 3; k++) m[k] += pos[3 * c + k] / cells.length; });
      const depth = new Map(), q = [];
      cells.forEach((c) => { for (let k = 0; k < 6; k++) { const j = nbr[6 * c + k]; if (j >= 0 && mark[j] !== id) { depth.set(c, 1); q.push(c); break; } } });
      for (let h = 0; h < q.length; h++) for (let k = 0; k < 6; k++) { const j = nbr[6 * q[h] + k]; if (j >= 0 && mark[j] === id && !depth.has(j)) { depth.set(j, depth.get(q[h]) + 1); q.push(j); } }
      let best = cells[0], bs = -Infinity;
      cells.forEach((c) => { const s = Math.min(8, depth.get(c) || 0) * 0.05 + pos[3 * c] * m[0] + pos[3 * c + 1] * m[1] + pos[3 * c + 2] * m[2]; if (s > bs) { bs = s; best = c; } });
      out.push({ id: out.length, kind, cells: Int32Array.from(cells).sort(), center: best });
    }
    // Split a mass (land or ocean) at its narrows: find roomy cores, then grow them until they meet.
    function split(mass, cores) {
      if (cores.length < 2) return [mass];
      const own = new Map(), q = []; cores.forEach((core, k) => core.forEach((c) => { own.set(c, k); q.push(c); }));
      const inside = new Set(mass);
      for (let h = 0; h < q.length; h++) for (let k = 0; k < 6; k++) { const j = nbr[6 * q[h] + k]; if (inside.has(j) && !own.has(j)) { own.set(j, own.get(q[h])); q.push(j); } }
      const parts = cores.map(() => []); mass.forEach((c) => parts[own.get(c)].push(c)); return parts;
    }
    const bySize = (a, b) => b.length - a.length || a[0] - b[0];
    const lands = components(nbr, n, (i) => !sea[i]).sort(bySize), cores = components(nbr, n, (i) => !sea[i] && coast[i] >= 4).filter((c) => c.length >= 45);
    const parts = [];
    lands.forEach((land) => { const s = new Set(land); split(land, cores.filter((c) => s.has(c[0]))).forEach((p) => parts.push(p)); });
    parts.sort(bySize).forEach((p) => { if (p.length >= 170) add("continent", p); else if (p.length >= 3) add("island", p); });

    const shore = distances(nbr, n, (i) => !sea[i]), seas = components(nbr, n, (i) => sea[i] === 1).sort(bySize);
    seas.forEach((s) => {
      if (s.length < 4) return;
      if (s.length < 900) { add("ocean", s); return; }
      const cand = s.slice().sort((a, b) => shore[b] - shore[a] || a - b), picks = []; // roomiest open waters, well apart
      for (const c of cand) {
        if (picks.length >= 7 || shore[c] < 4) break;
        if (picks.every((p) => pos[3 * p] * pos[3 * c] + pos[3 * p + 1] * pos[3 * c + 1] + pos[3 * p + 2] * pos[3 * c + 2] < 0.45)) picks.push(c);
      }
      split(s, picks.map((p) => [p])).sort(bySize).forEach((p) => add("ocean", p));
    });
    components(nbr, n, (i) => !sea[i] && elev[i] > 0.36).filter((c) => c.length >= 6).sort(bySize).slice(0, 14).forEach((c) => add("range", c));
    components(nbr, n, (i) => biome[i] === 7).filter((c) => c.length >= 10).sort(bySize).slice(0, 8).forEach((c) => add("desert", c));
    return out;
  }

  A.World = { create, BIOMES };
})(typeof window !== "undefined" ? window : globalThis);
