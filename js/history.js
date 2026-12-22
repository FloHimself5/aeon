// Aeon history: 1000 ticks of 10 years, simulated on small natural provinces and drawn cell by cell.
// Provinces (6-16 cells, borders on ridges and rivers) are what peoples settle, lose and fight over; each change of
// hands then sweeps through the province's cells over a few ticks, so frontiers are coherent and visibly move.
// Extra fields beyond the contract: event.cause (id of an earlier event), event.kind, event.person, event.epilogue (the
// closing event, the only one that may name a people already gone), history.darkAges, history.ending.year.
// A people's own fall is dated to its year of death; no other event lies outside the life of the peoples it names.
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const KEYS = ["fire", "farming", "bronze", "writing", "sail", "iron", "philosophy", "print", "steam", "electricity", "flight", "space"];
  const YEARS = 10000, STEP = 10, T = 1000, N = T + 1, KEY = 25; // a keyframe every 25 ticks
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t;
  const curve = (pts, x) => { // piecewise linear through [x, y] pairs
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
    return pts[pts.length - 1][1];
  };
  const DENS = [[0, 90], [1, 900], [2, 2000], [3, 3600], [4, 5600], [5, 8500], [6, 12500], [7, 18000], [8, 30000], [9, 50000], [10, 75000], [11, 95000]]; // people per fully fertile cell
  const URBAN = [[0, 0.02], [1, 0.05], [2, 0.08], [3, 0.11], [4, 0.14], [5, 0.17], [6, 0.2], [7, 0.23], [8, 0.29], [9, 0.36], [11, 0.45]];
  const TIERS = [300, 1500, 9000, 75000, 750000]; // people needed for village, town, city, great city, metropolis
  const LEAD = [[0, 0], [22, 0.1], [85, 1], [190, 2], [265, 3], [335, 4], [425, 5], [525, 6], [670, 7], [770, 8], [850, 9], [915, 10], [972, 11]];

  // ---- colour ------------------------------------------------------------------------------------------------
  const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)), toS = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  function hexLab(h) {
    const v = parseInt(h.slice(1), 16), r = toLin((v >> 16) / 255), g = toLin(((v >> 8) & 255) / 255), b = toLin((v & 255) / 255);
    const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
    return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
  }
  function labHex(L, a, b) {
    const l = (L + 0.3963 * a + 0.2158 * b) ** 3, m = (L - 0.1056 * a - 0.0639 * b) ** 3, s = (L - 0.0895 * a - 1.2915 * b) ** 3;
    const c = [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2684 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s];
    if (c.some((x) => x < -0.01 || x > 1.01)) return null;
    return "#" + c.map((x) => Math.round(clamp(toS(clamp(x, 0, 1)), 0, 1) * 255).toString(16).padStart(2, "0")).join("");
  }
  const labD = (p, q) => Math.hypot((p[0] - q[0]) * 0.8, p[1] - q[1], p[2] - q[2]);
  function palette() {
    const ground = ((A.World && A.World.BIOMES) || []).map((b) => hexLab(b.color)), out = [];
    for (const [L, C] of [[0.64, 0.17], [0.74, 0.15], [0.84, 0.1], [0.55, 0.19], [0.9, 0.04]]) for (let h = 0; h < 360; h += 15) {
      let hex = null; for (let c = C; c > 0.03 && !hex; c -= 0.02) hex = labHex(L, c * Math.cos(h * Math.PI / 180), c * Math.sin(h * Math.PI / 180));
      if (!hex) continue;
      const lab = hexLab(hex), g = Math.min(1, ...ground.map((q) => labD(lab, q)));
      out.push({ hex, lab, ground: g });
    }
    return out.sort((a, b) => b.ground - a.ground).slice(0, Math.ceil(out.length * 0.5));
  }

  // ---- provinces ---------------------------------------------------------------------------------------------
  function heap() {
    const k = [], v = [];
    return {
      get size() { return k.length; },
      push(key, val) { let i = k.length; k.push(key); v.push(val); while (i) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; },
      pop() {
        const top = [k[0], v[0]], key = k.pop(), val = v.pop(), n = k.length;
        if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= key) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = key; v[i] = val; }
        return top;
      }
    };
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function buildProvinces(w, seed) {
    const R = A.rng(seed + ":provinces"), n = w.n, nbr = w.nbr, prov = new Int32Array(n).fill(-1);
    const sea = (i) => w.elev[i] < 0, land = new Uint8Array(n), prod = new Float32Array(n), mouth = new Uint8Array(n);
    const comp = new Int32Array(n).fill(-1), compSize = []; // connected bodies of land and of water
    for (let i = 0; i < n; i++) if (comp[i] < 0) { const st = [i], id = compSize.length, k = sea(i); comp[i] = id; let s = 0; while (st.length) { const c = st.pop(); s++; for (let q = 0; q < 6; q++) { const j = nbr[6 * c + q]; if (j >= 0 && sea(j) === k && comp[j] < 0) { comp[j] = id; st.push(j); } } } compSize.push(s); }
    const open = (i) => sea(i) && compSize[comp[i]] > 150; // the sea proper, not a lake
    for (let i = 0; i < n; i++) {
      if (sea(i) || w.biome[i] <= 2) continue;
      land[i] = 1; let shore = 0;
      for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j >= 0 && sea(j)) shore = 1; }
      if (shore && w.river[i] > 0.12) mouth[i] = 1;
      prod[i] = Math.min(1, w.fertility[i] * 0.85 + w.river[i] * 0.2 + shore * 0.06);
    }
    const order = []; for (let i = 0; i < n; i++) if (land[i]) order.push([prod[i] + R() * 0.35, i]);
    order.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const near = new Uint8Array(n), seeds = [];
    for (const [, i] of order) {
      if (near[i]) continue; seeds.push(i);
      let f = [i]; near[i] = 1; const rad = prod[i] > 0.35 ? 2 : 3; // rich land splits finer
      for (let d = 0; d < rad; d++) { const g = []; for (const c of f) for (let q = 0; q < 6; q++) { const j = nbr[6 * c + q]; if (j >= 0 && land[j] && !near[j]) { near[j] = 1; g.push(j); } } f = g; }
    }
    const dist = new Float64Array(n).fill(Infinity), H = heap();
    seeds.forEach((c, p) => { dist[c] = 0; prov[c] = p; H.push(0, c); });
    while (H.size) {
      const [d, i] = H.pop(); if (d > dist[i]) continue;
      for (let q = 0; q < 6; q++) {
        const j = nbr[6 * i + q]; if (j < 0 || !land[j]) continue;
        const e = d + 1 + (w.biome[j] === 10 ? 2 : 0) + Math.abs(w.elev[j] - w.elev[i]) * 5 + (w.river[j] > 0.35 && w.river[i] < 0.2 ? 1.5 : 0);
        if (e < dist[j]) { dist[j] = e; prov[j] = prov[i]; H.push(e, j); }
      }
    }
    let list = seeds.map(() => []); for (let i = 0; i < n; i++) if (prov[i] >= 0) list[prov[i]].push(i);
    const cen = (cells) => { const c = [0, 0, 0]; for (const i of cells) for (let k = 0; k < 3; k++) c[k] += w.pos[3 * i + k]; const l = Math.hypot(...c) || 1; return c.map((x) => x / l); };
    const cs = list.map(cen);
    for (let p = 0; p < list.length; p++) { // islets and slivers join the nearest real province
      if (list[p].length > 3) continue; let b = -1, bd = 0.965;
      for (let q = 0; q < list.length; q++) if (q !== p && list[q].length > 3) { let d = dot(cs[p], cs[q]); for (const i of list[p]) for (let k = 0; k < 6; k++) { const j = nbr[6 * i + k]; if (j >= 0 && prov[j] === q) d = 2; } if (d > bd) { bd = d; b = q; } }
      if (b >= 0) { list[b] = list[b].concat(list[p]); list[p] = []; }
    }
    list = list.filter((l) => l.length); prov.fill(-1); list.forEach((l, p) => l.forEach((c) => (prov[c] = p)));
    const P = list.map((cells, id) => {
      let sum = 0, rug = 0, cold = 0, coast = 0, ocean = 0, river = 0, best = -1, bs = -1; const sites = [], bio = {};
      for (const i of cells) {
        sum += prod[i]; const b = w.biome[i]; bio[b] = (bio[b] || 0) + 1; if (b === 10) rug++; if (b === 7 || b === 3) cold++;
        let shore = 0, op = 0, mt = 0; for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j >= 0) { if (sea(j)) shore++; if (open(j)) op++; if (w.biome[j] === 10) mt++; } }
        if (shore) coast++; if (op) ocean++; river = Math.max(river, w.river[i]);
        const s = prod[i] + w.river[i] * 0.5 + (shore ? 0.25 : 0) + (mouth[i] ? 0.45 : 0) + (mt >= 2 && b !== 10 ? 0.2 : 0) - (b === 10 ? 0.4 : 0);
        sites.push([s, i]); if (s > bs) { bs = s; best = i; }
      }
      sites.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      const biome = +Object.keys(bio).sort((a, b) => bio[b] - bio[a])[0];
      return { id, cells, prod: sum, rough: rug / cells.length + 0.6 * cold / cells.length, coast, ocean, river, hill: rug > 0, biome, site: best, siteScore: bs, sites: sites.map((s) => s[1]), c: cen(cells), comp: comp[best], nb: [], links: [], owner: -1, core: -1, since: 0, pop: 0, dev: 0, city: null };
    });
    const nbm = P.map(() => new Map());
    for (let i = 0; i < n; i++) if (prov[i] >= 0) for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j >= 0 && prov[j] >= 0 && prov[j] !== prov[i]) { const m = nbm[prov[i]], e = m.get(prov[j]) || [0, 0]; e[0]++; e[1] += (w.biome[j] === 10 || w.biome[i] === 10 ? 1 : 0) + (w.river[i] > 0.4 || w.river[j] > 0.4 ? 0.3 : 0); m.set(prov[j], e); } }
    P.forEach((p) => { nbm[p.id].forEach((e, q) => p.nb.push({ q, len: e[0], bar: e[1] / e[0] })); p.nb.sort((a, b) => a.q - b.q); });
    const seaD = P.map(() => null), seen = new Int32Array(n).fill(-1); // sea distances between coastal provinces, in cells
    for (const p of P) {
      if (!p.coast) continue; const d = (seaD[p.id] = new Uint8Array(P.length).fill(255)); let f = [];
      for (const i of p.cells) for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j >= 0 && sea(j) && seen[j] !== p.id) { seen[j] = p.id; f.push(j); } }
      for (let s = 1; f.length && s < 70; s++) { const g = []; for (const i of f) for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j < 0) continue; if (sea(j)) { if (seen[j] !== p.id) { seen[j] = p.id; g.push(j); } } else if (prov[j] >= 0 && d[prov[j]] === 255) d[prov[j]] = s; } f = g; }
      d[p.id] = 0;
      P.forEach((q) => { if (q !== p && d[q.id] < 45 && !p.nb.some((x) => x.q === q.id)) p.links.push({ q: q.id, d: d[q.id] }); });
      p.links.sort((a, b) => a.d - b.d || a.q - b.q); p.links.length = Math.min(p.links.length, 60);
    }
    return { P, prov, seaD, compSize, landCells: order.length, open };
  }

  // ---- the simulation ----------------------------------------------------------------------------------------
  // The land does not change between runs of one world, so a nudged history starts from a copy of it.
  let kept = null;
  function provincesOf(world, seed) {
    if (!kept || kept.world !== world || kept.seed !== seed) kept = { world, seed, G: buildProvinces(world, seed) };
    return Object.assign({}, kept.G, { P: kept.G.P.map((p) => Object.assign({}, p)) });
  }

  // With `live` (used by js/realm.js) nothing is scripted and nothing runs by itself: the caller gets the tools of this file and
  // moves the world on tick by tick, while the same history object grows. Years already written down never change.
  function create(world, seed, nudges, live) {
    const N = live ? live.ticks + 1 : 1001, T = N - 1, YEARS = T * STEP;
    seed = String(seed === undefined ? world.seed : seed);
    const G = provincesOf(world, seed), P = G.P, n = world.n, nbr = world.nbr, Cu = A.Culture;
    let R = A.rng(seed + ":history"), W = A.rng(seed + ":words"); const pal = palette();
    const civs = [], cities = [], events = [], discoveries = [], X = []; // X[id] holds a civ's private state
    const own = new Int16Array(n).fill(-1), prev = new Int16Array(n).fill(-1), deltas = [], keys = []; let touched = [];
    const popS = new Float64Array(N), tensS = new Float32Array(N), techS = new Float32Array(N), flagS = [], routeS = [];
    const statS = []; // per civ {cells,pop,cities,tech}
    const waves = new Map(), wars = [], allWars = [], marches = [], truce = new Map(), metAt = new Map(), met = new Set(), firsts = new Array(12).fill(null);
    let t = 0, routes = [], tokens = 1, lastEvent = 0, dark = null, plague = null, lastPlague = -99, lastBoom = null, boomLevel = 9, contact = null, seedPlague = null, firstBack = false, ending = null;
    let ash = 0, ashEv = null, plan = null, peaceAll = false, everMax = 0, nextDarkWin = [340 + R.int(0, 190), 0], refound = 0; const darks = [];
    let hand = -1, climate = null, floorDep = 0; const allies = [], warNames = new Set(); // hand: the number of the nudge now being carried out
    nextDarkWin[1] = nextDarkWin[0] + R.int(50, 160); const secondDark = R.chance(0.5), pace = R.range(-0.45, 0.5), cradles = R.int(4, 6);
    const bigComp = (c) => G.compSize[c] > G.landCells * 0.05;
    const pk = (a, b) => (a < b ? a * 64 + b : b * 64 + a);
    const the = (c) => (/^the /i.test(c.name) ? c.name.replace(/^The /, "the ") : "the " + c.name), cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const heard = new Map();
    function say(arr) { // deals the lines of one set evenly; a set is known by its first line without the names
      const k = arr[0].replace(/\S*[A-Z\d]\S*/g, "").slice(0, 60), use = heard.get(k) || arr.map(() => 0); heard.set(k, use);
      const low = Math.min(...use.slice(0, arr.length)), i = W.pick(arr.map((_, j) => j).filter((j) => use[j] === low)); use[i]++; return arr[i];
    }
    const aside = (arr) => (W.chance(0.45) ? say(arr) : ""); // for events that need no reason
    const NUM = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), TEN = "x x twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
    const words = (v) => (v < 20 ? NUM[v] : v < 100 ? TEN[Math.floor(v / 10)] + (v % 10 ? "-" + NUM[v % 10] : "") : String(v));
    const alive = () => X.filter((x) => x.alive), night_ = () => !!(dark && !dark.over);
    const lead = () => alive().reduce((m, x) => Math.max(m, x.tech), 0), yr = () => t * STEP;
    const person = (x, k) => x.civ.lang.personName((k || "p") + ":" + t);

    function gap() { return (night_() ? 3 : 1) * curve([[0, 11], [120, 7], [300, 4], [550, 2.9], [1000, 2.2]], t); }
    // Small events spend a slowly filling allowance so that quiet stretches stay quiet; weight 3 and up always get told.
    function ev(type, x, weight, o) {
      o = o || {};
      if (!live && weight <= 2 && !o.force && hand < 0 && tokens < 1) return null;
      tokens = Math.max(-2.5, tokens - (weight >= 4 ? 1.6 : 1)); lastEvent = t;
      const e = { tick: t, type, civ: x.id, weight, _tr: Object.assign({}, x.civ.traits) }; if (hand >= 0) e._nudge = hand;
      if (o.other) e.other = o.other.id;
      if (o.city) { e.city = o.city.id; e.cell = o.city.cell; } else e.cell = o.cell !== undefined ? o.cell : x.civ.capital;
      if (o.kind) e.kind = o.kind; if (o.key) e.key = o.key;
      if (o.cause) e._cause = o.cause; if (o.war) e._war = o.war;
      e._title = o.title; e._text = o.text; e._why = o.why; e._first = o.first; e._person = o.person;
      events.push(e); return e;
    }
    const note = (x, k, e) => { if (e) x.log[k] = { t, e }; };
    const recent = (x, k, d) => (x.log[k] && t - x.log[k].t <= d ? x.log[k].e : null);

    // -- cells
    function setCell(i, o) { if (own[i] !== o) { own[i] = o; touched.push(i); } }
    function capture(p, id, ticks) {
      if (p.owner === id) return; p.owner = id; p.since = t; const cells = p.cells, inP = new Set(cells), seen = new Set(), order = [];
      let f = cells.filter((i) => { for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j >= 0 && !inP.has(j) && (id >= 0 ? own[j] === id : own[j] < 0 && G.prov[j] >= 0)) return true; } return false; });
      if (!f.length) f = [p.site];
      f.forEach((i) => seen.add(i));
      while (order.length < cells.length) {
        if (!f.length) { const r = cells.find((i) => !seen.has(i)); seen.add(r); f = [r]; }
        const g = []; for (const i of f) { order.push(i); for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j >= 0 && inP.has(j) && !seen.has(j)) { seen.add(j); g.push(j); } } } f = g;
      }
      waves.set(p.id, { order, k: 0, rate: Math.ceil(order.length / Math.max(1, ticks || 1)), id });
      if (!ticks) { order.forEach((i) => setCell(i, id)); waves.delete(p.id); }
    }
    function flush() {
      waves.forEach((v, pid) => { for (let k = 0; k < v.rate && v.k < v.order.length; k++) setCell(v.order[v.k++], v.id); if (v.k >= v.order.length) waves.delete(pid); });
      for (const x of alive()) if (x.provs.length && !x.provs.some((p) => p.cells.some((i) => own[i] === x.id))) for (const p of x.provs) { p.cells.forEach((i) => setCell(i, x.id)); waves.delete(p.id); }
      const c = [], o = []; for (const i of touched) if (own[i] !== prev[i]) { c.push(i); o.push(own[i]); prev[i] = own[i]; }
      touched = []; deltas.push([Int32Array.from(c), Int16Array.from(o)]);
      if (t % KEY === 0) keys.push(own.slice());
    }

    // -- peoples and cities
    function pickColor(p) {
      return pal.map((c) => {
        let d = 1; for (const x of X) { if (!x.alive && yr() - x.civ.died > 800) continue; const k = labD(c.lab, x.lab) * (x.alive ? 1 : 1.5) * (dot(x.home.c, p.c) > 0.6 ? 1 : 1.35); if (k < d) d = k; }
        return [Math.min(d, 0.3) * 2 + Math.min(c.ground, 0.18) * 2.4 + R() * 0.03, c];
      }).sort((a, b) => b[0] - a[0])[0][1];
    }
    function newCiv(p, parent, o) {
      o = o || {}; const id = civs.length, r = A.rng(seed + ":civ:" + id), par = parent ? parent.civ : null;
      const lang = par ? Cu.createLanguage(seed + ":lang:" + id, par.lang) : Cu.createLanguage(seed + ":lang:" + id);
      const tr = {}; for (const k of ["warlike", "seafaring", "devout", "inventive", "mercantile"]) { let v = Math.pow(r(), 0.9); if (k === "seafaring") v = v * 0.6 + (p.ocean ? 0.35 : 0); tr[k] = +clamp(par ? par.traits[k] * 0.45 + v * 0.6 : v, 0.03, 0.98).toFixed(2); }
      let name = lang.peopleName("people:" + id); for (let k = 1; k < 9 && civs.some((c) => c.name === name); k++) name = lang.peopleName("people:" + id + ":" + k); if (o.name) name = o.name; if (o.traits) Object.assign(tr, o.traits);
      const col = o.color ? { hex: o.color, lab: hexLab(o.color) } : pickColor(p), city = p.city && p.city.alive ? p.city : null, cell = city ? city.pub.cell : o.cell !== undefined ? o.cell : p.site;
      const civ = { id, name, color: col.hex, lang, parent: par ? par.id : null, born: yr(), died: null, capital: cell, traits: tr, sigilSeed: seed + ":sigil:" + id, myth: null };
      civ.myth = Cu.myth({ seed: seed + ":myth:" + id, lang, people: name, biomeName: (A.World.BIOMES[p.biome] || {}).name, coastal: p.ocean > 0, year: yr(), traits: tr });
      const x = { id, civ, lab: col.lab, home: p, capP: p, alive: true, tech: o.tech || 0, top: Math.floor(o.tech || 0), stab: 0.75, vigor: 1, exh: 0, pop: 0, provs: [], log: {}, grudge: {}, known: new Set([p.comp]), golden: 0, ambition: r.range(0.75, 1.35), lastWar: -99 };
      civs.push(civ); X.push(x); statS.push({ cells: new Int32Array(N), pop: new Float64Array(N), cities: new Int16Array(N), tech: new Int8Array(N) });
      take(x, p, 0); if (o.pop) p.pop = Math.max(p.pop, o.pop);
      if ((x.tech >= 0.9 || live) && !city) { const c = found(x, p, true); if (c) civ.capital = c.cell; } else if (city) x.first = city;
      return x;
    }
    function take(x, p, ticks) {
      const old = p.owner >= 0 ? X[p.owner] : null; if (old === x) return;
      if (old) old.provs = old.provs.filter((q) => q !== p);
      capture(p, x.id, ticks); x.provs.push(p); x.known.add(p.comp); if (p.core < 0 || t - p.since > 60) p.core = x.id;
    }
    const release = (p, ticks) => { const old = X[p.owner]; if (old) old.provs = old.provs.filter((q) => q !== p); capture(p, -1, ticks); };
    function die(x) {
      for (const p of x.provs.slice()) release(p, 2);
      x.alive = false; x.civ.died = yr();
      for (const w of wars.slice()) if (w.a === x || w.b === x) closeWar(w, w.a === x ? w.b : w.a);
      for (let i = 0; i < n; i++) if (own[i] === x.id) { const p = G.prov[i] >= 0 ? P[G.prov[i]] : null; setCell(i, p && p.owner !== x.id ? p.owner : -1); }
      waves.forEach((v, k) => { if (v.id === x.id) waves.delete(k); });
    }
    const cityMax = clamp(G.landCells / 3300 * 150, 105, 205) * R.range(0.92, 1.12), quota = () => Math.min(207, 6 + cityMax * Math.pow(t / T, 1.25));
    function found(x, p, silent, o) {
      if ((p.city && p.city.alive) || cities.length >= 218) return null;
      const used = new Set(cities.map((c) => c.cell)); let cell = p === x.home && !used.has(x.civ.capital) && !x.first ? x.civ.capital : -1;
      for (const s of p.sites) { if (cell >= 0) break; if (used.has(s) || world.biome[s] === 10) continue; let ok = true; for (let q = 0; q < 6; q++) { const j = nbr[6 * s + q]; if (j >= 0 && cities.some((c) => c.alive && c.cell === j)) ok = false; } if (ok) cell = s; }
      if (cell < 0) return null;
      const id = cities.length; let shore = false, mt = false; for (let q = 0; q < 6; q++) { const j = nbr[6 * cell + q]; if (j >= 0) { if (G.open(j)) shore = true; if (world.biome[j] === 10) mt = true; } }
      const hint = world.river[cell] > 0.2 ? "river" : shore ? "coast" : mt ? "mountain" : [4, 5, 9].includes(world.biome[cell]) ? "forest" : world.biome[cell] === 7 ? "desert" : "plain";
      let name = x.civ.lang.placeName("city:" + id, hint); for (let k = 1; k < 9 && cities.some((c) => c.name === name); k++) name = x.civ.lang.placeName("city:" + id + ":" + k, hint);
      const c = { id, pub: { id, civ: x.id, name, cell, founded: yr(), died: null, peak: 0 }, name, cell, p, alive: true, pop: 60 + p.pop * 0.02, series: new Float32Array(N), deg: 0, owned: new Int8Array(N).fill(-1), flags: new Uint8Array(N), tier: 0, best: 0, sieges: [], fires: [], port: shore, walled: false, wonder: false,
        gift: (0.42 - 0.03 * clamp(x.tech - 4, 0, 7)) * Math.exp((W.range(-1, 1) + W.range(-1, 1) + W.range(-1, 1)) * 1.05), luck: 1, luckTo: W.range(0.8, 1.5), luckAt: t + W.int(8, 25),
        cap: x.tech > 2 && W.chance(clamp(0.2 + 0.05 * x.tech, 0, 0.62)) ? Math.exp(W.range(6.1, 9.7)) : Infinity }; // many places are content to stay small
      cities.push(c); p.city = c; const first = !x.first; if (first) x.first = c;
      if (!silent) ev("city", x, first ? 2 : 1, Object.assign({ city: c, first, force: first && t < 400 }, o));
      return c;
    }
    function ruin(c) { if (!c.alive || c.pub.founded === yr()) return; c.alive = false; c.pub.died = yr(); c.pop = 0; if (c.p.city === c) c.p.city = null; }
    const capCity = (x) => x.capP.city;
    const biggest = (x) => { let b = null; for (const p of x.provs) if (p.city && (!b || p.city.pop > b.pop)) b = p.city; return b; };
    const room = (k) => civs.length + k <= Math.min(39, 9 + 32 * t / T) && alive().length + k <= 9;
    const admin = (x) => (3 + 1.5 * x.tech + 0.68 * x.tech * x.tech) * x.ambition * (0.55 + 0.6 * x.vigor) * (x.golden > t ? 1.15 : 1) * clamp(P.length / 330, 0.6, 1.4);
    const ext = (x) => x.provs.length / Math.max(2, admin(x));
    const moveCap = (x) => { if (x.provs.length && x.capP.owner !== x.id) { const b = biggest(x); x.capP = b ? b.p : x.provs.reduce((m, p) => (p.pop > m.pop ? p : m)); } };
    const techAt = (x) => clamp(Math.floor(x.tech), 0, 11);
    const nm = (x) => { const c = capCity(x) || x.first; return c ? c.name : the(x.civ); };

    const THING = "Salt Bell Ferry Orchard Goat Toll Well Bridge Mule Barley Lantern Beehive Millstone Chimney Onion Comet Heron Tannery Laundry Anchor Fishpond Candle Cartwheel Hedge Vineyard Causeway Kettle Map".split(" ");
    // -- breaking apart
    function grow(seedP, pool, max) { // a connected handful of provinces out of pool
      const out = [seedP], seen = new Set([seedP.id]), inn = new Set(pool.map((p) => p.id));
      for (let i = 0; i < out.length && out.length < max; i++) for (const e of out[i].nb.slice().sort((a, b) => a.bar - b.bar)) if (out.length < max && inn.has(e.q) && !seen.has(e.q)) { seen.add(e.q); out.push(P[e.q]); }
      return out;
    }
    function schism(x, o) {
      o = o || {}; if (o.push ? x.provs.length < 3 : !room(1) || x.provs.length < 6 || x.provs.some((p) => p.hit === t)) return null;
      const over = x.provs.filter((p) => p.comp !== x.capP.comp && t - p.since > 12), away = over.length >= 2; let sd = null, max = Math.ceil(x.provs.length * (o.push ? 0.15 + 0.12 * o.push : R.range(0.25, 0.45)));
      if (away) { sd = over.reduce((m, p) => (p.pop > m.pop ? p : m)); max = Math.max(3, over.length); }
      else { let b = 9; for (const p of x.provs) { if (p === x.capP) continue; const d = dot(p.c, x.capP.c) - (p.city ? 0.03 : 0) - (p.core !== x.id ? 0.03 : 0); if (d < b) { b = d; sd = p; } } }
      const g = grow(sd, x.provs.filter((p) => p !== x.capP && (!away || p.comp !== x.capP.comp)), max); if (g.length < (o.push ? 1 : 2)) return null;
      const base = g.find((p) => p.city) || g[0], y = newCiv(base, x, { tech: x.tech });
      g.forEach((p) => take(y, p, 1)); y.stab = 0.7; x.stab = Math.max(x.stab, 0.5); truce.set(pk(x.id, y.id), t + 6);
      if (away && !o.cause) o = Object.assign({}, o, { why: say([`${cap(the(y.civ))} had been governed from across the water for so long that the letters home were addressed to strangers.`, `Orders from ${nm(x)} took a season to arrive, and by then ${the(y.civ)} had already decided.`, `The sea between them did most of the work.`]) });
      const e = ev("schism", x, 3, Object.assign({ other: y, cell: y.civ.capital }, o, o.told ? { title: `${cap(the(y.civ))} walk out`, text: o.told(y) } : {}));
      y.grudge[x.id] = e; x.grudge[y.id] = e; y.origin = e; note(x, "schism", e); return y;
    }
    function whyFall(x) { // the most telling recent wound
      for (const [k, d] of [["plague", 14], ["famine", 12], ["warlost", 14], ["overreach", 40], ["schism", 16], ["prophet", 14], ["golden", 45], ["war", 14]]) {
        const e = recent(x, k, d); if (!e) continue; if (e.other === undefined && ["warlost", "overreach", "schism", "war"].includes(k)) continue;
        const by = e.other !== undefined ? the(civs[e.other === x.id ? e.civ : e.other]) : "";
        const s = {
          plague: () => ["The plague had taken the clerks first, and nobody else knew where anything was kept.", "There had not been hands enough for the harvest since the plague, nor for the walls."],
          famine: () => ["Hungry provinces stopped sending grain, then stopped sending answers.", "After the famine, no order from the capital weighed more than a loaf."],
          warlost: () => [`The war with ${by} had been paid for with coin that no longer existed.`, `The army that lost to ${by} came home unpaid, and stayed that way.`],
          overreach: () => [`Having swallowed ${by}, the state never learned to digest it.`, `${cap(by)} had been conquered in a generation; holding them took everything else.`],
          schism: () => [`Once ${by} had left, every other province did the sum for itself.`, `${cap(by)} had shown that leaving was possible.`],
          prophet: () => ["Half the people now answered to a voice the court could not hear.", "The new faith asked for loyalty first, and got it."],
          golden: () => ["The golden years had built more than plain years could mend.", "Children of the good times had inherited everything but the habit of work."],
          war: () => [`Years of war with ${by} had emptied the villages that fed the army.`, `The quarrel with ${by} had outlived everyone who understood it, and most of those who paid for it.`]
        }[k](); return { why: say(s), cause: e };
      }
      if (ext(x) > 1.2) return { why: say(["It had grown past the distance a messenger can ride before the news goes stale.", "Too many borders, too few hands: the edges went first, and the centre heard last."]) };
      return { why: say(["No single blow did it. The roads went unmended, then unused, then unremembered.", "It ended the way old houses do, one unrepaired thing at a time.", "There was a last good year, and nobody noticed it was that.", "Every repair had been put off by people who meant well.", "The young had already left, for places where something was still being decided."]) };
    }
    function whyPart(x) { const w = whyFall(x); return w.cause ? w : { why: say(["The far provinces had been paying for roads they had never seen.", `The governor out there had stopped asking ${nm(x)} for permission, and then stopped mentioning it.`, "They had been one people chiefly on paper, and the paper was old.", "Nobody fought over it. Everyone meant to, and it kept raining.", "The border was drawn along a line of old jokes about the other side."]) }; }
    function collapse(x, o) {
      o = o || {}; const w = o.why ? { why: o.why, cause: o.cause } : whyFall(x), provs = x.provs.slice(), big = provs.length, at = capCity(x);
      let k = o.succ !== undefined ? o.succ : big > 24 ? 3 : big > 11 ? 2 : big > 4 ? 1 : 0; while (k && !room(k)) k--;
      const e = ev("collapse", x, o.weight || (big > 22 ? 4 : 3), { cell: x.capP.site, city: at, why: w.why, cause: w.cause, title: o.title, text: o.text });
      const seeds = []; for (const p of provs.filter((p) => p.city).sort((a, b) => b.city.pop - a.city.pop)) if (seeds.length < k && seeds.every((s) => dot(s.c, p.c) < 0.975)) seeds.push(p);
      const tech = x.tech - R.range(0.2, 0.6); die(x);
      for (const p of provs) p.dev = Math.min(0.9, p.dev + R.range(0.15, 0.4));
      const born = [];
      for (const s of seeds) {
        const pool = provs.filter((p) => p.owner < 0); if (!pool.includes(s)) continue;
        const y = newCiv(s, x, { tech: Math.max(0.9, tech) }); born.push(y);
        grow(s, pool, Math.max(3, Math.floor(big / (k + 0.7)))).forEach((p) => take(y, p, 1));
        y.origin = ev("birth", y, 2, { force: true, kind: "successor", cause: e, cell: y.civ.capital, why: say([`They kept ${the(x.civ)}'s laws, or at least the parts they could remember.`, `They called themselves heirs of ${the(x.civ)}. Nobody else was left to object.`, `Their grandparents had been ${the(x.civ)}; their children would find the old speech quaint.`, `They began in ${nm(y)} with half a treasury, a third of an army and all of the grievances.`, `For a while both the old name and the new one were used, depending on who was collecting the money.`]) });
      }
      if (born.length > 1) for (const a of born) for (const b of born) if (a !== b) a.grudge[b.id] = e;
      return e;
    }

    // -- cradles and newcomers from the wild
    function arise(o) {
      let best = null, bs = -9;
      for (const p of P) {
        if (p.owner >= 0 || p.prod < 1.2) continue; let free = 0, near = -1; for (const e of p.nb) if (P[e.q].owner < 0) free++;
        for (const x of X) if (x.alive) near = Math.max(near, dot(x.capP.c, p.c));
        if (free < Math.min(2, p.nb.length)) continue;
        const s = p.prod / p.cells.length * 1.2 + p.prod * 0.08 + p.river * 0.7 + (p.coast ? 0.15 : 0) - Math.max(0, near - 0.2) * 1.6 + (p.core >= 0 && o.ruins ? 0.7 : 0) + (bigComp(p.comp) ? 0.3 : -0.4) + R() * 0.5;
        if (s > bs) { bs = s; best = p; }
      }
      if (!best) return null;
      const par = best.core >= 0 && !X[best.core].alive ? X[best.core] : null, L = lead();
      const x = newCiv(best, par, { tech: o.tech !== undefined ? o.tech : t < 100 ? 0 : clamp(L - R.range(0.5, 1.6), 0, 9), pop: 300 });
      for (const e of best.nb.slice().sort((a, b) => P[b.q].prod - P[a.q].prod).slice(0, o.size || 1)) if (P[e.q].owner < 0) take(x, P[e.q], 2);
      x.origin = ev("birth", x, o.weight || 3, { cell: x.civ.capital, kind: par ? "heirs" : "cradle", cause: o.cause, why: par ? say([`They ploughed around ${the(par.civ)}'s fallen walls, and then ploughed the walls.`, `The songs they sang had ${the(par.civ)}'s words in them, worn smooth.`]) : "", title: o.title, text: o.text });
      return x;
    }

    // -- upkeep: population, learning, cohesion
    function upkeep() {
      if (climate && climate.until <= t) climate = null; const cl = 1 + 0.06 * Math.sin(t / 37 + pace * 9) - ash, dk = night_(); ash = Math.max(0, ash - 0.035);
      for (const x of alive()) x.pop = 0;
      for (const p of P) {
        const x = p.owner >= 0 ? X[p.owner] : null; p.dev = Math.max(0, p.dev - 0.02);
        let K = p.prod * curve(DENS, x ? x.tech : Math.min(2, everMax * 0.25)) * (x ? 0.55 + 0.45 * x.stab : 0.22) * cl * (1 - 0.6 * p.dev); if (climate && climate.until > t) K *= climate.f[p.id]; if (x && x.bounty > t) K *= x.bountyBy;
        if (dk) K *= 0.42; if (plan && plan.pop) K *= plan.pop; if (x && plan && plan.kind === "city" && x === plan.x) K *= 1 + (plan.heat || 0) * 6; if (plan && plan.dead) K *= x ? 0.3 : 0;
        p.pop = Math.max(plan && plan.dead ? 0 : 4 * p.prod, p.pop < K ? p.pop + (0.085 + 0.004 * (x ? x.tech : 0)) * p.pop * (1 - p.pop / K) + 1 : p.pop + (K - p.pop) * (plan && plan.dead ? (x ? 0.25 : 0.55) : dk ? 0.12 : 0.08));
        if (x) x.pop += p.pop;
      }
      const L = lead(), want = curve(LEAD, t) + pace * Math.min(1, t / 300);
      let band = clamp(1 + (want - L) * 0.5, 0.35, 2.1); if (plan && plan.kind === "stars") band = 1.5 + Math.max(0, want + 0.35 - L);
      const inWar = new Set(); wars.forEach((w) => { inWar.add(w.a); inWar.add(w.b); });
      for (const x of alive()) {
        const tr = x.civ.traits, g = x.golden > t;
        let r = (0.0088 + 0.00002 * t) * (0.65 + 0.7 * tr.inventive) * (g ? 1.5 : 1) * (0.5 + 0.6 * x.stab) * band;
        if (dk) r = x.id === dark.keeper ? 0.001 : -0.045; if (plan && plan.kind === "garden" && peaceAll) r *= 0.25;
        x.tech = clamp(x.tech + r, x.tech < 1 ? 0 : 0.95, plan && plan.kind === "stars" ? 11.2 : 10.8);
        if (dk && x.id !== dark.keeper) x.tech = Math.max(x.tech, dark.floor);
        const e = ext(x);
        x.vigor = clamp(x.vigor + (x.provs.length < 7 ? 0.0015 : -0.0042 - 0.002 * Math.max(0, e - 1)) + (inWar.has(x) && x.provs.length < 12 ? 0.004 : 0), 0.25, 1);
        x.exh = Math.max(0, x.exh + (inWar.has(x) ? 0.03 : -0.045));
        const goal = 0.86 - 0.42 * Math.max(0, e - 0.95) - 0.45 * Math.min(1, x.exh) - 0.28 * (1 - x.vigor) + (g ? 0.2 : 0) - ash * 0.4;
        x.stab = clamp(x.stab + (goal - x.stab) * 0.07 + (R() - 0.5) * 0.05 - (dk && x.id !== dark.keeper ? 0.02 : 0), 0, 1);
        if (plan && plan.calm) x.stab = Math.max(x.stab, 0.6);
        const k = techAt(x);
        if (k > x.top) { x.top = k; if (k > 0) learned(x, k); } else if (x.tech < x.top - 0.5) x.top = k;
        moveCap(x);
      }
      everMax = Math.max(everMax, L);
    }
    function spread() { // ideas follow roads and borders
      if (night_()) return; const pull = (a, b, k) => { if (a.tech > b.tech + 0.15) { b.tech += (a.tech - b.tech) * k; b.teacher = a; } else if (b.tech > a.tech + 0.15) { a.tech += (b.tech - a.tech) * k; a.teacher = b; } };
      for (const r of routes) { const a = X[cities[r.a].p.owner], b = X[cities[r.b].p.owner]; if (a && b && a !== b) pull(a, b, 0.007); }
      if (t % 2 === 0) for (const p of P) if (p.owner >= 0) for (const e of p.nb) if (e.q > p.id && P[e.q].owner >= 0 && P[e.q].owner !== p.owner) pull(X[p.owner], X[P[e.q].owner], 0.0012);
    }
    const BIG = { 1: 4, 3: 4, 8: 4, 10: 4, 11: 5 };
    const NEW = ["A coal carried home", "The first field", "Bronze", "Marks that speak", "The wind put to work", "The black metal", "Someone asks why", "The same page twice", "The kettle and the wheel", "Lightning in a jar", "Off the ground", "Past the sky"];
    const ART = ["the keeping of fire", "the sowing of seed", "the pouring of bronze", "the art of writing", "the working of sails", "the forging of iron", "the habit of asking why", "the printed page", "the strength of steam", "the taming of lightning", "the trick of flight", "the road off the world"];
    function learned(x, k) {
      const key = KEYS[k], noun = key === "print" ? "printing" : key, D = darks[darks.length - 1], c = biggest(x) || undefined;
      if (!firsts[k]) {
        firsts[k] = x; const e = ev("discovery", x, BIG[k] || 3, { key, title: NEW[k], city: c, first: true }); discoveries.push({ civ: x.id, name: cap(key), key, _e: e }); x.log.disc = { t, e };
        if (k === 5 || k === 8) x.vigor = Math.min(1, x.vigor + 0.3);
        if (k === 4) x.civ.traits.seafaring = Math.max(x.civ.traits.seafaring, 0.6);
      } else if (D && D.over && t - D.t1 < 260 && !D.back[k] && everMax > k) {
        D.back[k] = 1; const kp = X[D.keeper], fromK = kp && kp.alive && kp !== x;
        ev("discovery", x, 2, { force: true, kind: "again", key, cause: D.e, other: fromK ? kp : undefined, city: c, title: say([`${cap(noun)}, again`, `Relearning ${noun}`, `What the ruins knew: ${noun}`]), text: say([`${cap(the(x.civ))} worked out ${ART[k]} for the second time in the world's history, and were insufferable about it.`, `An old wall, a broken tool and a stubborn reader named ${person(x)}: ${the(x.civ)} recovered ${ART[k]}.`, `What had once been common knowledge came back to ${the(x.civ)} as a miracle: ${ART[k]}.`, `A diagram on a cellar wall had been taken for a hymn. ${person(x)} tried following it instead, and ${the(x.civ)} had ${ART[k]} back.`, `${cap(the(x.civ))} had kept the ceremony and lost the reason for it. Then somebody asked what the tools on the altar were for, and there was ${ART[k]}.`]) + (fromK ? say([` ${cap(the(kp.civ))} had never forgotten, and had been waiting to be asked.`, ` The missing page was in ${nm(kp)}, where someone had been using it to teach spelling.`, "", ` A copy had been in ${nm(kp)} all along, filed correctly.`, ""]) : "") });
      } else if (R.chance(0.4)) {
        const by = x.teacher && x.teacher.alive && x.teacher !== x ? x.teacher : null;
        ev("discovery", x, 1, { kind: "spread", key, other: by || undefined, title: `${cap(noun)} reaches ${the(x.civ)}`, text: by ? say([`${cap(the(x.civ))} learned ${ART[k]} from ${the(by.civ)}, and within a lifetime claimed to have thought of it first.`, `Traders from ${the(by.civ)} carried it in with the salt. ${cap(the(x.civ))} kept ${ART[k]} and sent back the salt.`, `It came over the border from ${the(by.civ)}: ${ART[k]}, half understood and wholly useful.`]) : say([`${cap(the(x.civ))} came to ${ART[k]} by their own road, unaware that others had already walked it.`, `Late, and by themselves, ${the(x.civ)} found ${ART[k]}.`]) });
      }
    }

    // -- settling empty land
    function settle() {
      if (night_() || (plan && plan.shrink)) return;
      for (const x of alive()) {
        const cp = admin(x), room0 = cp * 1.05 - x.provs.length; if (room0 <= 0 || x.stab < 0.35) continue;
        const chance = clamp(room0 / cp, 0.05, 1) * (0.05 + 0.045 * x.tech) * (x.golden > t ? 1.4 : 1) * (plan && plan.kind === "empire" ? 2 : 1);
        for (let tries = x.tech > 6 ? 3 : 1; tries--;) {
          if (!R.chance(chance)) continue; let b = null, bs = 0.12;
          for (const p of x.provs) for (const e of p.nb) {
            const q = P[e.q]; if (q.owner >= 0) continue; let kin = 0, tot = 0; for (const f of q.nb) { tot++; if (P[f.q].owner === x.id) kin++; }
            const s = q.prod / q.cells.length + 0.9 * kin / tot + q.river * 0.25 + (q.core === x.id ? 0.2 : 0) - (q.rough * 0.9 + e.bar * 0.4) * (1 - x.tech * 0.075) - (1 - dot(q.c, x.capP.c)) * 1.6 / (0.6 + x.tech * 0.25) + R() * 0.12;
            if (s > bs) { bs = s; b = q; }
          }
          if (b) { take(x, b, x.tech < 2 ? 5 : x.tech < 6 ? 3 : 2); b.pop = Math.max(b.pop, 20); }
        }
      }
    }
    // -- cities
    function urban() {
      if (!night_() && !(plan && plan.shrink)) for (const x of alive()) {
        if (x.tech < 0.95 || cities.length >= quota()) continue;
        const want = x.provs.length * Math.min(0.85, 0.14 + 0.045 * x.tech + (x.tech > 6 ? 0.05 * (x.tech - 6) : 0)); let have = 0; for (const p of x.provs) if (p.city) have++;
        if (have && (have >= want || !R.chance(0.16))) continue;
        if (!x.first && !x.capP.city) { found(x, x.capP); continue; }
        let b = null, bs = 0; for (const p of x.provs) if (!p.city && t - p.since > 3) { let nb = 0; for (const e of p.nb) if (P[e.q].city) nb++; const s = p.siteScore + p.prod * 0.06 - nb * 0.3 + R() * 0.5; if (s > bs) { bs = s; b = p; } }
        if (b) found(x, b);
      }
      let grandest = 0; for (const c of cities) if (c.alive) grandest = Math.max(grandest, c.pub.peak);
      for (const c of cities) {
        if (!c.alive) continue; const p = c.p, x = p.owner >= 0 ? X[p.owner] : null, u = curve(URBAN, x ? x.tech : 2), isCap = x && x.capP === p;
        let hinter = 0; for (const e of p.nb) if (P[e.q].owner === p.owner && !P[e.q].city) hinter += P[e.q].pop * 0.35;
        if (t >= c.luckAt) { if (W.chance(0.07)) c.cap = Infinity; // until something makes them more
          c.luckAt = t + W.int(12, 34); c.luckTo = c.luckTo > 1 ? W.range(0.45, 0.95) : W.range(1.05, 1.8); } c.luck += (c.luckTo - c.luck) * 0.15; // every town has its good and bad centuries
        let goal = (p.pop + hinter) * u * c.gift * c.luck * (0.8 + 0.12 * c.deg + 0.2 * p.siteScore) + (isCap ? x.pop * u * 0.3 : 0); if (x && x.golden > t) goal *= 1.2;
        if (c.boom > t) goal = Math.max(goal, p.pop * 0.5 + hinter) * c.boomBy;
        goal = Math.min(goal, p.pop * (c.boom > t ? 1.6 : 0.9) + (isCap ? x.pop * 0.25 : hinter * 0.6)); if (plan && plan.kind === "city" && x === plan.x && isCap && peaceAll) goal = x.pop * 0.9;
        if (!isCap && goal > c.cap) goal = c.cap * (0.75 + 0.25 * c.luck);
        const mend = c.pop < c.pub.peak * 0.75 ? 0.13 : 0, pace1 = Math.max(mend, 0.035 + 0.006 * Math.min(6, c.deg) + (x ? x.tech * 0.0045 : 0) + (isCap ? 0.025 : 0) + (x && x.golden > t ? 0.02 : 0) + (c.pop < 300 ? 0.08 : 0) + (c.boom > t ? 0.09 : 0)); // growth is earned slowly, lost ground is regained faster
        c.pop += goal > c.pop ? Math.min((goal - c.pop) * 0.2, c.pop * pace1) : (goal - c.pop) * 0.14;
        const T0 = c.tier; while (c.tier < 5 && c.pop >= TIERS[c.tier]) c.tier++; while (c.tier > 0 && c.pop < TIERS[c.tier - 1] * 0.7) c.tier--;
        if (x && x.tech >= 1.8 && c.tier >= 2) c.walled = true;
        if (c.tier > T0 && c.tier > c.best) { c.best = c.tier; if (c.tier >= 3 && !(plan && plan.kind === "city")) grown(c, x || X[c.pub.civ]); }
        if (c.pop > c.pub.peak) c.pub.peak = c.pop; else if (c.pop < c.pub.peak * 0.12 && yr() - c.pub.founded > 200 && !isCap && R.chance(0.05)) {
          const y = x || X[c.pub.civ], grand = c.pub.peak > 0.3 * grandest; ruin(c);
          if (y.alive) ev("disaster", y, grand ? 2 : 1, { kind: "abandoned", city: c, title: `${c.name} falls quiet`, text: say([`The last families left ${c.name} with their doors, which were good doors. The walls stayed.`, `Nobody decided to abandon ${c.name}. One spring there were simply more storks than people.`, `The wells of ${c.name} silted up, and it was easier to walk away than to dig.`]) });
        }
      }
    }
    const tierSeen = [];
    function grown(c, x) { // a town becomes a city, a city a great one
      if (!x.alive) return; const k = c.tier, first1 = !tierSeen[k], P1 = the(x.civ); const e = ev("city", x, first1 ? 3 : k - 2, { city: c, kind: "grown", title: first1 ? { 3: `${c.name}, the first city worth the word`, 4: `${c.name} outgrows the world`, 5: `${c.name} does not go dark` }[k] : say([`${c.name} spills over its walls`, `The new quarter of ${c.name}`, `${c.name} grows`]), text: (first1 ? { 3: `There had been towns before. ${c.name} was the first place where a person could walk all day and meet nobody they knew. ${cap(P1)} were proud of it, and complained of the smell.`, 4: `No place had ever held so many people as ${c.name}. ${cap(P1)} built houses on the bridges, then houses on the houses.`, 5: `By now more people slept in ${c.name} than had been alive in the whole world of the first fires. ${cap(P1)} navigated by its glow.` }[k] : say([`${cap(P1)} pulled down the old wall of ${c.name} on one side to let the houses out, and built a new one further off, with optimism.`, `The orchards outside ${c.name} became streets, and the streets kept the names of the apples.`, `So many came to ${c.name} from the villages that a second market opened, for people who could not get into the first.`, `In ${c.name} they began to number the houses, there being too many to describe.`, `${c.name} had grown a rich quarter, a poor quarter, and a quarter that ${P1} would not discuss.`])) }); if (e) tierSeen[k] = 1;
    }
    // -- roads and sea lanes
    function landD(p) { // overland distance from a province, in province steps
      if (p.landD) return p.landD; const d = (p.landD = new Float32Array(P.length).fill(99)), H = heap(); d[p.id] = 0; H.push(0, p.id);
      while (H.size) { const [k, i] = H.pop(); if (k > d[i]) continue; for (const e of P[i].nb) { const c = k + 1 + e.bar * 1.2 + P[e.q].rough * 1.5; if (c < d[e.q] && c < 26) { d[e.q] = c; H.push(c, e.q); } } } return d;
    }
    function trade() {
      if (t % 3) return; const live = cities.filter((c) => c.alive && c.p.owner >= 0 && X[c.p.owner].tech >= 1.4), at = new Set(), quiet = night_(); wars.forEach((w) => at.add(pk(w.a.id, w.b.id)));
      const old = new Set(routes.map((r) => r.a * 256 + r.b)), cand = [];
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j], x = X[a.p.owner], y = X[b.p.owner]; if (x !== y && at.has(pk(x.id, y.id))) continue;
        const te = Math.min(x.tech, y.tech), ld = landD(a.p)[b.p.id], lr = 4 + te * 0.8, sd = te >= 3 && G.seaD[a.p.id] && G.seaD[b.p.id] ? G.seaD[a.p.id][b.p.id] : 255, sr = 8 + (te - 3) * 7;
        const l = ld <= lr ? ld : 99, s = sd <= sr ? 1.5 + sd / 5 : 99; if (l > 90 && s > 90) continue;
        const sea = s < l; let v = Math.pow(Math.min(a.pop, b.pop) + 50, 0.35) / (1.5 + Math.min(s, l)) * (0.7 + 0.25 * (x.civ.traits.mercantile + y.civ.traits.mercantile)) * (x !== y ? 1.25 : 1); if (old.has(a.id * 256 + b.id)) v *= 1.6; if (sea && x !== y) v *= 1.3;
        cand.push([v, a, b, sea]);
      }
      cand.sort((p, q) => q[0] - p[0] || p[1].id - q[1].id || p[2].id - q[2].id);
      let max = Math.min(60, Math.round(live.length * 0.9)); if (quiet) max = Math.min(5, max); if (plan && plan.routes !== undefined) max = Math.min(max, plan.routes);
      cities.forEach((c) => (c.deg = 0)); const next = [];
      for (const [, a, b, sea] of cand) { if (next.length >= max) break; const lim = 3 + (X[a.p.owner].tech > 7 ? 1 : 0); if (a.deg >= lim || b.deg >= lim) continue; a.deg++; b.deg++; next.push({ a: a.id, b: b.id, kind: sea ? "sea" : "land" }); }
      routes = next.sort((p, q) => p.a - q.a || p.b - q.b); let cross = 0;
      for (const r of routes) { // first dealings between two peoples
        const a = cities[r.a], b = cities[r.b], x = X[a.p.owner], y = X[b.p.owner]; if (x === y) continue; cross++; const k = pk(x.id, y.id); met.add(k); if (metAt.has(k)) continue;
        const e = ev("trade", x, 2, { other: y, city: b, kind: r.kind, why: say([`The road ran from ${a.name} to ${b.name}.`, `${r.kind === "sea" ? "Hulls" : "Pack trains"} went from ${a.name} to ${b.name} and, more surprisingly, came back.`, ""]).replace("The road", r.kind === "sea" ? "The sea lane" : "The road") }); if (e) { metAt.set(k, e); note(x, "trade", e); note(y, "trade", e); }
      }
      if (routes.length >= boomLevel && cross > 3 && !quiet && !(plan && plan.dead)) {
        const c = live.reduce((m, q) => (q.deg * 10 + Math.log(q.pop + 1) > m.deg * 10 + Math.log(m.pop + 1) ? q : m)), x = X[c.p.owner]; boomLevel = Math.max(boomLevel + 11, routes.length * 1.35);
        lastBoom = { t, c, e: ev("trade", x, 3, { city: c, kind: "boom", title: say([`Everything passes through ${c.name}`, `The great market of ${c.name}`, `All roads lead to ${c.name}`]), text: say([`${cap(words(routes.length))} roads and sea lanes now stitched the world together, and most of the knots were tied in ${c.name}. ${cap(the(x.civ))} took a small cut of everything, and everything was a great deal.`, `In ${c.name} one could buy a parrot, a lawsuit and a map to anywhere. ${cap(the(x.civ))} had never been so rich, or so close to so many strangers.`, `Pepper from one end of the world met glass from the other in ${c.name}, and ${the(x.civ)} charged both for the introduction.`, `It was said that anyone who stood long enough in the square at ${c.name} would see their own cousin go by. ${cap(the(x.civ))} rented out the benches.`, `Weights and measures from ${c.name} were now used by people who could not have found it on a map. ${cap(words(routes.length))} routes ran through the known world, and the bales were not the only things travelling.`]) }) }; x.golden = Math.max(x.golden, t + 6); lastPlague = Math.min(lastPlague, t - 48);
      }
    }
    // -- the sea
    const kin = (x) => { let c = x.civ; while (c.parent !== null) c = civs[c.parent]; return c.id; };
    function voyages() {
      if (night_() || (plan && plan.shrink)) return;
      for (const x of alive()) {
        const tr = x.civ.traits; if (x.tech < 2.6 || !R.chance(0.0075 * (0.25 + 1.6 * tr.seafaring) * (x.golden > t ? 1.6 : 1))) continue;
        const reach = 4 + (x.tech - 2.5) * 6 + tr.seafaring * 6; let b = null, bs = 0;
        for (const p of x.provs) if (p.ocean) for (const l of p.links) {
          if (l.d > reach) break; const q = P[l.q]; if (q.owner === x.id || !q.ocean) continue; const news = !x.known.has(q.comp), y = q.owner >= 0 ? X[q.owner] : null;
          if (y && (!news || x.tech > 8.5 || met.has(pk(x.id, y.id)) || kin(x) === kin(y))) continue; if (!y && (ext(x) > 1.15 || q.prod < 1)) continue;
          const s = (news ? 1.2 : 0) + q.prod / q.cells.length + q.siteScore * 0.3 + (y ? 0.8 : 0) - l.d * 0.03 + R() * 0.4; if (s > bs) { bs = s; b = q; }
        }
        if (b) landfall(x, b);
      }
    }
    function landfall(x, b) {
      {
        const y = b.owner >= 0 ? X[b.owner] : null, news = !x.known.has(b.comp), big = news && bigComp(b.comp), who = person(x, "captain"); x.known.add(b.comp);
        if (y) {
          const huge = big && !contact, A1 = the(x.civ), B1 = the(y.civ);
          const e = ev("voyage", x, huge ? 5 : big ? 3 : 2, { force: true, other: y, cell: b.site, kind: "contact", person: who, title: huge ? "Two worlds meet" : say([`${who} finds ${B1}`, "Smoke on a far shore", "Somebody else's beach", "The coast answers"]), text: huge
            ? `${who} of ${A1} followed the birds past the edge of every chart and found a shore with smoke on it. ${cap(B1)} had always supposed themselves alone. Each side counted the other's fingers, and was relieved.`
            : say([`${who} of ${A1} rowed ashore with a mirror, a goat and a prepared speech. ${cap(B1)} listened politely, kept the goat, and asked what else there was.`, `${cap(B1)} saw the sails of ${A1} at dawn and took them for weather. By evening ${who} was teaching the children a rude song.`, `${cap(A1)} had a word for the edge of the world. ${who} landed on it and was offered soup by ${B1}, who had their own word, for the opposite direction.`, `Neither ${A1} nor ${B1} had a language the other could use, so ${who} drew a fish in the sand. A woman on the beach drew a better one.`]) });
          if (huge) contact = e; met.add(pk(x.id, y.id)); metAt.set(pk(x.id, y.id), e); if (!plague && t - lastPlague > 22 && R.chance(0.7)) seedPlague = { at: t + R.int(1, 3), p: b, cause: e, why: `The cough came ashore with ${who}'s crew, who had long ago stopped noticing it.`.replace(/^.*$/, (z) => say([z, `${who}'s crew had brought gifts: beads, a mirror, a fever.`, `Two peoples who had never met had never shared an illness either, until ${who} shook hands.`])) };
        } else {
          const virgin = big && !P.some((q) => q.comp === b.comp && q.core >= 0); // nobody has ever lived there
          take(x, b, 1); b.pop = Math.max(b.pop, 80); const c = cities.length < quota() + 12 ? found(x, b, true) : null, f = recent(x, "famine", 10), A1 = the(x.civ), C1 = c ? c.name : x.civ.lang.placeName("landing:" + t, "coast");
          note(x, "voyage", ev("voyage", x, virgin ? 4 : 2, { force: news, cell: b.site, city: c || undefined, kind: "colony", person: who, cause: f || undefined, title: virgin ? say(["A coast nobody had drawn", `${who} finds the far country`, "Land, where the charts had a monster"]) : say([`Sails to ${C1}`, `${who} does not turn back`, `The boats that stayed`, `${cap(C1)}, across the water`]), text: (virgin
            ? say([`${who} of ${A1} sailed off the last chart and drew a new one: a whole country, with rivers and no roads. They called the first beach ${C1}, and stood on it for some time without speaking.`, `Beyond the last island ${who} found a shore that went on past every guess. ${cap(A1)} built ${C1} where the anchor caught, and wrote home that there was room.`])
            : say([`${who} founded ${C1} for ${A1}, mostly because the ship would not float again.`, `Forty families of ${A1} followed ${who} over the water with seed corn, hens and a bell. The bell was the first thing up at ${C1}.`, `${cap(A1)} had been able to see the place from a hill on clear days for as long as anyone remembered. ${who} was the first to ask why nobody went. They built ${C1} there.`, `${who} steered by the birds, then by the smell of land, then by luck. ${cap(C1)} stands at the spot where the luck ran out.`, `The plan was to fish and go home. ${who} looked at the harbour, the timber and the absence of relatives, and ${C1} was begun that week.`, `${who} had been told there was nothing out there, by people with an interest in ${who} staying. ${cap(A1)} have grown barley at ${C1} ever since.`, `A quarrel over a boundary wall sent ${who} and half a village of ${A1} to sea. The other half waved. At ${C1} they built the wall first.`, `${cap(A1)} drew lots for who would go. ${who} lost, sailed, and wrote back from ${C1} that the lots should be drawn again, as there was room for the winners.`, `They landed in fog and thought ${C1} was an island. ${who} walked inland for nineteen days looking for the other side.`].concat(x.tech > 7.8 ? [`The company that built ${C1} had promised its settlers, all of them ${A1}, a paved street. ${who} laid it personally, one stone a day, out of spite.`, `Steamers from ${A1} put four hundred people and a brass band ashore at ${C1}. ${who} conducted.`] : []))) + (f ? " There had been nothing left at home to eat." : "") }));
        }
      }
    }

    // -- war
    function strength(x) { return Math.pow(x.pop + 50, 0.62) * (1 + 0.28 * x.tech) * (0.45 + x.vigor) * (0.5 + 0.7 * x.stab) * (0.75 + 0.5 * x.civ.traits.warlike) * (x.golden > t ? 1.15 : 1) * (plan && plan.kind === "empire" && plan.x === x ? 5 : 1) / (1 + 0.3 * Math.max(0, wars.filter((w) => w.a === x || w.b === x).length - 1)); }
    function borders() { // civ pairs that touch, with border length
      const m = new Map(); for (const p of P) if (p.owner >= 0) for (const e of p.nb) if (P[e.q].owner >= 0 && P[e.q].owner !== p.owner) { const k = p.owner * 64 + P[e.q].owner; m.set(k, (m.get(k) || 0) + e.len); } return m;
    }
    const frontCell = (a, b) => { for (const p of b.provs) for (const e of p.nb) if (P[e.q].owner === a.id) return p.site; return b.capP.site; };
    const friends = (a, b) => allies.some((l) => l.until > t && ((l.a === a && l.b === b) || (l.a === b && l.b === a)));
    function declare(a, b, o) {
      const g = a.grudge[b.id], f = recent(a, "famine", 6), fa = recent(a, "prophet", 10); let why, cause; o = o || {};
      if (o.why !== undefined) { why = o.why; cause = o.cause; }
      else if (g && g.type === "schism") { cause = g; why = b.origin === g ? say([`In ${nm(a)} they still drew the map as it had been before the parting.`, `${cap(the(b.civ))} had been family once, which made it worse.`, `They still used the same word for “thief”, and used it.`]) : say([`${cap(the(a.civ))} had left once, and meant to make sure of it.`, `${cap(the(a.civ))} had been told since childhood what they were owed.`, `They knew each other's roads, and each other's weak gates.`]); }
      else if (g && g.type === "collapse") { cause = g; why = say([`Both claimed the same inheritance, and there was only one.`, `Each had a copy of the dead empire's seal, and each called the other's a forgery.`]); }
      else if (g) { cause = g; why = say([`${cap(the(a.civ))} had not forgotten the last war. They had a song about it.`, `The peace of the last war had been written by the winners, and read closely by the losers.`, `There were old men in ${nm(a)} who could still name every village on the lost side of the line.`, `The veterans had promised their sons a quieter life. The sons had promised something else.`, `Neither side could now have said what the first war was about. They could say who had been in it.`]); }
      else if (f) { cause = f; why = `${cap(the(a.civ))}'s granaries were empty. ${cap(the(b.civ))}'s were not.`; }
      else if (fa) { cause = fa; why = `They marched singing the new hymns.`; }
      else if (a.log.disc && t - a.log.disc.t < 14) { cause = a.log.disc.e; why = `New tools suggested new uses.`; }
      else why = aside([`It began over a ford, a toll and a mule.`, `The border had been wherever the shepherds said it was, and the shepherds had stopped agreeing.`, `Each side's records say the other began it.`, `Good land lay between them, and patience did not.`, `There had been an insult at a wedding. Nobody now will say what it was, only that it was accurate.`, `${cap(the(a.civ))} had more sons than fields.`, `A map had been drawn in ${nm(a)} with the river on the wrong side.`]);
      const ratio = strength(a) / strength(b), land = b.provs.some((p) => p.nb.some((e) => P[e.q].owner === a.id)); let style = o.style;
      if (!style) { const k = R(); style = !land ? "sea" : k < 0.26 + (a.tech < 3 ? 0.2 : 0) ? "raid" : k < 0.48 && Math.max(ratio, 1 / ratio) < 1.7 ? "grind" : k < 0.68 && biggest(b) ? "siege" : a.tech > 4 && k < 0.76 && targets(a, b, true).length ? "sea" : "campaign"; }
      const dur = o.dur || { raid: R.int(1, 2), campaign: R.int(3, 5), siege: R.int(2, 4), grind: R.int(6, 8), sea: R.int(3, 5) }[style], left = { raid: 0, campaign: 1, siege: 1, grind: 2, sea: 1 }[style];
      const w = { id: allWars.length, a, b, t0: t, dur, style, clashes: left, ga: 0, gb: 0, wa: 0, wb: 0, nb: b.provs.length, na: a.provs.length, battles: [], fronts: [], end: null, winner: null, goal: null, grudge: g };
      const front = land || style !== "sea" ? frontCell(a, b) : (targets(a, b, true)[0] || [0, { site: b.capP.site }])[1].site;
      w.e = o.event || ev("war", a, o.weight || (style === "raid" ? 2 : a.provs.length + b.provs.length > 45 || style === "grind" ? 3 : 2), { other: b, force: true, why, cause, cell: front, title: o.title, text: o.text }); w.e._war = w; w.name = (o.title || (o.event && o.event._title) || "").replace(/ is drawn$/, "");
      wars.push(w); allWars.push(w); a.lastWar = b.lastWar = t; note(a, "war", w.e); note(b, "war", w.e); nameWar(w, front);
      if (!o.called) for (const l of allies) if (l.until > t && (l.a === b || l.b === b)) { // a treaty is called in
        const c = l.a === b ? l.b : l.a; if (!c.alive || c === a || friends(c, a) || !targets(c, a).length || wars.some((q) => (q.a === c && q.b === a) || (q.a === a && q.b === c))) continue;
        declare(c, a, { called: true, why: `${cap(the(c.civ))} had signed a paper with ${the(b.civ)}, and to general surprise they kept it.`, cause: l.e });
      }
      return w;
    }
    const far = (a, b) => (a.farTo === b && a.farBy > t) || (b.farTo === a && b.farBy > t); // a war that was asked for may be carried across half the world
    function targets(a, b, bySea) {
      const o = []; if (!bySea) for (const q of b.provs) {
        let kin = 0, bar = 0; for (const e of q.nb) if (P[e.q].owner === a.id) { kin += e.len; bar += e.bar * e.len; }
        if (kin) o.push([kin * 0.12 - bar / kin * 0.9 - q.rough * 0.5 + q.prod / q.cells.length + (q.core === a.id ? 0.5 : 0) + (q.city ? 0.15 : 0) + R() * 0.7, q]);
      }
      if (!o.length && a.tech >= 3.5) for (const p of a.provs) if (p.ocean) for (const l of p.links) { if (l.d > 6 + a.tech * 3) break; if (P[l.q].owner === b.id && P[l.q].ocean) o.push([1 - l.d * 0.05 + (P[l.q].city ? 0.4 : 0) + R(), P[l.q]]); }
      if (!o.length && far(a, b)) { const comps = new Set(a.provs.map((p) => p.comp)), ships = a.tech >= 2.5 && a.provs.some((p) => p.ocean); for (const q of b.provs) if (comps.has(q.comp) || (ships && q.ocean)) o.push([dot(q.c, a.capP.c) * 6 + (comps.has(q.comp) ? 0.5 : 0) + R() * 0.3, q]); }
      return o.sort((x, y) => y[0] - x[0] || x[1].id - y[1].id);
    }
    // Roads for armies. A search spreads from the battlefield until it meets a city of the people who are marching.
    const mark = new Int32Array(n * 3).fill(-1), back = new Int32Array(n * 3); let stamp = 0;
    function roads(dest, x, bySea, count, only) { // -> [{path, city}], each path from the city to dest
      const home = only || new Map(); if (!only) for (const p of x.provs) if (p.city && p.city.cell !== dest && older(p.city)) home.set(p.city.cell, p.city);
      if (!only && !home.size) for (const p of x.provs) if (p.site !== dest) home.set(p.site, null); // a people without towns musters at its hearths
      stamp++; const sea = (i) => world.elev[i] < 0, s0 = dest * 3 + (bySea && sea(dest) ? 1 : 0); let f = [s0]; mark[s0] = stamp; back[s0] = -1; const out = [];
      for (let d = 0; f.length && d < (only ? 900 : x.farBy > t || (x.farOf > t) ? 240 : bySea ? 110 : 60) && out.length < count; d++) {
        const g = []; for (const st of f) { const i = (st / 3) | 0, ph = st % 3; for (let q = 0; q < 6; q++) {
          const j = nbr[6 * i + q]; if (j < 0) continue; let nx; if (!bySea) { if (sea(j)) continue; nx = 0; } else if (sea(j)) { if (ph === 2) continue; nx = 1; } else nx = ph === 0 ? 0 : 2; // ashore, afloat, ashore again
          const k = j * 3 + nx; if (mark[k] === stamp) continue; mark[k] = stamp; back[k] = st; g.push(k);
          if ((!bySea || nx === 2) && home.has(j) && out.length < count) { const path = []; for (let c = k; c >= 0; c = back[c]) path.push((c / 3) | 0); out.push({ path: Int32Array.from(path), from: j }); home.delete(j); }
        } } f = g;
      } return out;
    }
    function trek(from, to, bySea) { for (const s of [bySea, !bySea]) { const r = roads(to, null, s, 1, new Map([[from, null]])); if (r.length) return r[0].path; } return Int32Array.of(from, to); }
    function march(w, x, b, bySea, count, until) {
      if (live) {
        const q = P[G.prov[b.cell]], home = x.provs.filter((p) => p !== q && p.city && older(p.city)), l = home.length ? home : x.provs.filter((p) => p !== q), D = landD(q), sd = q.ocean && G.seaD[q.id], best = (s) => l.map((p) => [s ? (sd && p.ocean ? sd[p.id] : 255) : D[p.id], p]).filter((v) => v[0] < (s ? 255 : 99)).sort((u, v) => u[0] - v[0] || u[1].id - v[1].id).slice(0, count);
        let r = best(bySea), sea1 = bySea; if (!r.length) { r = best(!bySea); sea1 = !bySea; }
        r.forEach(([d, p], i) => { const from = p.city ? p.city.cell : p.site, m = { id: marchId++, war: w.id, civ: x.id, from, to: b.cell, dep: Math.max(w.t0 * STEP + 0.5, floorDep, b.year - clamp(3 + d * (sea1 ? 0.35 : 1.1), 5, 14)), arr: b.year, until, size: clamp(b.size - i, 1, 5), kind: sea1 ? "sea" : "land" }; let path = null; Object.defineProperty(m, "path", { get: () => path || (path = trek(from, b.cell, sea1)) }); marches.push(m); }); return r.length;
      }
      let r = roads(b.cell, x, bySea, count), kind = bySea ? "sea" : "land"; if (!r.length) { r = roads(b.cell, x, !bySea, count); kind = bySea ? "land" : "sea"; }
      r.forEach((q, i) => { const dep = Math.max(w.t0 * STEP + 0.5, floorDep, b.year - clamp(3 + q.path.length * 0.35, 5, 14)); marches.push({ id: live ? marchId++ : marches.length, war: w.id, civ: x.id, from: q.from, to: b.cell, dep, arr: b.year, until, size: clamp(b.size - i, 1, 5), kind, path: q.path }); }); return r.length;
    }
    const bulk = (w) => clamp(Math.round(Math.log10(w.a.pop + w.b.pop + 10) - 2.6 + (w.style === "raid" ? -1 : w.style === "grind" ? 0.6 : 0) + R.range(-0.5, 0.7)), 1, 5);
    function odds(w, x, y, q) { const sx = strength(x), sy = strength(y); let p = sx / (sx + sy); if (w.style === "grind") p = lerp(p, 0.45, 0.6); return clamp(p + 0.06 - (q && q.city ? 0.08 : 0) - (q ? q.rough * 0.12 : 0), 0.14, 0.92); }
    function clash(w, late) { // armies meet in the open; nobody's border moves
      const { a, b } = w, x = R.chance(0.6) ? a : b, y = x === a ? b : a, bySea = w.style === "sea", tg = targets(x, y, bySea)[0] || targets(y, x, bySea)[0] || [0, y.capP]; let cell = tg[1].site;
      if (bySea) { const r = roads(cell, x, true, 1)[0]; if (r) { const wet = Array.from(r.path).filter((i) => world.elev[i] < 0); if (wet.length) cell = wet[wet.length >> 1]; } }
      else { const edge = tg[1].cells.filter((i) => { for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j >= 0 && (own[j] === x.id || own[j] === y.id) && own[j] !== own[i]) return true; } return false; }); if (edge.length) cell = R.pick(edge); }
      const p = odds(w, x, y), k = R(), win = k < p * 0.8 ? x : k < 0.8 ? y : null, B = { year: t * STEP - (late ? R.int(2, 3) : R.int(5, 6)), cell, winner: win ? win.id : null, size: bulk(w), city: null, kind: world.elev[cell] < 0 ? "sea" : "field", attacker: x.id, taken: null, tick: t };
      march(w, x, B, bySea, 1, B.year + 1.5); march(w, y, B, bySea, 1, B.year + 1.5); w.battles.push(B); if (win) w[win === a ? "wa" : "wb"]++; a.pop *= 0.995;
    }
    const older = (c) => c.pub.founded < yr() - 9, held = (q, y) => q.since !== t && q.hit !== t && own[q.city ? q.city.cell : q.site] === y.id && (!q.city || older(q.city)); // the defender must really be there
    function assault(w) { // a push into the other's country, decided at the turn of the decade, when the land changes hands
      const { a, b } = w, first = !w.battles.some((q) => q.kind !== "field" && q.kind !== "sea"), x = first || R.chance(0.35 + 0.5 * strength(a) / (strength(a) + strength(b)) + (w.style === "raid" ? 0.3 : 0)) ? a : b, y = x === a ? b : a;
      let q = null, bySea = w.style === "sea"; if (w.goal && w.goal.owner === y.id) q = w.goal; else { let tg = targets(x, y, bySea); if (!tg.length) tg = targets(x, y); if (w.style === "siege" || w.style === "sea") { const c = tg.find((z) => z[1].city); if (c) tg = [c]; } tg = tg.filter((z) => held(z[1], y)); if (tg.length) q = tg[0][1]; } if (!q || !held(q, y)) return false;
      if (!bySea && !q.nb.some((e) => P[e.q].owner === x.id) && !(far(x, y) && x.provs.some((p) => p.comp === q.comp))) bySea = true;
      q.hit = t; const c = q.city, tried = w.battles.filter((z) => c && z.city === c.id).length, win = R.chance(odds(w, x, y, q) + tried * 0.08), end = t * STEP, B = { year: end - R.int(1, 4), cell: c ? c.cell : q.site, winner: win ? x.id : y.id, size: bulk(w), city: c ? c.id : null, kind: c ? "siege" : bySea ? "landing" : "storm", attacker: x.id, taken: win ? x.id : null, tick: t };
      const n0 = march(w, x, B, bySea, B.size >= 4 ? 2 : 1, end + (win ? 1.5 : 0.4)); if (!n0) return false; if (!c || R.chance(0.35)) march(w, y, B, false, 1, B.year + (win ? 0.6 : 1.5)); w.battles.push(B); w[(win ? x : y) === a ? "wa" : "wb"]++;
      if (c) { c.sieges.push([B.year, end]); c.walled = c.walled || x.tech > 1.5; c.pop *= win ? R.range(0.45, 0.7) : R.range(0.7, 0.88); q.pop *= win ? 0.78 : 0.88; if (win) c.fires.push([end, end + R.int(4, 9)]); } else q.pop *= 0.9;
      if (!win) { if (c && !w.held && (c === biggest(y) || tried || c.tier > 2) && B.size > 1) { w.held = true; w.goal = w.style === "siege" ? q : null; ev("war", y, 2, { force: R.chance(0.55), other: x, city: c, kind: "siege", cause: w.e, war: w, title: say([`${c.name} holds`, `The siege that failed at ${c.name}`, `${the(x.civ)} go home from ${c.name}`]), text: say([`${cap(the(x.civ))} sat outside ${c.name} for two winters. ${cap(the(y.civ))} inside ate the horses, then the harness, and were still there in the spring, which was the point.`, `The ladders were a hand too short. ${cap(the(y.civ))} have one of them in the council house at ${c.name}, and visitors are asked to measure it.`, `The army of ${the(x.civ)} dug under the wall of ${c.name} and came up in a flooded cellar. ${cap(the(y.civ))} had been listening to them dig since midwinter, and had opened a drain.`, `On the last night ${the(x.civ)} left their fires burning outside ${c.name} and went home in the dark. ${cap(the(y.civ))} did not open the gate for three days, in case it was a trick.`]) }); } else if (w.style === "siege" && c) w.goal = q; return true; }
      const top = biggest(y), wasCap = y.capP === q; w.goal = null; take(x, q, 1); q.dev = Math.min(0.9, q.dev + 0.25); w[x === a ? "ga" : "gb"]++;
      const more = w.style === "raid" || w.style === "grind" ? 0 : Math.min(4, Math.round(y.provs.length * R.range(0.04, 0.16))); let near = [q];
      for (let i = 0; i < more && y.provs.length > 1; i++) { const e = near.flatMap((p) => p.nb).map((e) => P[e.q]).find((p) => p.owner === y.id && p !== y.capP && !p.city && p.hit !== t); if (!e) break; take(x, e, 2); near.push(e); e.dev = Math.min(0.8, e.dev + 0.12); w[x === a ? "ga" : "gb"]++; }
      const small = y.provs.length <= Math.max(1, (y === b ? w.nb : w.na) * (y.capP.owner !== y.id ? 0.35 : 0.12)); if (!y.provs.length || (small && w.style !== "raid")) { annex(x, y, w); return true; }
      if (c && R.chance(0.04) && !w.burnt && !(plan && plan.kind === "empire")) { w.burnt = true; ruin(c); if (!c.alive) y.grudge[x.id] = ev("conquest", x, 3, { other: y, city: c, kind: "burned", cause: w.e, war: w, title: `The burning of ${c.name}`, text: say([`${cap(the(x.civ))} took ${c.name} on the ${W.pick(["third", "ninth", "fortieth"])} day and could not agree what to do with it, so they burned it. Both peoples tell the story. In neither version was it their idea.`, `${c.name} burned for six days. ${cap(the(x.civ))} had ordered that the library be spared, and it was, and stood alone in a field for years with nobody to lend to.`, `A lamp was knocked over in ${c.name} during the looting. By morning there was no ${c.name}, and the army of ${the(x.civ)} stood about on the hill, holding candlesticks.`]) }); }
      else if (c && (wasCap || c === top || R.chance(0.3))) { const e = ev("conquest", x, wasCap ? 3 : 2, { other: y, city: c, cause: w.e, war: w, why: wasCap ? aside([`The court of ${the(y.civ)} left by the kitchen gate and set up again elsewhere.`, `${cap(the(y.civ))} moved their capital, and with it the good chairs.`, `It had been the capital of ${the(y.civ)}, who went on dating their letters from there.`, `${cap(the(y.civ))} fought on from a smaller city with a worse view.`, `The archive of ${the(y.civ)} got out in eleven wagons. The treasury did not.`]) : "" }); if (e) y.grudge[x.id] = e; }
      moveCap(y); return true;
    }
    function fight() {
      for (const w of wars.slice()) {
        if (w.end !== null || w.t0 === t) continue; const { a, b } = w, age = t - w.t0;
        if (age === 1 || (w.clashes > 0 && w.battles.length < 6 && R.chance(0.45))) { clash(w); if (age > 1) w.clashes--; }
        const must = age === 1 || w.battles.length < 2, room1 = w.battles.length < 8; let ok = true; if (room1 && (must || R.chance(w.style === "grind" ? 0.7 : 0.85))) { ok = assault(w); if (w.end === null && !ok && w.battles.length < 2) clash(w, true); } if (w.end !== null) continue;
        if (age >= w.dur || age >= 8 || !ok || (w.style !== "grind" && !w.keep && a.exh + b.exh > 1.6 && age > 1)) endWar(w);
      }
    }
    function closeWar(w, winner) { if (w.end !== null) return; w.end = t; w.winner = winner || null; const i = wars.indexOf(w); if (i >= 0) wars.splice(i, 1); }
    const victor = (w) => { const net = w.ga - w.gb, k = w.wa - w.wb; return net > 0 ? w.a : net < 0 ? w.b : k >= 2 ? w.a : k <= -2 ? w.b : null; };
    function endWar(w) {
      const { a, b } = w, v = victor(w), net = Math.abs(w.ga - w.gb), win = v || a, lose = win === a ? b : a; closeWar(w, v); truce.set(pk(a.id, b.id), t + R.int(7, 24)); if (net > 1) lose.grudge[win.id] = w.e;
      const e = ev("peace", win, 2, { other: lose, cause: w.e, war: w, cell: frontCell(a, b), force: w.e.weight > 2, why: net >= 2 ? say([`${cap(the(lose.civ))} gave up ${W.pick(["the better valleys", "the old border country", "more than the map could hide"])}.`, `${cap(the(win.civ))} kept what they had taken, and called it ancient.`, `The new border stones were carved with an old date.`, `${cap(the(lose.civ))} signed, went home, and began teaching the children a different map.`]) : net ? "" : aside([`After ${words(Math.max(1, t - w.t0) * STEP)} years the border had moved by about one orchard.`, `Nobody won, though both capitals held parades.`, `The soldiers went home by the same road, some of them together.`]) }); if (net > 2) note(lose, "warlost", e || w.e); return e;
    }
    function annex(x, y, w, o) {
      const c = capCity(y) || biggest(y), big = w ? Math.max(w.nb, w.na) : y.provs.length;
      const e = ev("conquest", x, big > 24 || alive().length <= 2 ? 4 : 3, Object.assign({ other: y, city: c || undefined, kind: "annexed", cell: y.capP.site, cause: w ? w.e : undefined, war: w || undefined, why: say([`${cap(the(y.civ))} kept their songs and lost their taxes.`, `Within three generations the children of ${the(y.civ)} swore in the conqueror's tongue, and prayed in their own.`, `${cap(the(x.civ))} now held more land than anyone in ${nm(x)} could ride across.`]) }, o));
      if (w) { w.ga += x === w.a ? y.provs.length : 0; closeWar(w, x); }
      y.provs.slice().forEach((p) => take(x, p, 1)); die(y); x.exh += 0.1; note(x, ext(x) > 0.9 ? "overreach" : "won", e); return e;
    }
    function quarrels() {
      const st = plan && plan.kind === "standoff"; if (peaceAll || night_() || t > 994 || (plan && plan.at && plan.kind !== "empire" && t >= plan.at - 1 && !(plan.kind === "standoff" && t > plan.at)) || (st && wars.length > 1)) return; const m = borders(), ties = new Map(), tie = (x) => ties.set(x, (ties.get(x) || 0) + 1), full = (x) => (ties.get(x) || 0) >= (x.provs.length > 13 ? 2 : 1); for (const k of m.keys()) met.add(pk(k >> 6, k & 63)); wars.forEach((w) => { tie(w.a); tie(w.b); });
      for (const [k, len] of [...m.entries()].sort((a, b) => a[0] - b[0])) {
        const a = X[k >> 6], b = X[k & 63]; if (ties.has(a) && !(plan && plan.kind === "empire") || full(a) || full(b) || !biggest(a) || wars.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a)) || (truce.get(pk(a.id, b.id)) || 0) > t || a.tech < 1.2 || a.lastWar > t - 6 || (b.lastWar > t - 4 && !ties.has(b))) continue;
        const ratio = strength(a) / strength(b); if (ratio < 0.7 || (st && !(plan.xs.includes(a) && !plan.xs.includes(b)))) continue;
        let pr = 0.011 * (0.25 + 1.5 * a.civ.traits.warlike) * clamp(ratio, 0.7, 2.2) * clamp(len / 14, 0.4, 1.8) * (a.grudge[b.id] ? 1.7 : 1) * (recent(a, "famine", 6) ? 2.2 : 1) * (0.6 + 0.6 * a.stab) * (ext(a) > 1.2 ? 0.5 : 1) * (metAt.has(k) ? 0.8 : 1) * (ties.has(b) ? 1.8 : 1) * (a.hot > t ? a.hotBy : 1) * (friends(a, b) ? 0 : 1) * (t > 250 ? clamp(1 + (0.055 * (t - 250) - allWars.length) * 0.08, 0.7, 3) : 1); // a world too quiet for too long grows restless
        if (plan && plan.kind === "empire") pr *= a === plan.x ? 9 : b === plan.x ? 0 : 1; if (st) pr *= 6;
        if (R.chance(pr)) { declare(a, b); tie(a); tie(b); }
      }
      if (t % 2 === 0 && !st) for (const a of alive()) { // and across the water
        if (a.tech < 3.8 || ties.has(a) || a.lastWar > t - 12 || !biggest(a) || !R.chance(0.006 * (0.3 + a.civ.traits.seafaring + a.civ.traits.warlike))) continue; const b = alive().filter((q) => q !== a && !full(q) && met.has(pk(a.id, q.id)) && (truce.get(pk(a.id, q.id)) || 0) <= t && !m.has(a.id * 64 + q.id) && strength(a) > 0.75 * strength(q) && targets(a, q, true).length)[0]; if (b) { declare(a, b, { style: "sea" }); tie(a); tie(b); }
      }
    }

    // -- plague, hunger, fire and water
    function startPlague(p, cause, why, o) {
      const x = X[p.owner]; if (!x) return null; lastPlague = t; o = o || {};
      const e = ev("plague", x, o.weight || 3, Object.assign({ city: p.city || undefined, cell: p.site, cause, why }, o)); plague = { e, from: p.city ? p.city.name : `the country of ${the(x.civ)}`, sick: new Set(), front: [p], t0: t, hit: new Set([x.id]), kill: o.kill || R.range(0.16, 0.34) }; note(x, "plague", e); return e;
    }
    function sicken() {
      if (seedPlague && seedPlague.at <= t) { const s = seedPlague; seedPlague = null; if (!plague) startPlague(s.p, s.cause, s.why); }
      if (!plague) {
        if ((plan && plan.calm) || night_() || t < 200 || t - lastPlague < 50 || routes.length < 5) return;
        if (!R.chance(0.004 + routes.length * 0.0007 + (lastBoom && t - lastBoom.t < 12 ? 0.05 : 0))) return;
        const hubs = cities.filter((c) => c.alive && c.deg > 1 && c.p.owner >= 0).sort((a, b) => b.deg - a.deg || b.pop - a.pop); if (!hubs.length) return; const c = hubs[R.int(0, Math.min(3, hubs.length - 1))], bm = lastBoom && t - lastBoom.t < 30 ? lastBoom : null;
        startPlague(c.p, bm ? bm.e : recent(X[c.p.owner], "trade", 60) || undefined, bm ? say([`It came to ${c.name} by the same roads as the silver.`, `Everything passed through ${bm.c.name}, and so did this.`, `The markets of ${bm.c.name} had drawn in the whole world, and the world had fleas.`]) : say([`It travelled in the holds and saddlebags that had made ${c.name} rich.`, `The gatekeepers of ${c.name} noted the merchants, the cargo and, in smaller writing, the rats.`])); return;
      }
      const pg = plague, next = [], road = new Map(), link = (a, b) => { if (!road.has(a)) road.set(a, []); road.get(a).push(b); }; for (const r of routes) { const a = cities[r.a].p.id, b = cities[r.b].p.id; link(a, b); link(b, a); }
      for (const p of pg.front) {
        if (pg.sick.has(p.id)) continue; pg.sick.add(p.id); p.pop *= 1 - pg.kill; if (p.city) p.city.pop *= 1 - pg.kill * 1.3; const x = p.owner >= 0 ? X[p.owner] : null;
        if (x) { x.stab = Math.max(0, x.stab - 1.1 * pg.kill / Math.max(4, x.provs.length)); if (!pg.hit.has(x.id)) { pg.hit.add(x.id); const o = X[pg.e.civ], e = ev("plague", x, 2, { force: pg.hit.size < 4, kind: "spread", other: o.alive && o !== x ? o : undefined, city: p.city || undefined, cell: p.site, cause: pg.e, why: say([`It had followed the traders out of ${pg.from}.`, `The sickness had a head start on the warning.`, `It arrived in the same season as the news of it.`, `They had closed the gates, but not the kitchens, and somebody had to eat.`, `The letters of condolence carried it a little further.`]) }); note(x, "plague", e || pg.e); } }
        for (const q of road.get(p.id) || []) if (!pg.sick.has(q) && R.chance(0.7)) next.push(P[q]);
        for (const e of p.nb) if (!pg.sick.has(e.q) && P[e.q].owner >= 0 && R.chance(0.3)) next.push(P[e.q]);
      }
      pg.front = next; if (!next.length || t - pg.t0 > 11) { plague = null; lastPlague = t; }
    }
    function hunger() {
      if (plan && (plan.calm || plan.dead)) return;
      for (const x of alive()) {
        const a = ashEv && t - ashEv.t < 9 ? ashEv : null; if (x.tech < 0.9 || (x.lastFam || -99) > t - 40 || !R.chance(0.0022 * (x.tech > 8 ? 0.5 : 1) + (a ? 0.1 : 0) + (ext(x) > 1.2 ? 0.004 : 0) + x.exh * 0.006)) continue; x.lastFam = t;
        const w = wars.find((w) => w.a === x || w.b === x), dry = a && a.e.kind === "drought";
        const e = ev("famine", x, a || x.provs.length > 20 ? 3 : 2, { force: true, cell: x.capP.site, city: biggest(x) || undefined, cause: a ? a.e : w ? w.e : undefined, why: dry ? "The drought had been somebody else's trouble until the river ran low." : a ? say(["The sky had been the colour of slate since the mountain, and nothing would ripen under it.", "Three summers in a row did not come.", "Lamps were lit at noon that year, and the bees stayed home.", "The ash was swept off the seedlings each morning, by hand, and each morning it was back."]) : w ? say(["The armies had eaten the seed corn.", "Farms cannot be ploughed by people who are standing on a wall."]) : aside(["The rains came late, then all at once.", "A grey rust took the wheat in one warm week.", "The fields nearest the city had been asked for one harvest too many."]) }); note(x, "famine", e);
        for (const p of x.provs) p.pop *= R.range(0.7, 0.9); x.stab -= 0.17;
      }
    }
    const DIS = {
      volcano: (c) => [`The mountain above ${c} opens`, `It had smoked for as long as anyone remembered and was considered good company. Then it took the valley, the vineyards and the light for three years.`],
      flood: (c) => [`The river takes ${c}`, `The river rose past the marks that grandfathers had cut in the wall, and then past the wall. When it left, the fields were deep, black and richer than ever, and had no owners.`],
      quake: (c) => [`${c} shakes`, `It lasted as long as it takes to say a short prayer, which many did. The new quarter fell. The old one, built by people who remembered the last time, did not.`],
      storm: (c, x) => [`The sea comes into ${c}`, `A storm came in on a spring tide and left fishing boats in the orchard. ${cap(the(x.civ))} moved the harbour uphill and called that a harbour.`],
      drought: (c) => [`Seven dry years around ${c}`, `The wells went first, then the cattle, then the courtesies. People began to walk toward wherever the clouds seemed to be going.`],
      star: (c, x) => [`A stone from the sky near ${c}`, `A second sun crossed the sky at noon and came down beyond the hills. For a generation, ${the(x.civ)} made excellent knives from it.`]
    };
    const toldDis = {}, DRY = [(p) => `Dust came in under the doors of ${p} and was swept out again every morning for nine years. A rain dance was held, then a rain lawsuit.`, (p) => `The lake shrank until it gave back a village that the grandparents of ${p} had drowned to make it. The village looked quite well.`, (p) => `${cap(p)} dug their wells deeper, and then their graves. In the sixth year it rained on a funeral, and everyone danced.`, (p) => `The river stopped one afternoon, like a clock. ${cap(p)} walked about on the bed of it, finding their own lost spoons.`];
    const BARE = { volcano: "A mountain opens", flood: "The great flood", quake: "The ground moves", storm: "The sea comes inland", drought: "The dry years", star: "A stone from the sky" };
    function disasters(force) {
      if (!force && (!R.chance(0.02) || t < 60)) return; const at = P.filter((p) => p.owner >= 0 && (p.city || p.pop > 300)); if (!at.length) return; const p = R.pick(at), x = X[p.owner];
      const k = []; if (p.hill) k.push("volcano", "quake"); if (p.river > 0.3) k.push("flood", "flood"); if (p.ocean > 2) k.push("storm"); if ([6, 7, 8].includes(p.biome)) k.push("drought"); if (!k.length) k.push("quake"); if (R.chance(0.04)) k.splice(0, 9, "star"); let kind = R.pick(k); if (x.lastDis && x.lastDis.kind === kind && t - x.lastDis.t < 150) return;
      const c = p.city, [title, text] = DIS[kind](c ? c.name : "", x), fresh = !toldDis[kind], dry = toldDis.drought || 0, e = ev("disaster", x, kind === "volcano" ? 3 : R.chance(0.4) ? 2 : 1, { kind, city: c || undefined, cell: p.site, title: c ? title : BARE[kind], text: fresh ? text : kind === "drought" ? DRY[dry % DRY.length](the(x.civ)) : undefined }); if (e) toldDis[kind] = (toldDis[kind] || 0) + 1; if (!e) return; x.lastDis = { t, kind, e };
      p.pop *= 0.75; p.dev = Math.min(0.9, p.dev + 0.4); for (const q of p.nb) { P[q.q].dev = Math.min(0.8, P[q.q].dev + 0.2); P[q.q].pop *= 0.92; } if (c) c.pop *= 0.65; x.stab -= 0.05;
      if (kind === "volcano") { ash = Math.max(ash, 0.32); ashEv = { t, e }; } if (kind === "drought") ashEv = { t: t - 6, e };
    }
    function spirit() { // prophets, wonders, golden ages
      const dk = night_();
      for (const x of alive()) {
        const tr = x.civ.traits, hurt = recent(x, "plague", 8) || recent(x, "famine", 8) || (x.lastDis && t - x.lastDis.t < 8 ? x.lastDis.e : null) || recent(x, "warlost", 8);
        if (x.tech > 1 && (x.lastPro || -99) < t - 70 && R.chance(0.0025 * (0.3 + 1.6 * tr.devout) * (hurt ? 5 : 1) * (dk ? 0.8 : 1))) {
          const who = person(x, "prophet"), far = x.provs[R.int(0, x.provs.length - 1)], c = far.city || biggest(x);
          const e = ev("prophet", x, hurt && x.provs.length > 14 ? 3 : 2, { force: !!hurt && !dk, city: c || undefined, cell: far.site, cause: hurt || undefined, person: who, why: hurt ? say([`People who have buried enough will listen to anyone who sounds certain.`, `Grief had left a great deal of room.`, `The old prayers had been tried, and there were the graves to prove it.`, `It helped that nobody else had an explanation.`]) : "" });
          if (e) { x.lastPro = t; note(x, "prophet", e); if (x.stab > 0.6 || R.chance(0.35)) { x.stab = Math.min(1, x.stab + 0.12); x.vigor = Math.min(1, x.vigor + 0.35); } else { x.stab -= 0.12; x.split = { at: t + R.int(4, 12), e, who }; } }
        }
        if (x.split && x.split.at <= t && !justBegun(x)) { const s = x.split; x.split = null; if (!dk && !(plan && (plan.calm || plan.dead))) schism(x, { cause: s.e, told: (y) => say([`Those who followed ${s.who} would no longer eat at the same table as those who did not. First it was separate tables, then separate wells. The followers took the name of ${the(y.civ)} and left ${the(x.civ)} the furniture.`, `${s.who} had been dead for years by then, and so could not be asked. Half of ${the(x.civ)} remembered the teaching one way and half the other, and the second half became ${the(y.civ)}.`, `It came down to one sentence of ${s.who}'s, and where the pause went. ${cap(the(y.civ))} have the pause early. ${cap(the(x.civ))} have it late, and will tell you so.`]) }); }
        if (dk || (plan && plan.dead)) continue;
        if (x.golden && x.golden === t) x.vigor = Math.max(0.3, x.vigor - 0.2);
        const c = biggest(x); if (!c) continue;
        if (x.golden <= t && t > 170 && x.stab > 0.68 && (x.lastGold || -99) < t - 95 && x.tech > 1.8 && ext(x) < 1.1) {
          let deg = 0; for (const p of x.provs) if (p.city) deg += p.city.deg; if (deg >= 2 && R.chance(0.002 + 0.0009 * Math.min(8, deg))) {
            const won = recent(x, "won", 20), sil = recent(x, "trade", 30), dc = x.log.disc && t - x.log.disc.t < 25 ? x.log.disc.e : null; x.lastGold = x.golden = t + R.int(8, 20); x.stab = Math.min(1, x.stab + 0.1);
            note(x, "golden", ev("golden", x, x.provs.length > 18 ? 4 : 3, { city: c, cause: dc || won || sil || undefined, why: dc ? say(["What they had learned was finally paying for itself.", "A generation had grown up with the new thing, and knew what it was for."]) : won ? say(["The wars were over, and the soldiers had learned masonry.", "There was nobody left nearby to be afraid of, which is restful."]) : sil ? say([`Other people's silver had been arriving for a generation.`, `The roads brought in more than they took out, and kept doing it.`]) : "" }));
          }
        }
        if (R.chance(x.golden > t ? 0.05 : 0.0016 * (0.5 + tr.devout + tr.inventive)) && (x.lastWon || -99) < t - 25 && x.tech > 1.3 && (c.wonder = !!ev("wonder", x, x.golden > t && x.provs.length > 16 ? 3 : 2, { force: x.golden > t, city: c, cause: x.golden > t ? recent(x, "golden", 25) || undefined : undefined }) || c.wonder)) { x.lastWon = t; x.stab += 0.04; }
      }
    }
    const justBegun = (x) => wars.some((w) => w.t0 === t && (w.a === x || w.b === x));
    function crises() {
      if (night_() || t > 994 || (plan && (plan.calm || plan.dead))) return; const need = civs.length < 2 + 24 * t / T;
      if (civs.length < 1 + 20 * t / T && !(plan && plan.kind === "empire") && R.chance(0.04)) { // a world with too few names in it soon grows another
        const big = alive().sort((a, b) => b.provs.length - a.provs.length)[0]; if (big.provs.length > 9 && t - big.civ.born / STEP > 22) schism(big, whyPart(big)); else if (alive().length < 7) arise({ ruins: true, size: 2 });
      }
      for (const x of alive()) {
        const age = t - x.civ.born / STEP, size = x.provs.length; if (age < 22 || justBegun(x) || (plan && plan.kind === "empire" && (x === plan.x || t > 950))) continue;
        if (x.tech > 3.5 && x.provs.filter((p) => p.comp !== x.capP.comp && t - p.since > 25).length >= 3 && R.chance(0.012 * (need ? 2.5 : 1))) { schism(x); continue; }
        if (x.stab < 0.42) { if (R.chance((0.42 - x.stab) * 0.35 + 0.01)) { if (size >= 8 && room(1) && R.chance(need ? 0.7 : 0.5)) schism(x, whyPart(x)); else if (x.stab < 0.3 || R.chance(0.5)) { if (alive().length > 3) collapse(x); else x.stab = 0.5; } else { x.stab = 0.62; x.vigor = Math.min(1, x.vigor + 0.3); } } }
        else if (R.chance(0.0035 * clamp((age - 110) / 150, 0, 1.5)) && alive().length > 3) collapse(x); else if (need && size > 14 && R.chance(0.004)) schism(x, whyPart(x));
      }
    }

    // -- the dark
    function strain() { let e = 0, m = 0, tot = 0; for (const x of alive()) { e += Math.max(0, ext(x) - 0.75) * x.provs.length; tot += x.provs.length; m = Math.max(m, x.provs.length); } tot = tot || 1; return routes.length / 60 * 0.4 + e / tot * 0.5 + m / tot * 0.4 + wars.length * 0.07 + ash * 0.6; }
    function fallNight(final) {
      const a = alive().sort((p, q) => q.provs.length - p.provs.length), big = a[0], share = big.provs.length / a.reduce((s, x) => s + x.provs.length, 0), used = darks.map((d) => d.kind), hills = P.filter((q) => q.hill && q.owner >= 0).sort((q, r) => r.rough - q.rough || q.id - r.id);
      const hub = cities.filter((c) => c.alive && c.p.owner >= 0).sort((p, q) => q.deg - p.deg || q.pop - p.pop)[0], L = lead();
      const score = { plague: hub ? routes.length / 70 + (lastBoom && t - lastBoom.t < 40 ? 0.4 : 0) : -9, ash: hills.length ? 0.6 + ash * 3 : -9, overreach: share * 2.2 + Math.max(0, ext(big) - 1), drought: 0.55, war: a[1] ? wars.length * 0.45 + (final ? 2.2 : 0) + (L > 8 ? 0.6 : 0) : -9 };
      let kind = "drought", bs = -9; for (const k in score) { const s = score[k] + R() * 0.9 - (used.includes(k) ? 2 : 0); if (s > bs) { bs = s; kind = k; } }
      const wise = (x) => x.civ.traits.devout + x.civ.traits.inventive - x.provs.length * 0.03, kp = a.slice().sort((p, q) => wise(q) - wise(p)).find((x) => x !== big) || a[0];
      const D = { t0: t, kind, len: final ? 99 : R.int(24, 42), keeper: final ? -1 : kp.id, floor: Math.max(1.6, L - R.range(1.9, 2.8)), over: false, final, back: {}, falls: new Map() }; let e; plague = null;
      if (kind === "plague") { const c = lastBoom && t - lastBoom.t < 80 && lastBoom.c.alive && lastBoom.c.p.owner >= 0 ? lastBoom.c : hub; e = startPlague(c.p, lastBoom && t - lastBoom.t < 80 ? lastBoom.e : undefined, "", { weight: 5, kind: "dark", kill: 0.45, title: say(["The Grey Year", "The Great Dying", "The year without bells"]), text: `It began in ${c.name}, where all the roads met. ${cap(words(routes.length))} trade routes had taken centuries to build, and the sickness walked every one of them in a decade. Within a lifetime most of the names in every census were crossed out, and then there was no census.` }); a.forEach((q) => { plague.hit.add(q.id); note(q, "plague", e); }); }
      else if (kind === "ash") { const p = hills[0], x = X[p.owner]; e = ev("disaster", x, 5, { cell: p.site, kind: "volcano", title: say(["The mountain that ate the sun", "Three years without a summer"]), text: `A mountain in the country of ${the(x.civ)} tore itself open, and the ash went around the world. Snow fell at midsummer on fields that had never seen it. Harvests failed everywhere at once, which is the one thing that trade cannot mend.` }); ash = 0.6; }
      else if (kind === "overreach") { const w = recent(big, "overreach", 90); e = ev("collapse", big, 5, { cell: big.capP.site, kind: "dark", cause: w || undefined, title: `${cap(the(big.civ))} let go`, text: `${cap(the(big.civ))} held ${words(Math.round(share * 100))} of every hundred settled valleys, and every road, coin and calendar assumed them. ${w ? `They had taken more than they could govern when they took ${the(civs[w.other])}. ` : ""}When the pay stopped reaching the garrisons, the garrisons went home, and the whole arch turned out to have had one stone.` }); D.falls.set(big.id, t + 4); }
      else if (kind === "war") { const b = a[1], cs = wars.find((w) => w.a === big || w.b === big); e = ev("war", big, 5, { other: b, cell: frontCell(big, b), kind: "dark", cause: cs ? cs.e : big.grudge[b.id] || undefined, title: final ? "The last war" : say(["The war of everyone", "The long burning"]), text: final && L > 8 ? `${cap(the(big.civ))} and ${the(b.civ)} had each built a weapon so terrible that it could never be used. It was used on a clear morning, by both, for reasons that were filed carefully in buildings that no longer exist.` : `It began between ${the(big.civ)} and ${the(b.civ)}, and every treaty pulled in another name. After the second generation nobody could say what victory would look like. They could describe the hunger in detail.` }); }
      else { e = ev("disaster", big, 5, { cell: big.capP.site, kind: "drought", title: say(["The rains move away", "The dust years"]), text: `The rains that had fed ${the(big.civ)} for longer than their records ran moved a little to the north and did not come back. Rivers became roads. First the farmers walked, then the towns, then the armies sent to stop them.` }); ash = 0.35; }
      a.forEach((q) => (q.lastFam = t)); D.e = e; D.x = X[e.civ];
      const doomed = a.filter((x) => x.id !== D.keeper).sort((p, q) => p.stab - q.stab), go = doomed.slice(0, doomed.length - (final ? 0 : clamp(Math.round(doomed.length * 0.25), 1, 2)));
      go.forEach((x, i) => { if (!D.falls.has(x.id)) D.falls.set(x.id, t + 2 + Math.round((i + R()) * (final ? 28 : 13) / go.length)); });
      for (const w of wars.slice()) closeWar(w, victor(w)); dark = D; darks.push(D);
      if (kind === "war") { const b = X[e.other]; const w = declare(big, b, { event: e, style: "grind", dur: 6, why: "" }); w.keep = true; for (const x of [big, b]) if (D.falls.has(x.id)) D.falls.set(x.id, Math.max(D.falls.get(x.id), t + (x === big ? 7 : 5))); }
    }
    function night() {
      if (!night_()) return; const D = dark, age = t - D.t0;
      for (const x of alive()) {
        const f = D.falls.get(x.id);
        if (f !== undefined && f <= t) { collapse(x, { succ: 0, weight: 3, cause: D.e, why: ({
          plague: say(["There were not enough left to disagree with one another.", "The last tax roll lists eleven names, one of them a horse.", "The ferries stopped. The far bank could be seen, and nobody on it.", "Doors were marked, then streets, then whole towns on the map.", "The physicians had gone first, being the ones who went to look.", "The roads were still good. Nobody who used them arrived."]), ash: say(["They burned the furniture, then the archive, then left.", "Nothing had ripened for four years.", "The herds were eaten, then the seed, then the saddles.", "The sun came back in the end, to nobody in particular.", "They followed the coast south, in case the light had gone there."]),
          drought: say(["When the wells failed there was no reason to stay, and then no one to ask.", "They packed the gods last, since the gods weighed the most.", "The fountains were turned off one at a time, the palace last.", "A guard was put on the final well, and then the guard left.", "The dust came over the wall without needing a ladder."]), overreach: x === D.x ? "The last order issued from the capital was for more paper." : say([`Without ${the(D.x.civ)}'s roads, there was nobody to sell to and nothing to buy.`, "The coins still had faces on them, but nobody would take them.", "The grain ships were late, and then they were a story about grain ships.", "Every trade had depended on a part made somewhere else.", `They had complained of ${the(D.x.civ)} for centuries, and found they had been leaning on them.`]), war: say(["Both armies passed through. Then neither.", "They had won, by the only measure still in use.", "The walls held. There was simply nobody behind them any more.", "The last treaty was signed by two men who had never met a taxpayer.", "What the armies left, the winters took."]) })[D.kind] }); continue; }
        x.stab = Math.max(0.2, x.stab); const keep = x.id === D.keeper ? 6 : 4; // edges are let go first
        if (x.provs.length > keep && R.chance(0.75)) { const far = x.provs.filter((p) => p !== x.capP).sort((p, q) => dot(p.c, x.capP.c) - dot(q.c, x.capP.c)); far.slice(0, Math.ceil((x.provs.length - keep) / 7)).forEach((p) => p.hit !== t && release(p, 2)); }
      }
      if (age < 24 || D.final) for (const c of cities) if (c.alive && !(c.p.owner >= 0 && X[c.p.owner].capP === c.p) && R.chance(D.final ? 0.06 + age * 0.004 : 0.04)) { const x = X[c.pub.civ], big = c.pub.peak > 3000; ruin(c); if (x.alive && big) ev("disaster", x, 1, { kind: "abandoned", city: c, cause: D.e, title: `${c.name} falls quiet`, text: say([`The bell of ${c.name} rang once more, in a high wind.`, `Goats were seen on the steps of the council house in ${c.name}. They seemed to be managing.`]) }); }
      if (age === 14 && !D.final) { const k = X[D.keeper], c = k.alive && biggest(k); if (c) ev("wonder", k, 3, { kind: "keepers", cause: D.e, city: c, title: `The lamp in ${c.name}`, text: `While the roads grew over, ${the(k.civ)} copied out everything they could still read, including the parts they no longer understood. It was not thought of as heroic. It was thought of as indoors.` }); }
      if (!D.final && age >= D.len) {
        D.over = true; D.t1 = t; lastPlague = t; boomLevel = 12; for (const x of alive()) { x.vigor = 1; x.stab = 0.8; x.ambition = R.range(0.9, 1.4); x.exh = 0; }
        refound = Math.max(2, 5 - alive().length); firstBack = true;
      }
    }
    function newcomers() {
      const a = alive().length; if (night_() || (plan && (plan.dead || plan.calm || plan.shrink || ["empire", "standoff"].includes(plan.kind)))) return;
      if (refound > 0 && civs.length < 39) {
        if (!firstBack && !R.chance(0.16)) return; const D = darks[darks.length - 1], y = arise({ ruins: true, tech: D.floor + R.range(-0.4, 0.2), size: 3, weight: firstBack ? 4 : 3, cause: D.e }); refound--; if (!y || !firstBack) return; firstBack = false;
        const e = y.origin; const two = darks.length > 1; e._title = two ? "Lights again, further off" : "Smoke from the old hearths"; e._text = (two ? `It was the second time the world had begun again, and there were stories about the first. ${cap(the(y.civ))} knew at least that it could be done. They cleared a well, hung a lamp over it, and waited to see who would come. ` : "") + (two ? "" : `After ${["", "a century", "two centuries", "three centuries", "four centuries", "five centuries"][clamp(Math.round((t - D.t0) / 10), 1, 5)]} of very little, someone mended a road. A people calling themselves ${the(y.civ)} lit the first new fires, and by evening there were other fires, answering.`); if (y.civ.parent !== null) e._why = `Their word for bread is still ${the(civs[y.civ.parent])}'s.`; return;
      }
      if (t < 260 && civs.length < cradles) { if (t >= [0, 9, 34, 70, 120, 175][civs.length] && R.chance(t === 0 ? 1 : 0.09)) arise({ weight: civs.length ? 3 : 4 }); return; }
      if (a < 3 && civs.length < 39 && R.chance(0.12)) arise({ ruins: true, size: 2 }); else if (a < 6 && room(1) && R.chance(0.006)) arise({ ruins: true, size: 2 });
    }

    // -- how it ends
    function choosePlan() {
      const a = alive().sort((p, q) => q.provs.length - p.provs.length), tot = a.reduce((s, x) => s + x.provs.length, 0) || 1, L = lead(), av = (k) => a.reduce((s, x) => s + x.civ.traits[k], 0) / a.length, late = darks.length > 1, share = a[0].provs.length / tot, two = a[1] ? a[1].provs.length / tot : 0;
      const r = () => R.range(0, 1.4), s = {
        stars: L > 7.6 ? 0 + (L - 9) * 0.4 + av("inventive") * 0.7 + r() : -9,
        garden: L > 6 ? 0.55 + (1 - av("warlike")) * 0.7 + av("devout") * 0.4 + r() : -9,
        ruins: !late ? 0.65 + av("warlike") * 0.8 + wars.length * 0.12 + r() : -9,
        city: 0.9 + ash + (0.6 - share) * 0.3 + r(),
        concord: a.length > 3 ? 0.1 + av("mercantile") * 0.9 + routes.length / 120 + r() : -9,
        empire: 0 + share * 1.6 + a[0].civ.traits.warlike * 0.3 + r(),
        standoff: a.length > 1 && L > 5 ? 0.4 + two * 1.8 + (a[0].civ.traits.warlike + a[1].civ.traits.warlike) * 0.25 + r() : -9,
        ember: !late ? 0.95 + Math.max(0, strain() - 0.3) + (8 - L) * 0.1 + r() : -9 };
      let kind = "city", b = -9; for (const k in s) if (s[k] > b) { b = s[k]; kind = k; }
      plan = { kind, t0: t, x: a[0], xs: a.slice(0, 2) };
      if (kind === "stars") plan.x = a.slice().sort((p, q) => q.tech - p.tech)[0];
      plan.at = { garden: R.int(918, 940), concord: R.int(925, 950), ruins: R.int(938, 952), ember: R.int(900, 912), standoff: R.int(915, 935), city: R.int(895, 912) }[kind];
    }
    function endgame() {
      if (!plan) { if (t >= 880 && !night_()) choosePlan(); return; }
      const k = plan.kind, a = alive();
      if (k === "stars") {
        const x = plan.x.alive ? plan.x : (plan.x = a.slice().sort((p, q) => q.tech - p.tech)[0]); x.stab = Math.max(0.55, x.stab); if (t > 930) plan.calm = true;
        if (firsts[11]) plan.x = firsts[11].alive ? firsts[11] : x; else x.tech = Math.min(11, x.tech + (t >= 958 ? 0.12 : 0.004));
      } else if (k === "garden") {
        if (t === plan.at) { peaceAll = plan.calm = plan.shrink = true; while (wars.length) endWar(wars[0]); const x = (plan.x = a.reduce((m, y) => (y.civ.traits.warlike < m.civ.traits.warlike ? y : m))); plan.pop = 1; plan.routes = 60; plan.e = ev("peace", x, 5, { other: a.find((y) => y !== x), kind: "garden", cell: x.capP.site, title: "The laying down", text: `It was ${the(x.civ)} who asked the question aloud: how much is enough? There was a long silence, and then, over about a century, an answer. Engines were kept and made quiet. Borders became footpaths. The far fields were given back to whatever wanted them.` }); }
        if (t > plan.at) { plan.pop = Math.max(0.3, plan.pop - 0.018); plan.routes = Math.max(14, plan.routes - 1.2); if (t % 2 === 0) for (const x of a) if (x.provs.length > Math.max(5, (x.g0 = x.g0 || x.provs.length) * 0.45)) { const f = x.provs.filter((p) => p !== x.capP && !p.city && p.hit !== t).sort((p, q) => p.prod / p.cells.length - q.prod / q.cells.length)[0]; if (f) { release(f, 3); if ((plan.back = plan.back || 0) < 4 && R.chance(0.12) && ++plan.back) ev("peace", x, 1, { kind: "returned", cell: f.site, cause: plan.e, title: say(["The far fields go back", "A road is allowed to end", "The wolves are consulted"]), text: say([`${cap(the(x.civ))} took down the last fence and stacked the posts neatly, in case anyone should want them. A birch has come up through the stack.`, `A valley ${the(x.civ)} had ploughed for two thousand years was left alone. By the third spring nobody could find the road, which was considered a success.`, `Surveyors of ${the(x.civ)} went out to mark where the farmland would end, and came back late, with flowers in the equipment.`, `${cap(the(x.civ))} closed a mine and held a small party for it. The miners were given gardens, and complained about the light.`]) }); } } }
      } else if (k === "concord" && t === plan.at) {
        peaceAll = plan.calm = true; const last = events.filter((e) => e.type === "war").pop(); while (wars.length) endWar(wars[0]); const x = (plan.x = a.reduce((m, y) => (y.civ.traits.mercantile > m.civ.traits.mercantile ? y : m))), c = (plan.c = biggest(x)); for (const y of a) y.golden = Math.max(y.golden, t + 14);
        plan.e = ev("peace", x, 5, { other: a.find((y) => y !== x), city: c || undefined, kind: "concord", cause: last, title: `The table at ${c ? c.name : nm(x)}`, text: `${cap(words(a.length))} peoples sent their most stubborn speakers to ${c ? c.name : nm(x)}, where ${the(x.civ)} had built a round room with one door and an excellent kitchen. It took nineteen years. The document they signed is mostly about fish, water and tolls, and nobody has yet found the page worth breaking it for.` });
      } else if (k === "empire") {
        const x = plan.x.alive ? plan.x : (plan.x = a.sort((p, q) => q.provs.length - p.provs.length)[0]); x.stab = Math.max(0.6, x.stab); x.vigor = 1; x.exh = 0; x.ambition = 3;
        const rest = a.filter((q) => q !== x && q.civ.born < yr() - 20 && !justBegun(q)).sort((p, q) => dot(q.capP.c, x.capP.c) - dot(p.capP.c, x.capP.c)); if (t > 925 && rest.length && !wars.some((w) => w.a === x && w.b === rest[0]) && (t > 980 || R.chance(0.09 + (t - 925) * 0.003))) { const y = rest[0]; if (t > 970 || R.chance(0.35) || wars.some((w) => w.a === x) || !targets(x, y).length) annex(x, y, null, { title: `${cap(the(y.civ))} open the gates`, text: say([`${cap(the(y.civ))} looked at the map, which was one colour except for them, and sent the keys to ${nm(x)} wrapped in good cloth. No blow was struck. The messenger is said to have wept, then stayed for dinner.`, `${cap(the(y.civ))} held a vote. It was close, and very quiet, and by morning the flags had been changed and the old ones folded away by people who knew exactly where.`, `The last king of ${the(y.civ)} was offered a pension and a view of the sea. He is remembered for asking whether the view came first.`]), why: "" }); else declare(x, y); }
      } else if (k === "standoff" && t >= plan.at && !plan.w) {
        const l = a.sort((p, q) => q.provs.length - p.provs.length); if (!plan.xs.every((q) => q.alive)) plan.xs = l.slice(0, 2); const [x, y] = plan.xs; if (!y) { plan.kind = "empire"; plan.x = x; return; } for (const w of wars.slice()) if ([w.a, w.b].some((q) => q === x || q === y)) endWar(w);
        plan.calm = true; plan.w = declare(x, y, { weight: 5, style: "grind", dur: 8, why: "", cause: x.grudge[y.id] || y.grudge[x.id], title: "The long line is drawn", text: `${cap(the(x.civ))} and ${the(y.civ)} had each built their half of the world on the assumption that the other would not last. A wall went up in a single summer. Mothers on both sides told the same story about what lived behind it.` }); plan.w.keep = true;
      } else if (k === "standoff" && plan.w && t === 972 && plan.xs.every((q) => q.alive) && !wars.length) { declare(plan.xs[1], plan.xs[0], { style: "siege", dur: 3 }); }
      else if (k === "ember" && t === plan.at) { fallNight(false); dark.len = R.int(28, 36); plan.dark = dark; }
      else if (k === "ruins") {
        if (t === plan.at) { fallNight(true); plan.dark = dark; plan.dead = true; }
        if (t > 985) for (const x of a) if (R.chance(0.4) || t > 989) collapse(x, { succ: 0, weight: 4, cause: dark.e, title: `The last of ${the(x.civ)}`, text: `The last person who spoke the language of ${the(x.civ)} is known to have been cheerful, and to have talked to birds.`, why: " " });
        if (t >= 991) cities.forEach(ruin);
      } else if (k === "city" && t >= plan.at) cityEnd(a);
    }
    function cityEnd(a) {
      if (t === plan.at || !plan.x.alive) {
        const x = (plan.x = a.slice().sort((p, q) => (biggest(q) || { pop: 0 }).pop - (biggest(p) || { pop: 0 }).pop)[0]), c = (plan.c = biggest(x) || found(x, x.capP, true)); x.capP = c.p; plan.calm = plan.shrink = peaceAll = true; while (wars.length) endWar(wars[0]);
        const cold = (plan.cold = R.chance(0.5)); plan.e = ev("disaster", x, 5, { kind: cold ? "cold" : "drought", city: c, title: cold ? "The ice comes down" : "The heat settles in", text: `${cold ? "The winters lengthened, each by a day or two, until the harvest and the first snow met." : "The dry season grew by a day or two each year, until it met itself coming round."} One by one the far provinces failed. ${c.name} had deep water, thick walls and ${cold ? "warm ground" : "shade"}, and kept its gates open. People began to walk.` });
      }
      const x = plan.x, c = plan.c, left = 985 - t, others = a.filter((y) => y !== x);
      plan.heat = Math.min(1, (t - plan.at) / 70); plan.pop = Math.max(0.12, 1 - (t - plan.at) / 60); plan.routes = Math.max(0, Math.round(60 * (1 - (t - plan.at) / 65))); x.stab = 0.8;
      if (others.length && (left < 3 || R.chance(1.3 * others.length / Math.max(4, left)))) { const y = others.sort((p, q) => dot(p.capP.c, c.p.c) - dot(q.capP.c, c.p.c))[0], n0 = plan.told = (plan.told || 0) + 1, s = [`${cap(the(y.civ))} banked their fires, locked doors that no one would try, and took the road to ${c.name}. They were given a quarter by the east wall, and it still smells of their cooking.`, `The last council of ${the(y.civ)} voted to walk. ${c.name} counted them in through the gate for eleven days, and lost count, and let them in anyway.`, `${cap(the(y.civ))} arrived in ${c.name} carrying seed, a clock and their dead. Room was made for all three.`, `When ${the(y.civ)} came over the last hill and saw the lamps of ${c.name}, nobody cheered. They had not been sure it was real.`, `${cap(the(y.civ))} sent one rider ahead to ${c.name} to ask whether there was room. The rider came back with bread, which was taken as an answer.`, `Half of ${the(y.civ)} did not want to go to ${c.name}, and said so the whole way there. They run most of its bakeries now.`, `${cap(the(y.civ))} reached ${c.name} at night with their lamps lit, a line of them right back to the hills. The city put out lamps of its own, so that they could tell which way was in.`]; collapse(y, { succ: 0, weight: 3, cause: plan.e, title: `${cap(the(y.civ))} come to ${c.name}`, text: s[n0 % 7], why: " " }); }
      for (const y of alive()) { const keep = y === x ? 4 : 3; if (y.provs.length > keep && R.chance(0.5)) y.provs.filter((p) => p !== y.capP).sort((p, q) => dot(p.c, c.p.c) - dot(q.c, c.p.c)).slice(0, Math.ceil((y.provs.length - keep) / 22)).forEach((p) => p.hit !== t && release(p, 2)); }
      for (const q of cities) if (q !== c && q.alive && (left < 4 || q.p.owner < 0 || (X[q.p.owner].capP !== q.p && R.chance(0.02)))) {
        const o = X[q.p.owner] || X[q.pub.civ], n1 = q.name; ruin(q); if (o.alive && !q.alive) ev("disaster", o, 1, { kind: "abandoned", city: q, cause: plan.e, title: `The road from ${n1}`, text: say([`${n1} left in good order, with the bell on a cart. The bell was the heaviest thing and nobody suggested leaving it.`, `The baker of ${n1} lit the ovens on the last morning, so that the street would smell right as people went.`, `Three old men stayed in ${n1} to finish a game. Their light was seen for most of that winter.`, `A schoolteacher from ${n1} walked to ${c.name} with forty-one children and arrived with forty-three.`, `They swept ${n1} before they left. Some locked their doors, and some thought about it and did not.`, `The cats of ${n1} were counted, argued over, and brought.`]) });
      }
    }
    function finish() {
      const k = plan.kind, a = alive().sort((p, q) => q.pop - p.pop), x = plan.x && plan.x.alive ? plan.x : a[0] || X.slice().sort((p, q) => q.civ.died - p.civ.died || q.id - p.id)[0];
      const live = cities.filter((c) => c.alive), oldest = live.slice().sort((p, q) => p.pub.founded - q.pub.founded)[0], fell = civs.length - a.length; let root0 = x.civ; while (root0.parent !== null) root0 = civs[root0.parent];
      const lineage = root0 !== x.civ ? `Trace ${the(x.civ)} back through every schism and ruin and you arrive at ${the(root0)}, who had fire and very little else.` : `${cap(the(x.civ))} had come all that way from their first hearth under the same name.`, last = cities.filter((c) => !c.alive).sort((p, q) => q.pub.peak - p.pub.peak)[0];
      const E = {
        stars: () => ["The leaving", `In the last year of its tenth millennium the world let go of a ship that did not mean to come back. ${cap(the(x.civ))} built it, and everyone aboard could name the place where fire was first kept. ${lineage} The planet they left is small, blue and lit from edge to edge, and somebody has promised to water the plants.`],
        garden: () => ["The quiet garden", `Nothing much happened in the ten-thousandth year, which had been the idea. ${cap(words(a.length))} peoples keep ${words(live.length)} cities, and the forest keeps the rest. ${oldest ? `In ${oldest.name}, which is ${Math.round((yr() - oldest.pub.founded) / 100) * 100} years old, children are taken to see the old war engines, and ask what they were for.` : ""} The answers are kind, and vague.`],
        ruins: () => ["No one to ask", `By the ten-thousandth year the doors of ${last.name} were open and the wind was using them. ${cap(words(civs.length))} peoples had named this world, in as many languages, and every one of the names was good. ${plan.dark.kind === "war" ? "The rivers have cleared." : "The fields have gone to flowers."} Something small has begun to nest in the library.`],
        city: () => [`${plan.c.name}, the last city`, `One city holds everyone. ${plan.c.name} has a street for each of the ${words(civs.length)} peoples who ever lived, and on certain nights all the old languages are spoken from the roofs. Beyond the wall there is ${plan.cold ? "snow" : "dust"}, and the ruins of ${words(cities.length - live.length)} other cities, and no smoke. Inside, someone is planting a lemon tree.`],
        concord: () => ["The long table", `${cap(words(a.length))} peoples reached the ten-thousandth year together, which none of them had expected and several had bet against. The treaty is renewed each spring in ${plan.c && plan.c.alive ? plan.c.name : nm(x)}, in every language, including those of the ${words(fell)} peoples who did not live to see it. ${oldest ? `The bread comes from ${oldest.name}, by custom, because it is oldest.` : ""}`],
        empire: () => ["One map, one colour", `In the ten-thousandth year ${the(x.civ)} ran out of neighbours. ${lineage} From ${nm(x)} the law goes out to every shore and is, in the main, obeyed. The archivists have noticed that ${words(fell)} other peoples once stood on this ground, and have filed the observation under weather.`],
        standoff: () => ["The wall down the middle", `The ten-thousandth year found ${the(plan.xs[0].civ)} and ${the(plan.xs[1].civ)} still watching each other across the long line, as they had for ${Math.round((t - plan.w.t0) / 5) * 50} years. Neither has won and neither has slept. Last winter a kite came over from the other side. It has been examined by experts, and is a kite.`],
        ember: () => ["The second morning", `The ten-thousandth year looks a good deal like an early one. ${cap(words(a.length))} small peoples keep their fires among very large ruins, and tell their children that giants built them. In the country of ${the(x.civ)} a girl has worked out what the old wheels were for. She has not told anyone yet.`]
      }[k]();
      const sp = discoveries.find((d) => d.key === "space"), cause = plan.e || (plan.dark && plan.dark.e) || (plan.w && plan.w.e) || (k === "stars" && sp ? sp._e : undefined) || x.origin;
      const e = ev({ stars: "voyage", garden: "peace", ruins: "collapse", city: "city", concord: "peace", empire: "conquest", standoff: "peace", ember: "birth" }[k], x, 5, { cause, title: E[0], text: E[1], kind: "ending", cell: x.capP.site, city: k === "city" ? plan.c : undefined, other: k === "standoff" ? plan.xs.find((y) => y !== x) : undefined }); e.epilogue = true;
      ending = { kind: k, title: E[0], text: E[1], year: yr() };
    }

    // when it has been quiet too long, the world is nudged and something small happens for real
    function nudge() {
      const wait = t - lastEvent; if (t < 60 || t > 990 || wait < gap() * 2.2) return; const a = alive(); if (!a.length) return; tokens = Math.max(tokens, 1); const dk = night_();
      for (let i = 0; i < (wait > 24 ? 30 : 4) && t !== lastEvent; i++) {
        const x = R.pick(a), c = biggest(x) || undefined, k = R.int(0, 3);
        if (k === 0) disasters(true); else if (k === 1 && c && x.tech > 1.3 && !dk && (x.lastWon || -99) < t - 20) { x.lastWon = t; if (ev("wonder", x, 2, { city: c })) c.wonder = true; }
        else if (k === 2 && x.tech > 1 && (x.lastPro || -99) < t - 40) { x.lastPro = t; note(x, "prophet", ev("prophet", x, 2, { cell: x.capP.site, city: c, person: person(x, "prophet") })); }
        else if (k === 3 && !dk && x.tech > 0.95 && !(plan && plan.shrink)) { const p = x.provs.find((q) => !q.city); if (p && cities.length < quota() + 10) found(x, p, false, { force: true }); }
      }
    }

    // ---- nudges: something the viewer asked for ---------------------------------------------------------------
    // Each is carried out once, at the end of a decade; what follows from it is up to the world.
    const nearProv = (cell, ok) => { const at = [world.pos[3 * cell], world.pos[3 * cell + 1], world.pos[3 * cell + 2]], q = G.prov[cell] >= 0 ? P[G.prov[cell]] : null; if (q && ok(q)) return q; let b = null, bd = -2; for (const p of P) if (ok(p)) { const d = dot(p.c, at); if (d > bd) { bd = d; b = p; } } return b; };
    function carryOut(h) {
      const q = h.q, r0 = R, w0 = W, k0 = tokens, l0 = lastEvent; R = A.rng(`${seed}:nudge:${h.i}:${q.type}`); W = A.rng(`${seed}:nudgewords:${h.i}`); hand = h.i; let s;
      try { s = HANDS[q.type] ? HANDS[q.type](q, clamp(Math.round(+q.strength || 2), 1, 3)) : "Nobody here knows what that is."; } finally { R = r0; W = w0; hand = -1; tokens = k0; lastEvent = Math.max(l0, s === true ? t : l0); }
      if (s === true) { q.applied = true; delete q.reason; for (const x of alive()) moveCap(x); return true; }
      if (s === "wait") { if (h.tries++ < 1 && t < 998) h.at = t + 1; s = "The moment passed before it could happen."; }
      q.reason = s; return false;
    }
    const gone = (id) => (X[id] ? `${cap(the(X[id].civ))} are no longer there.` : "There is no such people yet."), present = (id) => X[id] && X[id].alive && X[id].provs.length > 0;
    const townGone = (id) => (cities[id] ? `${cities[id].name} is no longer standing.` : "There is no such town yet."), stands = (id) => cities[id] && cities[id].alive;
    const full = () => civs.length >= 56 || alive().length >= 13;
    const DAY = { nobody: "There is nobody in the world yet." };
    function pair(q) { if (!present(q.civ)) return gone(q.civ); if (!present(q.other)) return gone(q.other); return q.civ === q.other ? "It takes two for that." : null; }
    const between = (a, b) => wars.find((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
    const HANDS = {
      war(q, S) {
        const no = pair(q); if (no) return no; const a = X[q.civ], b = X[q.other]; if (between(a, b)) return `${cap(the(a.civ))} and ${the(b.civ)} are already at war.`;
        if (!targets(a, b).length) { a.farTo = b; a.farBy = b.farOf = t + 11; } if (!targets(a, b).length) return a.tech < 2.5 ? `${cap(the(a.civ))} have no ships yet, and no road to ${the(b.civ)}.` : `${cap(the(a.civ))} cannot reach ${the(b.civ)}.`;
        for (let i = allies.length; i--;) if ((allies[i].a === a && allies[i].b === b) || (allies[i].a === b && allies[i].b === a)) allies.splice(i, 1);
        truce.delete(pk(a.id, b.id)); a.exh *= 0.3; if (S > 1) { a.vigor = Math.min(1, a.vigor + 0.15 * S); a.stab = Math.min(1, a.stab + 0.08 * S); }
        const land = b.provs.some((p) => p.nb.some((e) => P[e.q].owner === a.id)), w = declare(a, b, { weight: S + 1, style: !land && !(far(a, b) && a.provs.some((p) => p.comp === b.capP.comp)) ? "sea" : S === 1 ? "raid" : S === 3 ? "grind" : biggest(b) ? "siege" : "campaign", dur: S === 1 ? 2 : S === 3 ? 7 : 4 }); w.keep = S > 1; return true;
      },
      peace(q, S) {
        const no = pair(q); if (no) return no; const a = X[q.civ], b = X[q.other], w = between(a, b); if (w && w.t0 >= t - (w.battles.length ? 0 : 1)) return "wait";
        if (w) { const e = endWar(w); if (e) e.weight = Math.max(3, e.weight); } else ev("peace", a, 2, { other: b, kind: "treaty", cell: frontCell(a, b), title: "Signed in good time", text: say([`There was no war to end, so ${the(a.civ)} and ${the(b.civ)} ended the next one. The clerks found it confusing to file.`, `${cap(the(a.civ))} and ${the(b.civ)} promised not to do what neither had yet done. The dinner afterwards was long and quite sincere.`]) });
        truce.set(pk(a.id, b.id), t + 12 + 12 * S); delete a.grudge[b.id]; delete b.grudge[a.id]; return true;
      },
      alliance(q, S) {
        const no = pair(q); if (no) return no; const a = X[q.civ], b = X[q.other], w = between(a, b); if (friends(a, b)) return `${cap(the(a.civ))} and ${the(b.civ)} are allies already.`; if (w && w.t0 >= t - (w.battles.length ? 0 : 1)) return "wait"; if (w) endWar(w);
        const e = ev("peace", a, 3, { other: b, kind: "alliance", city: biggest(a) || undefined, title: say([`${cap(the(a.civ))} and ${the(b.civ)} shake on it`, "One table, two flags"]), text: say([`${cap(the(a.civ))} and ${the(b.civ)} swore that an enemy of one was an enemy of both. Each then sent the other a list of enemies, and both lists were longer than expected.`, `Two crowns were laid on one cushion. ${cap(the(a.civ))} and ${the(b.civ)} agreed to come when called, and to pretend it was no trouble.`]) });
        const l = { a, b, until: t + 10 + 12 * S, e }; allies.push(l); truce.set(pk(a.id, b.id), l.until); delete a.grudge[b.id]; delete b.grudge[a.id]; met.add(pk(a.id, b.id)); for (const x of [a, b]) { x.stab = Math.min(1, x.stab + 0.05 * S); x.known.add(a.capP.comp); x.known.add(b.capP.comp); }
        for (const [x, y] of [[a, b], [b, a]]) for (const z of wars.slice()) { const foe = z.a === x ? z.b : z.b === x ? z.a : null; if (foe && foe !== y && foe.alive && !between(y, foe) && !friends(y, foe) && targets(y, foe).length) declare(y, foe, { called: true, cause: e, why: `The ink of the treaty with ${the(x.civ)} was still wet, and there was already a war in it.` }); }
        return true;
      },
      unite(q, S) {
        const no = pair(q); if (no) return no; const a = X[q.civ], b = X[q.other]; if (b.civ.born >= yr() || wars.some((w) => (w.a === b || w.b === b || between(a, b) === w) && w.t0 >= t - (w.battles.length ? 0 : 1))) return "wait"; const w = between(a, b), c = capCity(b) || biggest(b); if (w) closeWar(w, null);
        const e = ev("peace", a, 4, { other: b, kind: "union", city: c || undefined, cell: b.capP.site, title: say([`${cap(the(a.civ))} and ${the(b.civ)} become one`, "Two keys, one door"]), text: say([`${cap(the(b.civ))} put out the fire in their council house and carried the embers to that of ${the(a.civ)}. Nobody had been beaten. People kept asking who had won.`, `It was settled by a wedding, a loan and a shared dislike of the cold. ${cap(the(b.civ))} would be ${the(a.civ)} from the next morning, and most of them slept in.`]) });
        b.provs.slice().forEach((p) => take(a, p, 1)); die(b); a.tech = Math.max(a.tech, b.tech); a.ambition *= 1.1 + 0.15 * S; a.stab = Math.min(1, a.stab + 0.08 * S); a.vigor = Math.min(1, a.vigor + 0.1 * S); note(a, "won", e); return true;
      },
      schism(q, S) {
        if (!present(q.civ)) return gone(q.civ); const x = X[q.civ]; if (full()) return "The world is as crowded with peoples as it can be."; if (x.provs.length < 3) return `${cap(the(x.civ))} are too few to split.`; if (x.civ.born >= yr()) return "wait";
        const y = schism(x, Object.assign({ push: S }, whyPart(x))); if (!y) return `${cap(the(x.civ))} hold too small a country to divide.`; if (S === 3) { truce.delete(pk(x.id, y.id)); declare(x, y, { style: "campaign" }); } return true;
      },
      revolt(q, S) {
        if (!stands(q.city)) return townGone(q.city); const c = cities[q.city], x = X[c.p.owner]; if (!x || !x.alive) return `Nobody rules ${c.name}, so there is nobody to rise against.`; if (full()) return "The world is as crowded with peoples as it can be.";
        if (x.provs.length < 2) return `${c.name} is all that ${the(x.civ)} have. They would be rising against themselves.`; if (c.pub.founded === yr() || x.civ.born >= yr()) return "wait";
        const g = grow(c.p, x.provs, Math.max(1, Math.min(x.provs.length - 1, Math.round(x.provs.length * (0.04 + 0.08 * S))))), wasCap = x.capP === c.p, y = newCiv(c.p, x, { tech: x.tech }); g.forEach((p) => p !== c.p && take(y, p, 1)); moveCap(x); x.stab = Math.max(0.1, x.stab - 0.1 * S); y.stab = 0.85; y.vigor = 1; c.walled = c.walled || y.tech > 1.5;
        const e = ev("schism", x, 3, { other: y, city: c, kind: "revolt", title: `${c.name} rises`, text: say([`It began in ${c.name} over the price of bread and had become a philosophy by evening. The governor left through a window. The people in the square looked at one another and found they were ${the(y.civ)}.`, `Somebody in ${c.name} took down the flag of ${the(x.civ)} to wash it, and nobody put it back. By the end of the week there were barricades, a council and a name: ${the(y.civ)}.`]), why: wasCap ? `The court of ${the(x.civ)} was away for the summer, and stayed away.` : "" });
        y.origin = e; y.grudge[x.id] = e; x.grudge[y.id] = e; note(x, "schism", e); if (targets(x, y).length) { const w = declare(x, y, { style: S === 1 ? "raid" : "siege", dur: 1 + S, cause: e, why: `${cap(the(x.civ))} sent the garrison back, with friends.` }); w.goal = c.p; } return true;
      },
      golden(q, S) {
        if (!present(q.civ)) return gone(q.civ); const x = X[q.civ]; x.lastGold = t; x.golden = Math.max(x.golden, t + 6 + 7 * S); x.stab = Math.max(x.stab, 0.9); x.vigor = Math.min(1, x.vigor + 0.3); x.exh = 0; x.ambition *= 1 + 0.08 * S; if (dark && !dark.over) dark.falls.delete(x.id);
        for (const p of x.provs) { p.dev = 0; p.pop *= 1 + 0.06 * S; if (p.city) { p.city.luck = Math.max(p.city.luck, 1.2 + 0.15 * S); p.city.luckTo = 1.8; p.city.luckAt = t + 20; p.city.pop *= 1 + 0.1 * S; } } note(x, "golden", ev("golden", x, S + 1, { city: biggest(x) || undefined, cell: x.capP.site })); return true;
      },
      decline(q, S) {
        if (!present(q.civ)) return gone(q.civ); const x = X[q.civ]; if (x.civ.born >= yr() || wars.some((w) => w.t0 === t && (w.a === x || w.b === x))) return "wait"; if (S === 3) { if (alive().length < 2) return `If ${the(x.civ)} fell now, there would be nobody left.`; collapse(x, { weight: 4, succ: full() ? 0 : undefined }); return true; }
        const w = whyFall(x); x.golden = 0; x.stab = Math.max(0.12, x.stab - 0.25 * S); x.vigor = 0.3; x.ambition *= 0.8; const far = x.provs.filter((p) => p !== x.capP).sort((p, r) => dot(p.c, x.capP.c) - dot(r.c, x.capP.c)), lost = far.slice(0, Math.ceil(far.length * 0.14 * S)); for (const p of x.provs) { p.dev = Math.min(0.9, p.dev + 0.2 * S); p.pop *= 1 - 0.08 * S; if (p.city) { p.city.pop *= 1 - 0.12 * S; p.city.luck = 0.6; p.city.luckTo = 0.6; } }
        ev("disaster", x, S + 1, { kind: "decline", cell: x.capP.site, city: biggest(x) || undefined, cause: w.cause, why: w.why, title: say([`${cap(the(x.civ))} lose their grip`, "The lamps are lit later"]), text: say([`The border posts of ${the(x.civ)} wrote for orders and got none, then wrote for wages and got none, and then stopped writing. The far villages took down the signs and used the wood.`, `In the country of ${the(x.civ)} every office was still open and nobody was in. The edges came loose first.`]) }); lost.forEach((p) => release(p, 1)); return true;
      },
      plague(q, S) {
        const c = stands(q.city) ? cities[q.city] : null, x = c && X[c.p.owner] ? X[c.p.owner] : present(q.civ) ? X[q.civ] : null; if (!x || !x.alive) return q.city !== undefined ? townGone(q.city) : gone(q.civ);
        const b = biggest(x), p = c && c.p.owner === x.id ? c.p : b ? b.p : x.capP; plague = null; seedPlague = null; startPlague(p, undefined, "", { weight: S + 2, kill: [0.24, 0.36, 0.5][S - 1] });
        for (const r of x.provs) if (r !== p && (r.city || p.nb.some((e) => e.q === r.id)) && R.chance(0.3 + 0.23 * S)) plague.front.push(r); return true;
      },
      famine(q, S) {
        if (!present(q.civ)) return gone(q.civ); const x = X[q.civ]; x.lastFam = t; note(x, "famine", ev("famine", x, S + 1, { cell: x.capP.site, city: biggest(x) || undefined })); x.stab = Math.max(0.1, x.stab - 0.12 * S); x.bounty = 0;
        for (const p of x.provs) { p.pop *= 1 - 0.16 * S; p.dev = Math.min(0.9, p.dev + 0.2 * S); if (p.city) p.city.pop *= 1 - 0.13 * S; } return true;
      },
      bounty(q, S) {
        if (!present(q.civ)) return gone(q.civ); const x = X[q.civ]; x.bounty = t + Math.ceil(clamp(+q.years || 40 + 40 * S, 10, 400) / STEP); x.bountyBy = 1.15 + 0.2 * S; x.stab = Math.min(1, x.stab + 0.08 * S); for (const p of x.provs) { p.dev = 0; p.pop *= 1 + 0.1 * S; if (p.city) p.city.pop *= 1 + 0.08 * S; }
        ev("golden", x, S + 1, { kind: "bounty", cell: x.capP.site, city: biggest(x) || undefined, title: say(["Nowhere to put it all", "The year the barns were too small"]), text: say([`It rained when ${the(x.civ)} wanted rain and stopped when they had had enough. The barns filled, then the churches, then the beds. Mice were seen turning things down.`, `Everything ${the(x.civ)} planted came up, including the fence posts. Old people were suspicious, and ate well.`]) }); return true;
      },
      disaster(q, S) {
        if (!(q.cell >= 0 && q.cell < n)) return "It has to happen somewhere."; if (!alive().length) return DAY.nobody; const kind = { eruption: "volcano", quake: "quake", flood: "flood", comet: "star" }[q.kind] || "quake", p = nearProv(q.cell, () => true), x = p.owner >= 0 ? X[p.owner] : alive().sort((a, b) => dot(b.capP.c, p.c) - dot(a.capP.c, p.c))[0], c = p.city, near = p.owner >= 0;
        const [title, text] = DIS[kind](c ? c.name : "", x), fresh = !toldDis[kind], e = ev("disaster", x, Math.min(5, S + 2), { kind, city: c || undefined, cell: q.cell, title: c ? title : BARE[kind], text: fresh && (c || kind !== "quake") ? text : undefined, why: near ? "" : `Nobody lived there. ${cap(the(x.civ))} saw it from a long way off.` }); toldDis[kind] = (toldDis[kind] || 0) + 1; if (near) x.lastDis = { t, kind, e };
        const hit = (r, k) => { r.pop *= 1 - k; r.dev = Math.min(0.9, r.dev + k); if (r.city) r.city.pop *= 1 - k; }; hit(p, 0.25 * S); const two = new Set(); for (const a of p.nb) { hit(P[a.q], 0.12 * S); for (const b of P[a.q].nb) two.add(b.q); } if (S > 1 && kind !== "flood") two.forEach((i) => i !== p.id && !p.nb.some((a) => a.q === i) && hit(P[i], 0.07 * S));
        if (near) { x.stab = Math.max(0.1, x.stab - 0.07 * S); if (S === 3 && c && c.pub.founded < yr() && x.civ.born < yr()) { ruin(c); c.fires.push([yr(), yr() + 9]); } } if (kind === "volcano" || (kind === "star" && S > 1)) { ash = Math.max(ash, [0.12, 0.32, 0.5][S - 1]); ashEv = { t, e }; } return true;
      },
      climate(q, S) {
        const a = alive().sort((x, y) => y.pop - x.pop); if (!a.length) return DAY.nobody; const kind = ["warmer", "colder", "wetter", "drier"].includes(q.kind) ? q.kind : "colder", f = new Float32Array(P.length), dryLand = [6, 7, 8];
        P.forEach((p, i) => { const lat = Math.abs(p.c[1]), arid = dryLand.includes(p.biome) ? 1 : 0; f[i] = kind === "colder" ? 1 - 0.34 * S * clamp((lat - 0.2) * 1.5, 0.1, 1) : kind === "warmer" ? (lat > 0.6 ? 1 + 0.25 * S : 1 - 0.27 * S * clamp(1.1 - lat * 1.5, 0.05, 1) - 0.06 * S * arid) : kind === "drier" ? 1 - (p.river > 0.3 ? 0.08 : 0.2 + 0.12 * arid) * S : p.river > 0.3 || p.coast > 2 ? 1 - 0.13 * S : 1 + (0.08 + 0.3 * arid) * S; f[i] = Math.max(0.06, f[i]); });
        climate = { kind, f, until: t + Math.ceil(clamp(+q.years || 60 + 60 * S, 20, 600) / STEP) }; const harm = (x) => x.provs.reduce((m, p) => m + p.pop * (1 - f[p.id]), 0), x = a.slice().sort((y, z) => harm(z) - harm(y))[0], A1 = cap(the(x.civ));
        const T1 = { warmer: ["The long warm", `The snow line went up the mountains and did not come down. ${A1} moved the harvest forward by a week, then a month, then gave up on calendars.`], colder: ["The cold comes down", `The harbours froze in autumn and thawed in what had been summer. ${A1} learned eleven words for ice, and used most of them as swearing.`], wetter: ["It does not stop raining", `The rain set in like a guest with luggage. ${A1} raised their floors, then their beds, then their voices. In the dry countries people stood outside with their mouths open.`], drier: ["The clouds go elsewhere", `The clouds still came, but only to look. ${A1} dug down to where the wells had been, and then to where they had not.`] }[kind];
        const e = ev("disaster", x, S + 2, { kind: { warmer: "warm", colder: "cold", wetter: "flood", drier: "drought" }[kind], cell: x.capP.site, title: T1[0], text: T1[1] }); for (const p of P) if (f[p.id] < 1) { p.pop *= 1 - (1 - f[p.id]) * 0.35; if (p.city) p.city.pop *= 1 - (1 - f[p.id]) * 0.25; } if (S > 1 && kind !== "wetter") ashEv = { t: t - 2, e };
        for (const x of a) { const bad = x.provs.filter((p) => p !== x.capP && !p.city && f[p.id] < 0.45).sort((p, r) => f[p.id] - f[r.id]); bad.slice(0, Math.ceil(x.provs.length * 0.1 * S)).forEach((p) => release(p, 2)); } return true;
      },
      discovery(q, S) {
        if (!present(q.civ)) return gone(q.civ); const x = X[q.civ], k = KEYS.indexOf(q.key), noun = k === 7 ? "printing" : q.key, A1 = the(x.civ); if (k < 0) return "Nobody would recognise it if they found it."; if (Math.max(x.top, techAt(x)) >= k) return `${cap(A1)} already know ${noun}.`;
        if (k - x.tech > 2 + S) return `${cap(noun)} is too far ahead for ${A1}. They have not got past ${KEYS[techAt(x)]} yet.`; if (!firsts[0]) return DAY.nobody;
        for (let j = 1; j < k; j++) if (!firsts[j]) { x.top = j; learned(x, j); } x.tech = k + 0.05; x.top = k; x.vigor = Math.min(1, x.vigor + 0.1 * S); if (!firsts[k]) learned(x, k); else note(x, "disc", ev("discovery", x, 3, { key: q.key, kind: "spread", city: biggest(x) || undefined, title: `${cap(noun)} reaches ${A1}`, text: say([`${cap(A1)} came to ${ART[k]} by their own road, and were hurt to find other people's footprints on it.`, `A stranger showed ${A1} ${ART[k]} in return for supper. It was agreed later that the supper had been underpriced.`]) }));
        everMax = Math.max(everMax, k); return true;
      },
      prophet(q, S) {
        if (!present(q.civ)) return gone(q.civ); const x = X[q.civ], who = person(x, "prophet"), c = biggest(x), e = ev("prophet", x, S + 1, { city: c || undefined, cell: x.capP.site, person: who }); x.lastPro = t; note(x, "prophet", e); x.vigor = Math.min(1, x.vigor + 0.15 * S);
        if (S === 1) x.stab = Math.min(1, x.stab + 0.15); else { x.hot = t + 20; x.hotBy = 1 + S; x.stab = Math.max(0.2, x.stab - 0.08 * S); if (x.provs.length >= 6) x.split = { at: t + R.int(1, S === 3 ? 2 : 8), e, who }; } return true;
      },
      trait(q, S) {
        if (!present(q.civ)) return gone(q.civ); const x = X[q.civ], tr = x.civ.traits, d = clamp(+q.delta || 0.4, -1, 1); if (tr[q.trait] === undefined) return "People cannot be made more of that."; const v0 = tr[q.trait]; tr[q.trait] = +clamp(v0 + d, 0.03, 0.98).toFixed(2); const up = d > 0, N1 = the(x.civ);
        const L = { warlike: up ? ["Drums", `${cap(N1)} began to teach the spear before the spoon. Their neighbours noticed that the songs had changed, and counted their fences.`] : ["The spears go in the roof", `${cap(N1)} hung their spears in the rafters to dry onions on. After a generation the children thought that was what they were for.`], seafaring: up ? ["Salt in the blood", `Every second child in the country of ${N1} wanted a boat. The other half wanted to be left one.`] : ["Backs to the water", `${cap(N1)} turned their houses round to face inland. The sea went on as before.`], devout: up ? ["More bells", `${cap(N1)} built a second shrine beside each first one, for the prayers that did not fit.`] : ["Fewer bells", `The shrines of ${N1} were kept clean, and dry, and used for storing seed.`], inventive: up ? ["Everybody has an idea", `In the country of ${N1} doors began to open by themselves, pumps to sing, and grandfathers to complain.`] : ["It was good enough before", `${cap(N1)} decided that enough things had been invented. A clerk was appointed to write down no more of them.`], mercantile: up ? ["Everything has a price", `${cap(N1)} found that a hill could be sold twice, once for the grass and once for the view.`] : ["Keep your change", `${cap(N1)} closed the markets on market days. Things were given instead, and remembered.`] }[q.trait];
        ev("prophet", x, S + 1, { kind: "temper", cell: x.capP.site, city: biggest(x) || undefined, title: L[0], text: L[1] }); x.hot = t + 15 + 10 * S;
        if (q.trait === "warlike") { x.hotBy = up ? 2 + 2 * S : 0.1; if (up) { x.lastWar = -99; x.exh = 0; x.ambition *= 1 + 0.1 * S; const foe = alive().filter((y) => y !== x && !between(x, y) && !friends(x, y) && x.provs.some((p) => p.nb.some((e) => P[e.q].owner === y.id)) && strength(x) > 0.6 * strength(y)).sort((a, b) => strength(a) - strength(b))[0]; if (S > 1 && foe && !wars.some((w) => w.a === x)) { truce.delete(pk(x.id, foe.id)); declare(x, foe, {}); } } else for (const w of wars.slice()) if (w.a === x && w.t0 < t - 1) endWar(w); } else x.hotBy = 1;
        if (q.trait === "inventive") x.tech = clamp(x.tech + (up ? 0.25 : -0.1) * S * Math.abs(d), 0, 10.8); if (q.trait === "seafaring" && up && x.tech >= 2.6) { const b = coastFor(x, null); if (b) landfall(x, b); } if (q.trait === "mercantile") for (const p of x.provs) if (p.city) p.city.gift *= 1 + (up ? 0.3 : -0.15) * S * Math.abs(d); if (q.trait === "devout") x.stab = clamp(x.stab + (up ? 0.1 : -0.1) * S, 0.1, 1); return true;
      },
      grow(q, S) {
        if (!stands(q.city)) return townGone(q.city); const c = cities[q.city], x = X[c.p.owner] || X[c.pub.civ]; c.cap = Infinity; c.gift = Math.max(c.gift, 0.4) * (1 + 0.4 * S); c.boom = t + 8 + 10 * S; c.boomBy = 1 + 0.5 * S; c.luck = 1.4; c.luckTo = 1.6; c.pop *= 1.1 + 0.15 * S; c.p.dev = 0; if (!x.alive) return `Nobody rules ${c.name}.`;
        ev("city", x, S + 1, { city: c, kind: "grown", title: say([`Everyone moves to ${c.name}`, `${c.name} cannot stop`]), text: say([`People came to ${c.name} for a day, to see what everyone had come for. Most are still there. Rooms were let by the hour, then by the corner.`, `${cap(the(x.civ))} measured ${c.name} in spring and had to start again in autumn. The surveyor bought a house on what had been the edge.`]) }); return true;
      },
      raze(q, S) {
        if (!stands(q.city)) return townGone(q.city); const c = cities[q.city], x = X[c.p.owner] && X[c.p.owner].alive ? X[c.p.owner] : X[c.pub.civ]; if (!x.alive) return `Nobody is left in ${c.name} to tell of it.`; if (c.pub.founded === yr() || x.civ.born >= yr()) return "wait"; const all = S > 1; c.fires.push([yr(), yr() + 9]); c.p.pop *= 1 - 0.2 * S; c.p.dev = Math.min(0.9, c.p.dev + 0.25 * S); x.stab = Math.max(0.1, x.stab - 0.06 * S); c.pop *= 0.3; if (all) { ruin(c); c.boom = 0; }
        ev("disaster", x, S + 2, { kind: "fire", city: c, title: all ? `${c.name} is no more` : `${c.name} burns`, text: all ? say([`Nobody agrees how the fire at ${c.name} began. ${cap(the(x.civ))} could see it from two valleys away, and by the third night there was only the light of it, with no town underneath.`, `${c.name} was gone within a week, down to the wells. ${cap(the(x.civ))} walk round the place, not across it, and cannot say why.`]) : `The fire started in a bakery, crossed the river on a wooden bridge and took two streets in three. ${cap(the(x.civ))} began to rebuild ${c.name} while it was still warm.` }); return true;
      },
      wonder(q, S) {
        if (!stands(q.city)) return townGone(q.city); const c = cities[q.city], x = X[c.p.owner]; if (!x || !x.alive) return `Nobody in ${c.name} would pay for it.`; c.wonder = true; x.lastWon = t; x.stab = Math.min(1, x.stab + 0.05 * S); c.gift *= 1 + 0.12 * S; c.pop *= 1 + 0.05 * S; ev("wonder", x, S + 1, { city: c }); return true;
      },
      found(q, S) {
        if (!present(q.civ)) return gone(q.civ); const x = X[q.civ], A1 = cap(the(x.civ)); if (x.tech < 0.9) return `${A1} have no fields yet, and so no towns.`; if (cities.length >= 217) return "There is no room for another town."; const p = q.cell >= 0 && q.cell < n ? nearProv(q.cell, (r) => r.cells.length > 0) : null; if (!p) return "It has to be somewhere."; if (p.owner >= 0 && p.owner !== x.id) return `That land belongs to ${the(X[p.owner].civ)}.`;
        if (p.city) return `${p.city.name} already stands there.`; if (p.owner < 0 && !x.provs.some((r) => r.comp === p.comp) && x.tech < 2.5) return `${A1} have no ships yet.`; const i = p.sites.indexOf(q.cell); if (i > 0) p.sites = [q.cell, ...p.sites.filter((s) => s !== q.cell)];
        const c = found(x, p, true); if (!c) return "Nobody could build there."; if (p.owner !== x.id) take(x, p, 1); p.pop = Math.max(p.pop, 150 * S * p.prod); c.pop = Math.max(c.pop, 150 * S); c.cap = Infinity; c.gift = Math.max(c.gift, 0.25 * S); ev("city", x, S + 1, { city: c, first: x.first === c }); return true;
      },
      voyage(q, S) {
        if (!present(q.civ)) return gone(q.civ); const x = X[q.civ], A1 = cap(the(x.civ)); if (x.tech < 2.5) return `${A1} have no ships yet.`; if (!x.provs.some((p) => p.ocean)) return `${A1} live too far from the sea.`; const b = coastFor(x, q.cell >= 0 && q.cell < n ? q.cell : null); if (!b) return `${A1} know every shore already.`; x.civ.traits.seafaring = Math.max(x.civ.traits.seafaring, 0.3 + 0.15 * S); landfall(x, b); return true;
      },
      birth(q, S) {
        if (t < 1 || !firsts[0]) return DAY.nobody; if (full()) return "The world is as crowded with peoples as it can be."; const p = nearProv(q.cell >= 0 && q.cell < n ? q.cell : P[0].site, (r) => r.owner < 0 && r.prod > 0.3); if (!p) return "There is no empty land left for them."; const par = p.core >= 0 && !X[p.core].alive ? X[p.core] : null, x = newCiv(p, par, { tech: clamp(lead() - 1.4 + 0.4 * S, 0, 9.5), pop: 400 * S * Math.max(1, p.prod) });
        const g = [p]; for (let i = 0; i < g.length && g.length < 1 + 2 * S; i++) for (const e of g[i].nb) if (P[e.q].owner < 0 && g.length < 1 + 2 * S) { take(x, P[e.q], 1); P[e.q].pop = Math.max(P[e.q].pop, 100 * S * P[e.q].prod); g.push(P[e.q]); } x.stab = 0.9; x.ambition *= 1 + 0.12 * S; x.origin = ev("birth", x, S + 1, { cell: x.civ.capital, kind: par ? "heirs" : "cradle" }); return true;
      }
    };
    function coastFor(x, cell) { // the shore nearest to where the viewer pointed, or the best one in reach
      const free = (p) => p.ocean && p.owner !== x.id && (p.owner < 0 ? p.prod >= 0.5 && !(p.city && p.city.alive) : !met.has(pk(x.id, p.owner))); if (cell !== null) return nearProv(cell, free);
      let b = null, bs = -9; for (const p of x.provs) if (p.ocean) for (const l of p.links) { const r = P[l.q]; if (!free(r)) continue; const s = r.prod / r.cells.length + (x.known.has(r.comp) ? 0 : 1) - l.d * 0.04; if (s > bs) { bs = s; b = r; } } return b;
    }

    // ---- run --------------------------------------------------------------------------------------------------
    const hands = (Array.isArray(nudges) ? nudges : []).map((q, i) => ({ q: Object.assign({}, q), i, at: Math.ceil(clamp(+(q && q.year) || 0, 0, YEARS) / STEP), tries: 0 })); hands.forEach((h) => { h.q.applied = false; if (h.at > 998) h.q.reason = "The story is already at its end."; });
    const fireAt = 24 + Math.round(pace * 10);
    for (t = 0; !live && t <= T; t++) {
      tokens = Math.min(1.8, tokens + 1 / gap());
      newcomers();
      if (t === fireAt) { firsts[0] = X[0]; discoveries.push({ civ: 0, name: "Fire", key: "fire", _e: ev("discovery", X[0], 4, { key: "fire", title: NEW[0], first: true }) }); }
      upkeep(); spread(); settle(); urban(); trade(); voyages();
      const win = nextDarkWin; fight(); if (win && !plan && !night_() && t >= win[0] && alive().length > 2 && strain() > lerp(1.0, 0.25, (t - win[0]) / (win[1] - win[0]))) { fallNight(false); nextDarkWin = secondDark && darks.length < 2 ? [Math.max(690, t + 210), Math.max(790, t + 290)] : null; if (nextDarkWin && nextDarkWin[1] > 830) nextDarkWin = null; }
      quarrels(); sicken(); hunger(); disasters(); spirit(); crises(); night(); endgame(); nudge();
      for (const x of alive()) if (!x.provs.length) collapse(x, { succ: 0 });
      if (t === T) finish(); // always the last word
      flush(); record();
      if (hands.length) for (let k = 0, done = false; k <= hands.length; k++) { if (k === hands.length) { if (done) amend(); break; } const h = hands[k]; if (h.at === t) done = carryOut(h) || done; }
    }
    function frontOf(w, own, past) { // cells on both sides of the contested border; for a war over water, the facing coasts
      const A1 = w.a.id, B1 = w.b.id, out = []; const touch = (i, id) => { for (let q = 0; q < 6; q++) { const j = nbr[6 * i + q]; if (j >= 0 && (id === -2 ? world.elev[j] < 0 : own[j] === id)) return true; } return false; };
      if (w.style !== "sea") for (let i = 0; i < n; i++) if ((own[i] === A1 && touch(i, B1)) || (own[i] === B1 && touch(i, A1))) out.push(i);
      if (!out.length) { const fought = past === undefined ? w.battles : w.battles.filter((b) => b.tick <= past), last = fought.length ? fought[fought.length - 1].cell : w.e.cell, at = (i) => world.pos[3 * i] * world.pos[3 * last] + world.pos[3 * i + 1] * world.pos[3 * last + 1] + world.pos[3 * i + 2] * world.pos[3 * last + 2]; for (const id of [A1, B1]) { const c = []; for (let i = 0; i < n; i++) if (own[i] === id && touch(i, -2)) c.push([at(i), i]); c.sort((p, q) => q[0] - p[0] || p[1] - q[1]); c.slice(0, 24).forEach((z) => out.push(z[1])); } }
      return out.length ? Int32Array.from(out) : null;
    }
    function record() {
      let sum = 0; for (const p of P) sum += p.pop; popS[t] = sum;
      const now = routes.filter((r) => cities[r.a].alive && cities[r.b].alive), was = routeS[t - 1]; routeS.push(was && was.length === now.length && was.every((r, i) => r.a === now[i].a && r.b === now[i].b && r.kind === now[i].kind) ? was : now);
      const cnt = new Int32Array(civs.length); for (let i = 0; i < n; i++) if (own[i] >= 0) cnt[own[i]]++;
      let gold = 0, warp = 0, inC = 0, stab = 0, top = null; const at = new Set(); wars.forEach((w) => { at.add(w.a); at.add(w.b); });
      for (const x of alive()) { const s = statS[x.id]; let q = 0; x.pop = 0; for (const p of x.provs) { x.pop += p.pop; if (p.city) q++; } s.cells[t] = cnt[x.id]; s.pop[t] = x.pop; s.cities[t] = q; s.tech[t] = techAt(x); inC += x.pop; if (x.golden > t) gold += x.pop; if (at.has(x)) warp += x.pop; stab += x.stab * x.pop; if (!top || x.pop > top.pop) top = x; }
      for (const c of cities) if (c.alive) c.series[t] = Math.max(1, c.pop);
      const dk = night_(), I = inC || 1; techS[t] = lead();
      const raw = clamp(0.12 + warp / I * 0.5 + (plague ? 0.22 : 0) + ash * 0.4 + (dk ? 0.45 - Math.min(0.25, (t - dark.t0) * 0.008) : 0) + (inC ? 0.35 * (0.75 - stab / I) : 0) - gold / I * 0.15, 0, 1); tensS[t] = t ? lerp(tensS[t - 1], raw, 0.3) : raw;
      if (!live) for (const w of allWars) if (w.end === null || w.end === t) w.fronts[t - w.t0] = frontOf(w, own) || w.fronts[t - w.t0 - 1];
      for (const c of cities) { c.owned[t] = own[c.cell]; if (c.alive) c.flags[t] = (c.walled ? 1 : 0) | (c.wonder ? 2 : 0) | (c.p.owner >= 0 && X[c.p.owner].capP === c.p ? 4 : 0) | (c.tier << 3); }
      const w = wars.reduce((m, q) => (!m || q.a.pop + q.b.pop > m.a.pop + m.b.pop ? q : m), null); flagS.push({ dk, gold: gold / I, war: warp / I, top: top ? top.id : -1, w: w ? [w.a.civ.name, w.b.civ.name] : null });
    }

    function amend() { // the decade is written down again after a nudge, except for the curves that lead up to it
      const c = [], o = []; for (const i of touched) if (own[i] !== prev[i]) { c.push(i); o.push(own[i]); prev[i] = own[i]; } touched = [];
      const d = deltas[t]; deltas[t] = [Int32Array.from([...d[0], ...c]), Int16Array.from([...d[1], ...o])]; if (t % KEY === 0) keys[t / KEY] = own.slice();
      const cnt = new Int32Array(civs.length); for (let i = 0; i < n; i++) if (own[i] >= 0) cnt[own[i]]++;
      for (const x of X) { const s = statS[x.id]; if (!x.alive) { if (x.civ.died === yr()) s.cells[t] = s.pop[t] = s.cities[t] = s.tech[t] = 0; continue; } x.pop = 0; let q = 0; for (const p of x.provs) { x.pop += p.pop; if (p.city) q++; } s.cells[t] = cnt[x.id]; s.pop[t] = x.pop; s.cities[t] = q; s.tech[t] = techAt(x); }
      if (!live) for (const w of allWars) if (w.end === null || w.end === t) w.fronts[t - w.t0] = frontOf(w, own) || w.fronts[t - w.t0 - 1];
      for (const c of cities) { c.owned[t] = own[c.cell]; if (c.alive) { if (!c.series[t]) c.series[t] = Math.max(1, c.pop); c.flags[t] = (c.walled ? 1 : 0) | (c.wonder ? 2 : 0) | (c.p.owner >= 0 && X[c.p.owner].capP === c.p ? 4 : 0) | (c.tier << 3); } }
      routeS[t] = routeS[t].filter((r) => cities[r.a].alive && cities[r.b].alive); floorDep = yr() + 0.5;
    }

    // ---- finishing: years, words, ages ------------------------------------------------------------------------
    const YR = A.rng(seed + ":years");
    for (const e of events) { // a year inside the tick; founding, birth and death fall on the round year so that no one acts outside their life
      const y0 = e.tick * STEP, dies = [e.civ, e.other].some((c) => c !== undefined && civs[c].died === y0) || (e.city !== undefined && cities[e.city].pub.died === y0);
      e.year = y0 + (e._nudge !== undefined || e.tick >= T || dies || ["birth", "schism", "city", "war", "conquest", "peace"].includes(e.type) ? 0 : YR.int(0, 9));
    }
    for (let i = events.length; i--;) { const c = events[i]._cause; if (c && c.year > events[i].year) c.year = events[i].year; }
    for (const w of allWars) if (w.end === null) { w.end = T; w.winner = victor(w); }
    const spoken = { told: {}, dealt: {}, used: new Set() }; nameBattles();
    const seq = new Map(events.map((e, i) => [e, i])); events.sort((a, b) => a.year - b.year || seq.get(a) - seq.get(b)); events.forEach((e, i) => (e.id = i));
    const pubCities = cities.map((c) => c.pub); pubCities.forEach((c) => (c.peak = Math.max(1, Math.round(c.peak))));
    let late = null; const lateUse = {}; // lines added while binding the book; they depend on nothing that comes after
    const sayL = (arr) => { const k = arr[0].replace(/\S*[A-Z\d]\S*/g, ""), u = lateUse[k] = lateUse[k] || arr.map(() => 0), low = Math.min(...u), i = late.pick(arr.map((_, j) => j).filter((j) => u[j] === low)); u[i]++; return arr[i]; };
    const nth = {}; // running number within a type, so the storyteller can deal its lines without repeats
    const bind = (e) => { nth[e.type] = (nth[e.type] === undefined ? -1 : nth[e.type]) + 1;
      const civ = civs[e.civ], other = e.other !== undefined ? civs[e.other] : undefined, city = e.city !== undefined ? pubCities[e.city] : undefined, o = { id: e.id, year: e.year, type: e.type, civ: e.civ };
      if (other) o.other = e.other; if (city) o.city = e.city; o.cell = e.cell; o.weight = e.weight; if (e.kind) o.kind = e.kind; if (e.key) o.key = e.key; if (e._cause) o.cause = e._cause.id; if (e.epilogue) o.epilogue = true; if (e._first) o.first = true; if (e._person) o.person = e._person;
      const d = e._title && e._text ? null : Cu.describe(o, { civ: Object.assign({}, civ, { traits: e._tr }), other, city, lang: civ.lang, otherLang: other && other.lang, year: e.year, n: nth[e.type], seed: seed + ":event:" + e.id });
      if (e._nudge !== undefined) { o.nudge = e._nudge; const q = hands[e._nudge].q; if (q.eventId === undefined) q.eventId = e.id; } late = A.rng(seed + ":late:" + e.id); if (e._war) o.war = e._war.id; o.title = e._title || d.title; const o2 = other && the(other), unnamed = other && !e._text && !(d.title + d.text + (e._why || "")).includes(o2.replace(/^the /, "")); o.title = cap(o.title); o.text = ((e._text || d.text) + " " + (e._why || "") + (unnamed ? " " + ({ schism: sayL([`Those who left called themselves ${o2}.`, `The new people took the name of ${o2}.`]), war: sayL([`The other side were ${o2}.`, `Across the line stood ${o2}.`]), conquest: e.kind === "annexed" ? sayL([`That was the end of ${o2} as a country.`, `There was no longer a border with ${o2}, or a government.`]) : sayL([`It had belonged to ${o2}.`, `The losers were ${o2}.`]), peace: sayL([`${cap(o2)} signed the other copy.`, `The other chair was kept for ${o2}.`]) }[e.type] || "") : "")).trim().replace(/\s+/g, " "); return o;
    }, outEvents = events.map(bind);
    let eras = live ? [] : buildEras();
    function buildEras(upto) {
      const N = upto || T + 1;
      // Each age is judged only by what has happened so far, so later events never rename an earlier age.
      const md = [], sd = discoveries.find((d) => d.key === "space"), sp = sd ? sd._e.tick : 9999, known = new Set(discoveries.filter((d) => KEYS.indexOf(d.key) > 1).map((d) => d._e.tick));
      for (let i = 0; i < N; i++) { const f = flagS[i], L = techS[i]; md.push(f.dk ? "dark" : i >= sp ? "stellar" : i < 95 || L < 1 ? "dawn" : L >= 8 && f.war < 0.6 ? (f.gold > 0.45 ? "golden" : "industrial") : f.war > 0.5 ? "strife" : f.gold > 0.33 ? "golden" : "growth"); }
      const out = [{ m: md[0], a: 0 }]; let was = md[0], held = 0, fresh = false, lastAge = false;
      for (let i = 1; i < N; i++) {
        const c = out[out.length - 1], len = i - c.a, m = md[i]; held = m === was ? held + 1 : 1; was = m; if (known.has(i)) fresh = true;
        const close = plan && !lastAge && i === (plan.at || (plan.kind === "empire" ? 925 : -1)) && m !== "dark" && m !== "stellar";
        const turn = m !== c.m && (m === "dark" || m === "stellar" || c.m === "dark" || c.m === "dawn" || (len >= 13 && held >= 6));
        if (close) lastAge = true; if (close || turn || (fresh && len >= 34 && m === c.m && m !== "dark" && m !== "dawn")) { out.push({ m, a: i, close }); fresh = false; }
      }
      out.forEach((q, i) => (q.b = i + 1 < out.length ? out[i + 1].a : N));
      const AGE = ["the First Fires", "the First Fields", "Bronze", "the Written Word", "Sails", "Iron", "Questions", "the Printed Page", "Steam", "the Electric Light", "Wings", "the Open Sky"], used = {}, series = new Array(N); let lastK = -1;
      const uniq = (s) => { used[s] = (used[s] || 0) + 1; return used[s] === 1 ? s : s.replace(/^The /, ["", "", "The Second ", "The Third ", "The Fourth "][Math.min(4, used[s])]); }, nice = (s) => s.replace(/^the /i, "");
      for (const r of out) {
        const top = flagS[r.a].top, who = top >= 0 ? nice(civs[top].name) : "", k = clamp(Math.floor(techS[r.a]), 0, 11); let s;
        if (r.m === "dark") { const D = darks.find((d) => d.t0 <= r.a && (d.t1 || N) > r.a) || {}; s = D.final ? "The Last Evening" : { plague: "The Great Silence", ash: "The Ash Winters", overreach: "The Long Dark", drought: "The Dust Years", war: "The Burnt Centuries" }[D.kind] || "The Long Dark"; }
        else if (r.m === "stellar") s = "The Age of the Open Sky"; else if (r.m === "dawn") s = "The First Fires"; else if (r.m === "golden") s = `The ${who} Summer`;
        else if (r.m === "strife") { const w = flagS[r.a].w; s = w ? `The Wars of the ${nice(w[0])} and the ${nice(w[1])}` : "The Broken Borders"; }
        else s = k !== lastK && !used["The Age of " + AGE[k]] ? "The Age of " + AGE[k] : `The ${who} Centuries`; if (r.m === "growth" || r.m === "industrial") lastK = k;
        if (r.close) s = { garden: "The Quiet", concord: "The Long Table", empire: "The One Map", standoff: "The Long Line", ember: "The Second Morning", city: "The Gathering In" }[plan.kind] || s;
        s = uniq(s); for (let i = r.a; i < r.b; i++) series[i] = { name: s, mood: r.m, tension: +tensS[i].toFixed(3), tech: clamp(Math.floor(techS[i]), 0, 11) };
      }
      return series;
    }

    // ---- wars as the viewer sees them -------------------------------------------------------------------------
    function composed(z, V, U, c, at, df, Q, dealt, here) {
      const deal = (l) => { const u = dealt[l[0]] = dealt[l[0]] || l.map(() => 0); let f = l.map((_, i) => i).filter((i) => !here.has(l[i])); if (!f.length) f = l.map((_, i) => i); const low = Math.min(...f.map((i) => u[i])), k = Q.pick(f.filter((i) => u[i] === low)); u[k]++; here.add(l[k]); return l[k]; };
      const when = deal(["In the first frost", "On the longest day of the year", "Two days after the harvest", "In a week of fog", "Under a thin moon", "In the lambing season", "On a market day", "After nine days of rain", "In the hottest summer anyone could name", "Between two snowfalls", "Before the ferries ran", "On the eve of a wedding", "While the barley was still green", "At the turn of the tide", "In the month of the red leaves", "During an eclipse", "On a morning loud with geese"]);
      if (z.kind === "siege") return z.taken !== null
        ? `${when}, ${c} ${deal(["gave in to", "was carried by", "opened to", "lost its east wall to", "was talked into surrender by", "was starved out by"])} ${at}. ${deal(["The bells were melted before the week was out.", "The bakers were back at work by evening.", "They kept the mayor on, since he knew where things were.", "The storks stayed.", "The tax rolls survived, to general regret.", "Nobody could find the key to the granary, which was empty.", "The new garrison complained of the stairs.", "The street names were changed, and changed back within a generation.", "A third of the houses had no roof by then.", "The schoolmaster went on with the lesson."])}`
        : `${when}, ${at} ${deal(["gave up on", "were thrown back from", "broke camp before", "made their last attempt on", "quarrelled among themselves outside", "ran short of bread below"])} ${c}. ${deal(["The gate was not opened again until spring.", "Their trenches make good duck ponds.", "The town planted beans in the breach.", "The wall has been patched in a different colour ever since.", "It is still a holiday there.", "The tents they left became a season of trousers.", "One ladder was kept, and is used for the pears.", "The defenders slept for two days.", "The dead were counted twice, in the hope of a mistake.", "The well by the north gate never ran clear again."])}`;
      if (z.kind === "landing") return `${when}, ${at} ${z.taken !== null ? deal(["came in on the swell and held the beach", "landed under the cliffs and climbed", "ran their ships straight onto the sand"]) : deal(["were driven back into the surf", "lost their boats on the bar", "found the whole shore awake"])}. ${deal(["The nets were ruined for a season.", "Oars washed up for years.", "The gulls did well.", "A chapel to nobody in particular stands there now.", "The lighthouse keeper wrote it all down, and the time.", "Somebody's drum floated as far as the next bay."])}`;
      if (z.winner === null) return `${when}, both sides ${deal(["fought to a standstill", "wore each other out", "claimed the field and left it", "lost more than they would say"])}. ${deal(["The crows were impartial.", "The plough still turns up buckles.", "A truce was held for the dead, and nobody wanted to end it.", "The nearest village charged both for water."])}`;
      return `${when}, ${V.replace(/^The /, "the ")} ${deal(["drove off", "outlasted", "surprised", "got behind", "broke the line of", "turned the flank of", "outmarched", "wore down"])} ${U}. ${deal(["The stream there had a different name afterwards.", "It was decided by about forty people and a gate.", "The farmer sent a bill to both sides.", "Neither general had slept.", "The songs about it are longer than it was.", "It cost more than the valley was worth.", "Boots were taken from the dead, and then taken again.", "Somebody planted poplars there, one for each captain.", "The standard was found years later, as a curtain.", "By night the field was full of people looking for people.", "The wounded of both sides shared one barn.", "A dog belonging to neither army followed the winners home.", "The horses were the first to know."])}`;
    }
    function nameWar(w, front) { // known from the first day, so it can only speak of what is known on the first day
      const Q = A.rng(`${seed}:war:${w.id}:${w.a.id}:${w.b.id}`), k = pk(w.a.id, w.b.id), adj = (x) => x.civ.name.replace(/^the /i, ""), o = [], g = w.grudge && w.grudge.type, nth = allWars.filter((q) => pk(q.a.id, q.b.id) === k).length;
      if (!w.name) {
        const c = w.b.provs.filter((p) => p.city).sort((p, q) => dot(q.c, P[G.prov[front]].c) - dot(p.c, P[G.prov[front]].c))[0], place = c ? c.city.name : null;
        if (nth === 2 || nth === 3) o.push(`The ${nth === 2 ? "Second" : "Third"} ${adj(w.a)} War`); if (g === "collapse") o.push("The War of the " + Q.pick(["Two Seals", "Two Heirs", "Broken Crown", "Empty Chair"])); if (g === "schism") o.push("The War of the " + Q.pick(["Cousins", "Brothers", "Divided Table", "Two Calendars"]));
        if (w.style === "raid") o.push(`The ${adj(w.a)} Raids`, `The ${Q.pick(THING)} Raids`); if (w.style === "grind") o.push(`The Long ${Q.pick(THING)} War`, `The Long ${Q.pick(THING)} War`, `The War of the ${Q.pick(THING)}s`.replace("ys", "ies")); if (w.style === "sea") o.push(`The ${adj(w.a)} Landings`, `The War of the ${Q.pick(["Narrow Water", "Far Shore", "Black Sails", "Hundred Hulls", "Drowned Banners"])}`);
        if (place) o.push(`The War for ${place}`, `The ${place} War`); o.push(`The ${Q.pick(THING)} War`, `The ${Q.pick(["Winter", "Harvest", "Midsummer", "Thaw"])} War`, `The ${adj(w.a)}–${adj(w.b)} War`);
        for (let i = 0; i < 40 && (!w.name || warNames.has(w.name)); i++) w.name = i < 20 ? Q.pick(o) : `The ${Q.pick(THING)} War of ${adj(w.b)}`;
      }
      warNames.add(w.name); if (!w.e._title) w.e._title = w.name;
    }
    function nameBattles() {
      const { told, dealt, used } = spoken, list = []; allWars.forEach((w) => { w.battles.sort((p, q) => p.year - q.year); w.seenAt = w.seenAt || new Map(); w.here = w.here || new Set(); w.battles.forEach((z, i) => z.line || list.push([z, w, i])); });
      list.sort((p, q) => p[0].year - q[0].year || p[1].id - q[1].id || p[2] - q[2]);
      {
        for (const [z, w] of list) {
          const Q = A.rng(`${seed}:battle:${w.id}:${z.year}:${z.cell}`), seenAt = w.seenAt, here = w.here;
          const at = X[z.attacker], df = at === w.a ? w.b : w.a, c = z.city !== null ? cities[z.city].name : null, spot = c || (z.kind === "sea" ? Q.pick([at, df]).civ.lang.placeName("water:" + z.cell, "ocean") : df.civ.lang.placeName("field:" + z.cell, world.river[z.cell] > 0.2 ? "river" : world.biome[z.cell] === 10 ? "mountain" : [4, 5, 9].includes(world.biome[z.cell]) ? "forest" : "plain")), again = (seenAt.get(spot) || 0) + 1; seenAt.set(spot, again);
          z.name = (again > 1 ? { 2: "Second ", 3: "Third " }[again] || "Last " : "") + { siege: "Siege of ", sea: "Battle off ", landing: "Landing at ", storm: Q.chance(0.5) ? "Taking of " : "Battle of ", field: "Battle of " }[z.kind] + spot; if (z.kind === "storm" && z.taken === null) z.name = z.name.replace("Taking", "Defence");
          const win = z.winner === null ? null : X[z.winner], lose = win === at ? df : at, V = win && cap(the(win.civ)), U = win && the(win === null ? at.civ : lose.civ), lines = z.kind === "siege" ? (z.taken !== null ? [`${V} were inside ${c} before the bread was baked.`, `${c} opened its gates to ${the(at.civ)} once the wells failed.`, `${V} came through the wall of ${c} at the one place everyone had said to mend.`, `The keys of ${c} were handed to ${the(at.civ)} by a clerk, who asked for a receipt.`, `A baker of ${c} knew a second way in, and had a grievance.`, `After the third month ${c} ate its last mule, and sent out a man with a white tablecloth.`, `${V} took ${c} street by street, and in one street, chair by chair.`, `The garrison of ${c} had not been paid since spring, and ${the(at.civ)} had brought money.`, `${c} fell on a feast day. The tables were already laid.`, `A river was turned aside, and ${the(at.civ)} walked into ${c} along the bed of it.`, `The gate of ${c} was closed. The gate beside it, for the milk, was not.`, `${cap(the(df.civ))} left ${c} by night with their boots in their hands.`, `The oldest wall of ${c} fell down by itself, out of tact.`, `${V} promised ${c} that nothing would be taken, and took ${c}.`, `Smoke hid the ladders. ${c} was ${the(at.civ)}'s by the time it cleared.`, `The siege of ${c} ended when both sides ran out of soup, and ${the(at.civ)} sent for more.`] : [`${c} held. ${cap(the(at.civ))} counted their ladders and went home.`, `${V} threw the last roof tiles of ${c}, and they were enough.`, `Rain, fever and ${the(df.civ)} saved ${c}, in that order.`, `The walls of ${c} were lower in the morning, but still walls.`, `The people of ${c} rang every bell at once, and the besiegers thought help had come. The next day it did.`, `${cap(the(at.civ))} ran out of winter before ${c} ran out of flour.`, `A herd of goats was driven out of ${c} at night with lamps on their horns. It looked like an army.`, `${cap(the(at.civ))} offered good terms. ${c} sent back a cheese, to show how much was left.`, `The great engine of ${the(at.civ)} sank to its axles outside ${c}. Children played on it for years.`, `Half of ${c} burned. The other half stood on the wall.`, `${cap(the(at.civ))} got as far as the fish market of ${c}, and no further.`, `The grandmothers of ${c} boiled everything that would boil.`, `Fever went through the camp outside ${c}, and the camp went home.`, `${c} was saved by a wet spring and a stubborn miller.`])
            : z.kind === "sea" ? (win ? [`${V} had the wind, and ${U} had the rocks.`, `${U} lost ${words(Q.int(9, 60))} ships before noon. The fishing was poor for years.`, `${V} burned the fleet of ${U} at anchor, and saw their own faces by it.`, `${V} sent in old boats full of burning tar. ${U} had tied theirs together.`, `${U} turned for home too late, across the tide.`, `${V} rowed with muffled oars, and were among ${the(lose.civ)} before the watch had finished its song.`, `The flagship of ${U} is still down there. On calm days the fishermen say they can see the lamps.`] : [`Fog came down, and both fleets sank a number of their own.`, `Both sides rowed home and reported a victory.`, `The wind dropped, and the crews shouted at each other until dark.`, `They passed in the night, twice, and each reported the other sunk.`])
              : z.kind === "landing" ? (z.taken !== null ? [`${V} came ashore in the dark and were eating breakfast by the time ${U} arrived.`, `The surf took one boat in five. ${V} landed the rest.`, `${V} landed two bays away from where they were expected, and walked over with wet feet.`, `A fisherman showed ${the(at.civ)} the channel. He was well paid, and moved.`, `The beach was empty but for a man looking for driftwood. He is remembered as the garrison.`, `${V} burned their boats behind them, so that nobody would keep looking round.`] : [`${U} were met on the beach and got no further than the seaweed.`, `The tide went out behind ${the(at.civ)}, and ${the(df.civ)} came down from the dunes.`, `Half the boats of ${the(at.civ)} never found the bay. The other half wished they had not.`, `${cap(the(df.civ))} had moved the beacon a mile along the cliff.`, `${cap(the(at.civ))} held the beach for a night, and were gone by breakfast.`])
                : win ? [`${V} held the hill, and by evening it was the only thing worth holding.`, `${U} broke at the ford. Their drums were still being found in the reeds a century later.`, `${V} won by staying a little longer than was sensible.`, `The left wing of ${U} went to look for water and met ${the(win.civ)}.`, `It was over by midday. ${V} spent the afternoon being surprised.`, `${U} had the better horses. ${V} had the bog.`, `A sunken lane decided it. ${V} knew it was there.`, `${V} came out of the rain from the wrong direction, which turned out to be the right one.`, `The commander of ${U} had a cold and a plan with nine parts.`, `${V} lost the morning, most of their boots and none of their nerve.`, `For an hour ${the(win.civ)} and ${U} could hear each other and see nothing. Then the fog lifted.`, `${U} were asleep. ${V} were very quiet about it.`, `Every village nearby has a different account. In all of them ${the(win.civ)} are taller.`, `${V} set fire to the dry grass and the wind did as it was told.`, `The reserve of ${U} arrived in time to help carry people home.`, `${V} took the bridge, lost it, took it again and then broke it.`, `Two brothers fought there, one for ${the(win.civ)} and one for ${U}. They are buried under one stone.`, `${U} advanced in excellent order into a marsh.`, `${V} paid for the field with a third of the men who crossed it.`, `A cloud of bees came down on ${U} at the worst moment. ${V} still put bees on their shields.`, `${U} mistook a retreat for a retreat.`, `${V} fought with the sun behind them, having got up early to arrange it.`, `The drummers of ${U} beat the wrong signal, and half the line went home.`, `Snow fell all day. ${V} were the ones still standing up in it.`, `${U} spent their arrows on a row of scarecrows.`, `The baggage of ${U} was taken first, and after that nobody's heart was in it.`, `${V} crossed upstream, where the maps said nobody could.`, `It was won by the cooks of ${the(win.civ)}, who had been told to stay behind and had not listened.`, `${U} held until dusk, and then there was no one to tell to hold.`, `A horse came back to the camp of ${U} alone, and everyone knew.`, `${V} buried both sides, and took four days over it.`] : [`Neither side would leave the field, and in the end neither side could.`, `Night ended it. Both camps sang, to show that they could.`, `A storm broke over both armies and sent them home like children.`, `They fought until neither could remember whose hill it was.`, `Both generals wrote home that it had gone as planned.`, `The river rose between them and settled the matter for that year.`];
          const key = z.kind === "storm" || z.kind === "field" ? "field" + (win ? 1 : 0) : z.kind + (z.taken !== null ? 1 : 0) + (win ? 1 : 0), use = (told[key] = told[key] || lines.map(() => 0));
          let free = lines.map((_, i) => i).filter((i) => !here.has(key + i)); if (!free.length) { z.line = `${z.name.replace(/^(Second|Third|Last) /, "The $1 ").replace(/^(Siege|Battle|Landing|Taking|Defence)/, "The $&")} went ${win ? "to " + the(win.civ) : "to nobody"}.`; continue; }
          if (Math.min(...free.map((i) => use[i])) > 0 && z.kind !== "sea") { let l = ""; for (let i = 0; i < 12 && (!l || used.has(l)); i++) l = composed(z, V, U, c, the(at.civ), the(df.civ), Q, dealt, here); used.add(l); z.line = cap(l); continue; } // the good stories are used up: tell it plainly, in new words
          const low = Math.min(...free.map((i) => use[i])), k2 = Q.pick(free.filter((i) => use[i] === low)); use[k2]++; here.add(key + k2); z.line = cap(lines[k2]);
        }
      }
    }
    const pubBattle = (z) => ({ year: z.year, cell: z.cell, winner: z.winner, size: z.size, city: z.city, kind: z.kind, attacker: z.attacker, taken: z.taken, name: z.name, line: z.line.replace(/([.!?] )the /g, "$1The ") });
    const pubWars = allWars.map((w) => ({ id: w.id, a: w.a.id, b: w.b.id, start: w.t0 * STEP, end: w.end * STEP, winner: w.winner ? w.winner.id : null, name: w.name, style: w.style, eventId: w.e.id, battles: w.battles.map(pubBattle) }));
    const warT = Array.from({ length: N }, () => []), marT = Array.from({ length: N }, () => []); // what is under way in each decade
    pubWars.forEach((w) => { for (let i = w.start / STEP; i < Math.max(w.end / STEP, w.start / STEP + 1); i++) warT[i].push(w); });
    marches.sort((p, q) => p.dep - q.dep || p.id - q.id).forEach((m) => { for (let i = Math.floor(m.dep / STEP); i <= Math.min(T, Math.floor(m.until / STEP)); i++) marT[i].push(m); });

    // ---- the live world: one tick after another --------------------------------------------------------------
    let bound = 0; const lastT = () => (live ? Math.max(0, t) : T), pubDisc = [], pubDark = [];
    function writeDown() { // after some ticks: what happened gets its year, its words and its number, once and for all
      const fresh = events.splice(bound);
      for (const e of fresh) { const y0 = e.tick * STEP; e.year = !e.tick || ["birth", "schism", "city", "war", "conquest", "peace"].includes(e.type) || (civs[e.civ].died === y0) || (e.other !== undefined && civs[e.other].died === y0) || (e.city !== undefined && cities[e.city].pub.died === y0) ? y0 : y0 - YR.int(0, 8); }
      for (const e of fresh) { if (e._cause && e._cause.year > e.year) e.year = e._cause.year; for (const c of e._from || []) if (c.year > e.year) e.year = c.year; }
      const at = new Map(fresh.map((e, i) => [e, i])); fresh.sort((a, b) => a.year - b.year || at.get(a) - at.get(b)).forEach((e) => { e.id = events.length; events.push(e); }); bound = events.length; nameBattles();
      for (const e of fresh) outEvents.push(bind(e)); eras = buildEras(t + 1);
      for (; pubDisc.length < discoveries.length;) { const d = discoveries[pubDisc.length]; pubDisc.push({ year: d._e.year, civ: d.civ, name: d.name, key: d.key }); }
      for (; pubCities.length < cities.length;) pubCities.push(cities[pubCities.length].pub); pubCities.forEach((c) => (c.peak = Math.max(1, Math.round(c.peak))));
      for (const w of allWars) {
        let q = pubWars[w.id]; if (!q) pubWars.push((q = { id: w.id, a: w.a.id, b: w.b.id, start: w.t0 * STEP, end: 0, winner: null, name: w.name, style: w.style, eventId: w.e.id, battles: [], running: true })); if (!q.running) continue;
        for (; q.battles.length < w.battles.length;) q.battles.push(pubBattle(w.battles[q.battles.length])); q.end = (w.end === null ? t : w.end) * STEP; if (w.end !== null) { q.running = false; q.winner = w.winner ? w.winner.id : null; }
        for (let i = Math.max(w.t0, w.shown || 0); i <= t && (w.end === null || i < Math.max(w.end, w.t0 + 1)); i++) { warT[i].push(q); w.shown = i + 1; }
      }
      for (const m of marches.splice(0)) for (let i = Math.floor(m.dep / STEP); i <= Math.min(T, Math.floor(m.until / STEP)); i++) marT[i].push(m);
      return fresh;
    }
    let marchId = 0;
    if (live) t = -1;

    // ---- fast lookups -----------------------------------------------------------------------------------------
    const tk = (y) => { y = +y || 0; return y <= 0 ? 0 : y >= lastT() * STEP ? lastT() : Math.floor(y / STEP); };
    const fr = (y) => { y = +y || 0; return y <= 0 || y >= lastT() * STEP ? 0 : y / STEP - Math.floor(y / STEP); };
    const api = {
      seed, years: YEARS, step: STEP, civs, cities: pubCities, events: outEvents, ending,
      discoveries: live ? pubDisc : discoveries.map((d) => ({ year: d._e.year, civ: d.civ, name: d.name, key: d.key })),
      nudges: hands.map((h) => h.q),
      darkAges: live ? pubDark : darks.map((d) => ({ start: d.t0 * STEP, end: (d.t1 || T) * STEP, kind: d.kind, event: d.e.id })),
      ownerAt(year, out) {
        out = out || new Int16Array(n); const i = tk(year), k = Math.floor(i / KEY); out.set(keys[k]);
        for (let j = k * KEY + 1; j <= i; j++) { const c = deltas[j][0], o = deltas[j][1]; for (let q = 0; q < c.length; q++) out[c[q]] = o[q]; } return out;
      },
      cityPop(id, year) { const c = cities[id]; year = +year || 0; if (!c || year < c.pub.founded || (c.pub.died !== null && year >= c.pub.died)) return 0; const i = tk(year), a = c.series[i], b = i < lastT() ? c.series[i + 1] : a; return Math.max(1, Math.round(b ? a + (b - a) * fr(year) : a)); },
      civStats(id, year) { const s = statS[id], i = tk(year); return s ? { cells: s.cells[i], pop: Math.round(s.pop[i]), cities: s.cities[i], tech: s.tech[i] } : { cells: 0, pop: 0, cities: 0, tech: 0 }; },
      wars: pubWars,
      warsAt(year) { return warT[tk(year)]; },
      front(id, year) { const w = allWars[id]; if (!w) return new Int32Array(0); const i = clamp(tk(year), w.t0, w.end === null ? lastT() : w.end) - w.t0; if (live && !w.fronts[i]) { const o = this.ownerAt((w.t0 + i) * STEP); w.fronts[i] = frontOf(w, o, w.t0 + i) || (i ? this.front(id, (w.t0 + i - 1) * STEP) : new Int32Array(0)); } return w.fronts[i]; },
      armies(year) {
        year = +year || 0; const out = []; for (const m of marT[tk(year)]) if (year >= m.dep && year <= m.until) out.push({ id: m.id, war: m.war, civ: m.civ, from: m.from, to: m.to, t: year >= m.arr ? 1 : (year - m.dep) / (m.arr - m.dep), size: m.size, kind: m.kind, path: m.path });
        if (out.length > 40) { out.sort((p, q) => q.size - p.size || p.id - q.id); out.length = 40; } return out;
      },
      cityState(id, year) { // a ruin keeps the tier it had at its height, and no owner
        const c = cities[id]; year = +year || 0; const o = { pop: 0, tier: 0, owner: null, state: "unfounded", walls: false, wonder: false, capital: false, port: false }; if (!c || year < c.pub.founded) return o;
        o.port = c.port; o.wonder = c.wonder && !!(c.flags[Math.min(tk(year), c.pub.died === null ? lastT() : c.pub.died / STEP - 1)] & 2);
        if (c.pub.died !== null && year >= c.pub.died) { o.tier = c.best; o.state = "ruined"; o.walls = c.walled; for (const f of c.fires) if (year >= f[0] && year < f[1]) o.state = "burning"; return o; }
        const i = tk(year), f = c.flags[i], own1 = c.owned[i]; o.pop = this.cityPop(id, year); o.tier = f >> 3; o.owner = own1 >= 0 ? own1 : null; o.walls = !!(f & 1); o.capital = !!(f & 4);
        const lo = c.series[Math.max(c.pub.founded / STEP, i - 2)], hi = c.series[Math.min(lastT(), i + 1)] || c.series[i], k = hi / lo; o.state = k > 1.06 ? "growing" : k < 0.94 ? "shrinking" : "stable";
        for (const s of c.fires) if (year >= s[0] && year < s[1]) o.state = "burning"; for (const s of c.sieges) if (year >= s[0] && year < s[1]) o.state = "besieged"; return o;
      },
      worldPop(year) { const i = tk(year), a = popS[i], b = i < lastT() ? popS[i + 1] : a; return Math.round(a + (b - a) * fr(year)); },
      era(year) { return eras[tk(year)]; },
      routes(year) { return routeS[tk(year)]; }
    };
    if (!live) return api;
    Object.defineProperty(api, "years", { get: () => lastT() * STEP, enumerable: true });
    return { // the tools for the caller; peoples here are the private records, x.civ is the public one
      api, world, seed, G, P, X, civs, cities, events, wars, allWars, truce, firsts, discoveries, KEYS, DENS, TIERS, DIS, curve, dot,
      get t() { return t; }, get routes() { return routes; }, get R() { return R; }, met, heard,
      begin() { t++; }, end() { flush(); record(); }, writeDown, holdArmies() { floorDep = t * STEP + 0.5; },
      ev, say, the, cap, words, person, nm, alive, own, yr, take, release, found, ruin, newCiv, die, moveCap, biggest, capCity, grow, learned, trade, landD, schism, declare, closeWar, victor, frontCell, targets, roads, march, bulk, setCell, techAt, ART, kin, note, recent, nearProv
    };
  }
  A.History = { create, KEYS, provincesOf };
})(typeof window !== "undefined" ? window : globalThis);
