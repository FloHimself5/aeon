// How every people looks: city plan, roof line, walls, colours, patterns, dress, ships, fields, banners. Pure and deterministic.
// A style is a small set of numbers and choices (its gene). Age and mixing are computed from it afresh each time, so replay never drifts.
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, r4 = (x) => Math.round(x * 1e4) / 1e4;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ---------------------------------------------------------------- colour (OKLab, so that mixing paint looks like mixing paint) */
  const toLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)), toS = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  function labLin(c) { // OKLab -> linear rgb, unclamped
    const l = Math.pow(c[0] + 0.3963377774 * c[1] + 0.2158037573 * c[2], 3), m = Math.pow(c[0] - 0.1055613458 * c[1] - 0.0638541728 * c[2], 3), s = Math.pow(c[0] - 0.0894841775 * c[1] - 1.291485548 * c[2], 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  }
  function linLab(r) { const l = Math.cbrt(0.4122214708 * r[0] + 0.5363325363 * r[1] + 0.0514459929 * r[2]), m = Math.cbrt(0.2119034982 * r[0] + 0.6806995451 * r[1] + 0.1073969566 * r[2]), s = Math.cbrt(0.0883024619 * r[0] + 0.2817188376 * r[1] + 0.6299787005 * r[2]);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; }
  const inGamut = (c) => { const r = labLin(c); return r.every((v) => v > -0.002 && v < 1.002); };
  function fit(c) { if (inGamut(c)) return c; let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (inGamut([c[0], c[1] * m, c[2] * m])) lo = m; else hi = m; } return [c[0], c[1] * lo, c[2] * lo]; }
  const lin = (c) => labLin(fit(c)).map((v) => clamp(v)), hex = (c) => "#" + lin(c).map((v) => Math.round(toS(v) * 255).toString(16).padStart(2, "0")).join("");
  const unhex = (h) => linLab([1, 3, 5].map((i) => toLin(parseInt(h.slice(i, i + 2), 16) / 255)));
  const lch = (L, C, h) => { const a = (h * Math.PI) / 180; return [L, C * Math.cos(a), C * Math.sin(a)]; }, hueOf = (c) => (Math.atan2(c[2], c[1]) * 180) / Math.PI, chroma = (c) => Math.hypot(c[1], c[2]);
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), shift = (c, dL, kC = 1, dh = 0) => lch(clamp(c[0] + dL, 0.12, 0.97), chroma(c) * kC, hueOf(c) + dh);
  const de = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const SEE = { // linear rgb, after Vienot 1999 and Brettel 1997 (tritan simplified to one plane)
    normal: null, protan: [0.11238, 0.88762, 0, 0.11238, 0.88762, 0, 0.00401, -0.00401, 1], deutan: [0.29275, 0.70725, 0, 0.29275, 0.70725, 0, -0.02234, 0.02234, 1], tritan: [1, 0.1446, -0.1446, 0, 0.85924, 0.14076, 0, 0.85924, 0.14076] };
  const see = (c, eye) => { const m = SEE[eye]; if (!m) return c; const r = lin(c); return linLab([0, 3, 6].map((i) => clamp(m[i] * r[0] + m[i + 1] * r[1] + m[i + 2] * r[2]))); };

  /* ---------------------------------------------------------------- vocabulary */
  // Roofs are three rings above the eave, each with x scale (along the ridge), z scale and height. Any blend of two roofs is a roof.
  const ROOFS = { // msx msz mh  usx usz uh  tsx tsz th   eave sag lean   pitch from..to   round?
    gable: [1, 0.5, 0.5, 1, 0.25, 0.75, 1, 0.03, 1, 0, 0, 0, 0.42, 0.85, 0], hip: [0.76, 0.52, 0.5, 0.62, 0.27, 0.75, 0.5, 0.03, 1, 0, 0, 0, 0.4, 0.75, 0.1],
    spire: [0.56, 0.56, 0.42, 0.27, 0.27, 0.73, 0.03, 0.03, 1, 0, 0, 0, 0.95, 1.7, 0.5], parapet: [0.9, 0.9, 1, 0.84, 0.84, 0.35, 0.8, 0.8, 0.35, 0.1, 0, 0, 0.14, 0.26, 0.35],
    dome: [0.93, 0.93, 0.45, 0.66, 0.66, 0.82, 0.16, 0.16, 1, 0, 0, 0, 0.42, 0.62, 0.9], hive: [0.94, 0.94, 0.4, 0.68, 0.68, 0.78, 0.14, 0.14, 1, 0, 0, 0, 0.9, 1.35, 0.95],
    vault: [1, 0.86, 0.55, 1, 0.52, 0.86, 1, 0.1, 1, 0, 0, 0, 0.36, 0.6, 0], shed: [1, 0.62, 0.42, 1, 0.34, 0.72, 1, 0.05, 1, 0, 0, 0.47, 0.45, 0.8, 0],
    lantern: [0.5, 0.48, 0.4, 0.5, 0.48, 0.72, 0.05, 0.05, 1, 0, 0, 0, 0.8, 1.25, 0.2], step: [0.66, 0.62, 0.12, 0.62, 0.58, 0.95, 0.5, 0.46, 1, 0.05, 0, 0, 0.4, 0.62, 0.15],
    mansard: [0.86, 0.8, 0.7, 0.68, 0.56, 0.88, 0.4, 0.1, 1, 0, 0, 0, 0.55, 0.85, 0.05], tent: [0.46, 0.42, 0.34, 0.2, 0.18, 0.66, 0.03, 0.03, 1, 0, 0, 0, 0.8, 1.3, 0.35],
    vale: [1, 0.66, 0.66, 1, 0.34, 0.38, 1, 0.05, 0.12, 0.95, 0, 0, 0.32, 0.5, 0], horn: [1, 0.52, 0.45, 1, 0.26, 0.72, 1.08, 0.04, 1, 0, 0.42, 0, 0.45, 0.72, 0],
    whale: [0.86, 0.72, 0.5, 0.72, 0.42, 0.8, 0.5, 0.06, 1, 0, -0.4, 0, 0.5, 0.8, 0.15],
  };
  const RN = ["msx", "msz", "mh", "usx", "usz", "uh", "tsx", "tsz", "th", "eave", "sag", "lean"];
  const ROOFWORD = { gable: "ridged", hip: "hipped", spire: "steep pointed", parapet: "flat, walled", dome: "low domed", hive: "tall beehive", vault: "barrel", shed: "one-sided", lantern: "two-step lantern", step: "stepped", mansard: "broken-backed", tent: "sweeping tent", vale: "inward-folding", horn: "horned saddle", whale: "whale-backed" };
  const COVER = { // L, C, hue; how much of the people's own pigment it takes
    thatch: [0.7, 0.075, 82, 0.12], bark: [0.42, 0.045, 52, 0.25], shingle: [0.58, 0.03, 70, 0.3], slate: [0.45, 0.022, 250, 0.3], tile: [0.56, 0.11, 42, 0.85], turf: [0.55, 0.085, 122, 0.05], hide: [0.6, 0.055, 64, 0.25], plaster: [0.84, 0.035, 82, 0.25], cloth: [0.72, 0.05, 75, 0.6], glaze: [0.6, 0.09, 175, 1] };
  // cover: what the first ages put on the roof. later: what the walls become once lime, tile and glaze are known. top: the roofs of those ages.
  const MATS = { // wall colours [L, C, hue], covers, roofs, wall taper, chance of round houses, height
    reed: { c: [[0.74, 0.075, 88], [0.65, 0.06, 74], [0.78, 0.055, 95]], cover: { thatch: 5, bark: 1 }, later: { reed: 2, timber: 2, lime: 2 }, top: { thatch: 2, shingle: 2, tile: 2 }, roof: { vault: 3, whale: 3, hive: 2, gable: 2, horn: 2, tent: 1 }, taper: [0.9, 1.1], round: 0.3, h: [0.5, 0.75] },
    timber: { c: [[0.46, 0.055, 52], [0.57, 0.065, 62], [0.39, 0.03, 60], [0.63, 0.03, 80], [0.5, 0.08, 40]], cover: { shingle: 3, bark: 2, turf: 1.5, thatch: 1 }, later: { timber: 4, lime: 2 }, top: { shingle: 3, tile: 3, slate: 1 }, roof: { gable: 3, horn: 2, shed: 2, mansard: 3, spire: 2, lantern: 2, whale: 1, hip: 1 }, taper: [0.94, 1.12], round: 0.08, h: [0.6, 1] },
    clay: { c: [[0.7, 0.08, 60], [0.61, 0.09, 45], [0.78, 0.06, 78], [0.63, 0.075, 50], [0.55, 0.06, 58]], cover: { plaster: 3, thatch: 2 }, later: { clay: 4, lime: 3 }, top: { plaster: 3, tile: 3, glaze: 1 }, roof: { parapet: 4, step: 3, hive: 2, vault: 2, vale: 2, dome: 1, hip: 1 }, taper: [0.74, 0.92], round: 0.35, h: [0.7, 1.15] },
    stone: { c: [[0.66, 0.02, 90], [0.55, 0.018, 250], [0.75, 0.035, 82], [0.6, 0.04, 66]], cover: { slate: 3, turf: 1.5, thatch: 1.2, plaster: 1 }, later: { stone: 4, lime: 1.5 }, top: { slate: 4, tile: 2, plaster: 0.6 }, roof: { hip: 3, gable: 1, spire: 2, step: 3, mansard: 2, lantern: 2, parapet: 1, dome: 1 }, taper: [0.78, 0.96], round: 0.22, h: [0.75, 1.2] },
    felt: { c: [[0.82, 0.025, 85], [0.6, 0.05, 64], [0.69, 0.055, 70]], cover: { cloth: 4, hide: 3 }, later: { felt: 1, clay: 2, lime: 2, timber: 1 }, top: { cloth: 2, tile: 2, shingle: 1, plaster: 1 }, roof: { tent: 3, vale: 2, whale: 2, horn: 2, lantern: 2, vault: 1 }, taper: [0.9, 1.08], round: 0.3, h: [0.55, 0.8] },
    snow: { c: [[0.92, 0.015, 235], [0.87, 0.022, 225], [0.9, 0.015, 90]], cover: { hide: 3, turf: 1, slate: 1 }, later: { snow: 1, stone: 2, lime: 2 }, top: { slate: 3, shingle: 1, glaze: 1 }, roof: { vault: 3, step: 3, shed: 2, lantern: 2, tent: 2, whale: 2 }, taper: [0.74, 0.92], round: 0.4, h: [0.6, 0.85] },
    turf: { c: [[0.5, 0.06, 115], [0.48, 0.045, 78], [0.57, 0.055, 102]], cover: { turf: 4, thatch: 1.5, shingle: 1 }, later: { turf: 1.5, stone: 2, lime: 1.5 }, top: { turf: 2, slate: 2, tile: 1, shingle: 1 }, roof: { whale: 3, gable: 2, vault: 2, shed: 3, hip: 1 }, taper: [0.72, 0.88], round: 0.25, h: [0.5, 0.75] },
    lime: { c: [[0.91, 0.02, 88], [0.89, 0.035, 82], [0.87, 0.045, 72], [0.86, 0.035, 55], [0.84, 0.05, 80]] },
  };
  const WARMSTONE = [[0.7, 0.055, 70], [0.62, 0.065, 48], [0.78, 0.045, 85]];
  const LANDS = [ // by biome id: materials, wet, cold, wind. The first of each is what the land offers in plenty.
    { m: { timber: 2, stone: 1, reed: 1 }, wet: 0.6, cold: 0.4, wind: 0.8 }, { m: { reed: 2, timber: 2, stone: 1 }, wet: 0.6, cold: 0.4, wind: 0.8 }, { m: { snow: 5, stone: 1.2, felt: 1.2 }, wet: 0.5, cold: 1, wind: 0.8 }, { m: { turf: 3, felt: 3, stone: 1.2, snow: 0.6 }, wet: 0.4, cold: 0.85, wind: 0.8 },
    { m: { timber: 6, turf: 1, stone: 0.4 }, wet: 0.6, cold: 0.75, wind: 0.3 }, { m: { timber: 6, stone: 0.7, clay: 0.5 }, wet: 0.65, cold: 0.45, wind: 0.3 }, { m: { felt: 2.5, turf: 2.5, clay: 2.5, reed: 0.5 }, wet: 0.4, cold: 0.4, wind: 0.8 }, { m: { clay: 6, stone: 1, felt: 0.8 }, wet: 0.05, cold: 0.1, wind: 0.6 },
    { m: { clay: 5, reed: 1.6, timber: 0.4 }, wet: 0.3, cold: 0.05, wind: 0.4 }, { m: { timber: 4, reed: 3 }, wet: 1, cold: 0, wind: 0.1 }, { m: { stone: 6, timber: 1, turf: 0.3 }, wet: 0.5, cold: 0.8, wind: 0.7 }, { m: { reed: 6, timber: 1.2, clay: 0.3 }, wet: 0.95, cold: 0.3, wind: 0.3 },
  ];
  // Pigments from earths, plants, soot and copper. No colour stands for a rank, a climate or a level of wealth. Last number: how common on roofs.
  const PIGMENT = [[0.53, 0.12, 35, 3], [0.46, 0.12, 24, 1.5], [0.6, 0.11, 55, 2.5], [0.7, 0.12, 75, 2], [0.78, 0.12, 95, 0.7], [0.53, 0.08, 120, 1.3], [0.62, 0.07, 170, 1.2], [0.5, 0.08, 245, 1.2], [0.38, 0.07, 262, 1], [0.37, 0.045, 50, 2], [0.37, 0.075, 22, 0.6], [0.62, 0.015, 90, 1.5], [0.31, 0.012, 60, 1.5]];
  const earthy = (c) => { const h = (hueOf(c) + 360) % 360, off = clamp(1 - Math.abs(((h - 328 + 540) % 360) - 180) / 60); return off ? lch(c[0], chroma(c) * (1 - 0.85 * smooth(0, 0.6, off)), h) : c; }; // earth and plants give no lilac: it fades to grey, without a jump
  const PLANS = ["ring", "grid", "terrace", "riverfront", "cluster", "star", "spine"], PLANWORD = { ring: "rings around an open middle", grid: "straight blocks", terrace: "long curved rows, like steps", riverfront: "two long fronts along the water line", cluster: "small courts, each its own village", star: "streets that run out like rays", spine: "one long street with side lanes" };
  const MOTIF = ["bands", "checks", "zigzag", "lozenge", "waves", "posts", "braces", "dots", "steps", "scales", "combs", "nets"];
  const RIBS = ["plain", "courses", "ribs", "edges", "stripes", "patches"], OPEN = ["slit", "square", "tall", "wide", "arcade", "round"];
  const HATS = ["bare", "hood", "brim", "crest", "cap", "tall", "fan", "hoop"], CUTS = ["straight", "split", "wrap", "cape", "panels", "half"], SHIELDS = ["round", "tower", "oval", "hexagon", "lobed", "notched"], SAILS = ["square", "lug", "fan", "wing", "twin", "leaf"];
  const FLAGS = ["square", "swallowtail", "pennon", "hanging", "streamer", "stepped"], DIVISIONS = ["bend", "field", "border", "slant", "lozenge", "thirds", "comb", "corner"], PLOTS = ["strips", "squares", "rounds", "terraces", "fans", "patches"], EDGES = ["hedge", "wall", "ditch", "trees"], MARKS = ["tower", "hall", "stack", "pair", "court", "stair"];
  const KEYS = { plan: PLANS, material: Object.keys(MATS), finish: Object.keys(MATS), cover: Object.keys(COVER), cover2: Object.keys(COVER), motif: MOTIF, rib: RIBS, open: OPEN, hat: HATS, cut: CUTS, shield: SHIELDS, sail: SAILS, flag: FLAGS, division: DIVISIONS, plot: PLOTS, edge: EDGES, mark: MARKS };

  // Every number of a style, its bounds, and the group it belongs to. Groups mix at different speeds.
  const NUM = {
    msx: [0.1, 1.15, "roof"], msz: [0.05, 1.1, "roof"], mh: [0, 1, "roof"], usx: [0.1, 1.15, "roof"], usz: [0.05, 1.1, "roof"], uh: [0, 1, "roof"], tsx: [0.02, 1.2, "roof"], tsz: [0.02, 1, "roof"], th: [0.05, 1, "roof"],
    eave: [0, 1, "roof"], sag: [-0.6, 0.6, "roof"], lean: [-0.5, 0.5, "roof"], pitch: [0.1, 1.9, "roof"], over: [0.98, 1.45, "roof"],
    round: [0, 1, "body"], taper: [0.55, 1.25, "body"], wh: [0.08, 0.7, "body"], wlo: [0.4, 1.3, "body"], whi: [0.6, 1.3, "body"], stilt: [0, 1, "body"], width: [0.6, 1.5, "body"], ratio: [1, 2.2, "body"], height: [0.2, 1.6, "body"], core: [0, 1.2, "body"], jitter: [0, 0.5, "body"],
    gaps: [0.1, 0.85, "open"], mscale: [0.5, 2, "motif"], mforce: [0.2, 1, "motif"], dense: [0.8, 1.25, "plan"],
    cloak: [0.3, 1, "dress"], hlong: [0.7, 1.5, "hull"], hbeam: [0.2, 0.5, "hull"], prow: [0.1, 1, "hull"], stern: [0.05, 0.9, "hull"], oars: [0, 14, "hull"], swidth: [0.5, 1.2, "hull"],
  };
  const COL = { wall: "wall", trim: "paint", roof: "tone", thatch: "tone", accent: "paint", people: "own", raw: "wall", glass: "paint" };
  const DIS = { plan: "plan", material: "wall", finish: "wall", cover: "tone", cover2: "tone", motif: "motif", rib: "tone", open: "open", hat: "dress", cut: "dress", shield: "dress", sail: "hull", flag: "banner", division: "banner", plot: "fields", edge: "fields", mark: "great" };
  // How far another people's ways can come in, and in how many years most of it has happened.
  const MEET = {
    trade: { T: 260, roof: 0.12, body: 0.06, tone: 0.3, wall: 0.12, paint: 0.52, open: 0.3, motif: 0.36, dress: 0.4, hull: 0.55, plan: 0, fields: 0.25, banner: 0.05, great: 0.05, own: 0 },
    marriage: { T: 170, roof: 0.24, body: 0.12, tone: 0.36, wall: 0.16, paint: 0.52, open: 0.25, motif: 0.52, dress: 0.52, hull: 0.2, plan: 0, fields: 0.1, banner: 0.52, great: 0.3, own: 0 },
    migration: { T: 150, roof: 0.3, body: 0.3, tone: 0.3, wall: 0.24, paint: 0.36, open: 0.36, motif: 0.4, dress: 0.4, hull: 0.2, plan: 0.12, fields: 0.52, banner: 0, great: 0.1, own: 0 },
    conquest: { T: 210, roof: 0.4, body: 0.34, tone: 0.44, wall: 0.24, paint: 0.52, open: 0.4, motif: 0.44, dress: 0.52, hull: 0.4, plan: 0.2, fields: 0.2, banner: 0.55, great: 0.62, own: 0 },
  };
  const GROUPS = Object.keys(MEET.trade).filter((k) => k !== "T"), TOP = 0.72; // a people never loses more than this of itself

  /* ---------------------------------------------------------------- making a style */
  const pickW = (R, o) => { let s = 0; for (const k in o) s += Math.max(0, o[k]); let x = R() * s; for (const k in o) if ((x -= Math.max(0, o[k])) < 0) return k; return Object.keys(o)[0]; };
  const TEMPERS = ["warlike", "seafaring", "devout", "inventive", "mercantile"];
  const temperOf = (t) => { const o = {}; for (const k of TEMPERS) o[k] = t && typeof t === "object" ? clamp(+t[k] || 0) : t === k ? 0.9 : 0.35; return o; };
  const tidy = (g) => { for (const k in NUM) g.n[k] = r4(clamp(g.n[k], NUM[k][0], NUM[k][1])); for (const k in COL) g.c[k] = fit(g.c[k]).map(r4); return g; };

  function fresh(o, R) { // one plausible gene from place, material and temper
    const land = LANDS[o.biome] || LANDS[5], T = temperOf(o.temper), res = new Set((o.resources || []).map((r) => (r && r.key) || r)), n = {}, d = {}, c = {}, sea = o.coastal ? 1 : 0;
    const m = Object.assign({}, land.m); if (res.has("stone")) m.stone = (m.stone || 0) + 0.8; if (res.has("timber")) m.timber = (m.timber || 0) + 0.8; // an exception with a reason 
    d.material = pickW(R, m); const M = MATS[d.material];
    const able = (list) => { const q = Object.assign({}, list), dry = land.wet < 0.35; if (dry) { delete q.turf; delete q.slate; delete q.shingle; if (q.thatch) q.thatch *= land.wet * 2; } else if (q.plaster) q.plaster *= 1 - land.wet; if (land.cold < 0.4) delete q.slate; if (res.has("copper") && q.glaze) q.glaze += 1; return Object.keys(q).length ? q : { plaster: 1 }; };
    d.cover = pickW(R, able(M.cover)); d.finish = pickW(R, M.later); d.cover2 = pickW(R, able(M.top));
    const rf = Object.assign({}, M.roof); // the weather has its say, then the temper
    for (const k in rf) { const steep = ROOFS[k][13]; rf[k] *= k === "parapet" || k === "vale" ? 1.5 - 1.35 * land.wet : 0.6 + land.wet * steep; if (k === "spire" || k === "tent") rf[k] *= 1.2 - 0.7 * land.wind; if (k === "whale" || k === "vault" || k === "dome") rf[k] *= 0.7 + 0.7 * land.wind; }
    if (rf.spire) rf.spire *= 0.6 + T.devout; if (rf.horn) rf.horn *= 0.6 + T.seafaring; if (rf.whale) rf.whale *= 0.7 + 0.6 * T.seafaring; if (rf.shed) rf.shed *= 0.5 + 1.1 * T.inventive; if (rf.vale) rf.vale *= 0.6 + T.inventive * 0.8; if (rf.step) rf.step *= 0.7 + 0.6 * T.warlike; if (rf.mansard) rf.mansard *= 0.6 + 0.9 * T.mercantile;
    const shape = pickW(R, rf), P = ROOFS[shape]; RN.forEach((k, i) => (n[k] = P[i] * (k === "sag" || k === "lean" ? 1 : R.range(0.95, 1.05)))); n.lean *= R.chance(0.5) ? 1 : -1; n.pitch = lerp(P[12], P[13], clamp(R() * 0.7 + 0.3 * land.wet)) * (1 + 0.12 * (T.devout - 0.4)); n.over = P[14] > 0.3 || shape === "parapet" || shape === "step" ? R.range(1, 1.1) : R.range(1.04, 1.2) + 0.12 * land.wet;
    if (P[12] >= 0.8) for (const k of ["cover", "cover2"]) if (d[k] === "turf") d[k] = land.cold > 0.8 ? "hide" : "shingle"; // turf slides off steep roofs
    const rnd = R.chance(M.round + P[14] * 0.45) && P[6] < 0.7; n.round = rnd ? R.range(0.8, 1) : R.range(0, 0.12);
    n.taper = R.range(M.taper[0], M.taper[1]) - 0.06 * T.warlike; n.ratio = rnd || shape === "spire" || shape === "tent" ? R.range(1, 1.15) : R.range(1.15, 1.75) + 0.2 * (1 - land.cold); n.width = R.range(0.92, 1.1) * Math.sqrt(1.5 / n.ratio); n.height = R.range(M.h[0], M.h[1]) * (1 + 0.16 * T.warlike) * (1 - 0.12 * land.wind);
    n.core = R.range(0.15, 0.8) * (0.7 + 0.5 * T.devout); n.jitter = R.range(0.05, 0.4) * (1.15 - 0.5 * T.warlike);
    // the body of the house: plain, raised on posts, jettied, stepped back, or bellied
    const body = pickW(R, { plain: 3, stilts: d.material === "reed" || d.material === "timber" ? 4 * land.wet * land.wet + sea * 0.6 : 0.1, jetty: d.material === "timber" ? 2.2 : 0.2, back: d.material === "clay" || d.material === "stone" || d.material === "snow" ? 2 : 0.5, belly: d.material === "reed" || d.material === "felt" ? 1 : 0.4 });
    n.wh = 0.5; n.wlo = n.whi = (1 + n.taper) / 2; n.stilt = 0;
    if (body === "stilts") { n.stilt = 1; n.wh = R.range(0.34, 0.48); n.wlo = 0.9; n.whi = 1.04; n.height *= 1.45; } else if (body === "jetty") { n.wh = R.range(0.4, 0.55); n.wlo = 0.88; n.whi = 1.1; n.taper = R.range(1.02, 1.14); n.height *= 1.2; }
    else if (body === "back") { n.wh = R.range(0.42, 0.6); n.wlo = 0.97; n.whi = R.range(0.76, 0.84); n.taper = n.whi * 0.95; n.height *= 1.18; } else if (body === "belly") { n.wh = 0.45; n.wlo = n.whi = 1.14; n.taper = 0.92; }
    d.plan = pickW(R, { ring: 1.2 + 0.8 * T.warlike + 0.4 * land.wind, grid: 0.8 + 0.9 * T.inventive + 0.7 * T.warlike, terrace: (o.biome === 10 ? 2.5 : 0.8) + 0.4 * T.mercantile, riverfront: 0.6 + 1.8 * sea * (0.5 + T.seafaring) + (o.biome === 11 ? 1.5 : 0) + 0.7 * T.mercantile, cluster: 1.4 + 0.8 * (d.material === "felt" || d.material === "turf") + 0.5 * land.cold, star: 0.7 + 0.9 * T.mercantile + 0.5 * T.devout, spine: 0.7 + 1.1 * T.devout });
    n.dense = R.range(0.88, 1.16);
    // colour: earth for the walls, one pigment for roofs, one for paint, light or dark for the edges
    const stones = (k) => (k === "stone" && land.cold < 0.3 ? WARMSTONE : MATS[k].c), paint = (w, k) => lch(clamp(w[0] + R.range(-0.04, 0.04), 0.3, 0.94), w[1] * R.range(0.8, 1.2), w[2] + R.range(-7, 7));
    c.raw = paint(R.pick(stones(d.material))); c.wall = d.finish === d.material ? shift(c.raw, 0.03, 1.05) : paint(R.pick(stones(d.finish)));
    if (d.finish === "lime" && R.chance(0.1)) c.wall = lch(R.range(0.74, 0.82), R.range(0.06, 0.08), R.pick([32, 70, 160, 235])); // a few peoples paint their houses boldly, once they have lime
    const roofs = {}; PIGMENT.forEach((p, i) => (roofs[i] = p[3])); const p = PIGMENT[+pickW(R, roofs)], pig = lch(p[0], p[1], p[2] + R.range(-7, 7)), cover = (k) => { const C = COVER[k], q = mix(lch(C[0], C[1], C[2]), pig, C[3] * R.range(0.8, 1)); return earthy(lch(clamp(q[0] + R.range(-0.07, 0.07), 0.3, 0.86), chroma(q), hueOf(q))); };
    c.thatch = cover(d.cover); c.roof = d.cover2 === d.cover ? c.thatch.slice() : cover(d.cover2);
    for (const [r, w] of [["thatch", "raw"], ["roof", "wall"]]) if (Math.abs(c[r][0] - c[w][0]) < 0.11) c[r] = [clamp(c[w][0] + (c[w][0] > 0.58 ? -0.15 : 0.15), 0.3, 0.86), c[r][1], c[r][2]];
    const far = PIGMENT.filter((q) => q[1] >= 0.07 && Math.abs(((q[2] - hueOf(c.roof) + 540) % 360) - 180) > 55), a = R.pick(far); c.accent = lch(clamp(a[0] + R.range(-0.03, 0.05), 0.35, 0.82), a[1] * 1.15, a[2] + R.range(-7, 7));
    c.trim = c.wall[0] > 0.7 ? (R.chance(0.6) ? lch(R.range(0.3, 0.42), 0.045, hueOf(c.roof)) : shift(c.accent, -0.1, 0.8)) : R.chance(0.65) || Math.abs(hueOf(c.accent)) < 25 ? lch(R.range(0.84, 0.92), 0.03, 85) : shift(c.accent, 0.16, 0.7); // lightened berry red would be pink
    c.glass = lch(R.range(0.46, 0.64), R.range(0.04, 0.07), R.chance(0.6) ? R.range(165, 265) : hueOf(R.chance(0.5) ? c.accent : c.roof)); { const h = (hueOf(c.glass) + 360) % 360; if (h < 40 || h > 290) c.glass = lch(c.glass[0], chroma(c.glass), 200 + (h % 40)); } // no pink towers
     c.people = /^#[0-9a-f]{6}$/i.test(o.color || "") ? unhex(o.color) : (() => { const q = R.pick(PIGMENT.filter((x) => x[1] >= 0.07 && Math.abs(((x[2] - hueOf(c.accent) + 540) % 360) - 180) > 50)); return lch(q[0], q[1] * 1.2, q[2]); })();
    d.motif = R.pick(MOTIF); if (d.motif === "braces" && d.material !== "timber") d.motif = "nets"; n.mscale = R.range(0.7, 1.5); n.mforce = R.range(0.45, 0.95) * (0.8 + 0.3 * T.mercantile);
    d.rib = pickW(R, { plain: 1, courses: d.cover2 === "tile" || d.cover2 === "slate" || d.cover2 === "shingle" ? 3 : 1, ribs: 1.5, edges: 2, stripes: d.cover === "cloth" || d.cover2 === "glaze" ? 2 : 0.3, patches: d.cover === "turf" || d.cover === "hide" ? 2 : 0.3 });
    d.open = pickW(R, { slit: 0.4 + 1.6 * T.warlike, square: 1, tall: 0.6 + T.devout, wide: 0.4 + T.inventive, arcade: 0.3 + 1.2 * T.mercantile, round: 0.3 + 0.8 * T.seafaring }); n.gaps = clamp(R.range(0.3, 0.6) + 0.18 * T.mercantile + 0.1 * T.inventive - 0.24 * T.warlike - 0.1 * land.cold);
    d.hat = pickW(R, { bare: 1, hood: 0.4 + 2 * land.cold, brim: 0.6 + 1.2 * (1 - land.cold) + 0.5 * land.wet, crest: 0.4 + T.warlike, cap: 1, tall: 0.4 + 0.8 * T.devout, fan: 0.6, hoop: 0.5 + 0.5 * T.mercantile }); d.cut = R.pick(CUTS); n.cloak = clamp(R.range(0.35, 0.75) + 0.25 * land.cold);
    d.shield = R.pick(SHIELDS); d.sail = R.pick(SAILS); n.hlong = R.range(0.8, 1.3) + 0.15 * T.seafaring; n.hbeam = R.range(0.24, 0.42) + 0.06 * T.mercantile; n.prow = R.range(0.15, 0.8) + 0.2 * T.warlike; n.stern = R.range(0.1, 0.7); n.oars = R.chance(0.3 + 0.5 * T.warlike) ? R.int(4, 14) : 0; n.swidth = R.range(0.6, 1.1);
    d.flag = R.pick(FLAGS); d.division = R.pick(DIVISIONS); d.plot = pickW(R, { strips: 1.2, squares: 1, rounds: 0.5 + (1 - land.wet), terraces: o.biome === 10 ? 3 : 0.4, fans: 0.5 + (o.biome === 11 || o.biome === 9 ? 1.5 : 0), patches: 1.2 }); d.edge = pickW(R, { hedge: 1, wall: d.material === "stone" ? 3 : 0.5, ditch: 0.3 + land.wet, trees: 1 });
    d.mark = pickW(R, { tower: 1 + 0.6 * T.warlike, hall: 1 + 0.6 * T.mercantile, stack: 0.8 + 0.8 * T.devout, pair: 1, court: 0.8 + 0.5 * T.seafaring, stair: 0.6 + 0.6 * T.devout });
    return tidy({ n, d, c });
  }
  function borrowed(g) { // combinations that would read as one real culture's sacred, national or cliched forms are steered away from
    const n = g.n, d = g.d, s = shapeOf(n), h = (hueOf(g.c.roof) + 360) % 360, pale = g.c.wall[0] > 0.84, k = chroma(g.c.roof);
    if ((s === "dome" || s === "hive") && d.material === "snow") return "snow dome";
    if ((s === "tent" || s === "spire") && n.round > 0.5 && (d.material === "felt" || d.cover === "hide")) return "skin cone";
    if (s === "dome" && d.material === "felt") return "round felt tent";
    if ((s === "dome" || s === "hive") && (d.mark === "pair" || d.mark === "tower" || d.mark === "court")) return "dome with towers";
    if (s === "dome" && k > 0.05 && ((h > 65 && h < 110) || (h > 150 && h < 280))) return "gold or blue dome";
    if ((s === "horn" || s === "tent" || s === "lantern") && k > 0.08 && (h < 50 || h > 345) && d.mark === "stack") return "red swept tiers";
    if (s === "horn" && n.stilt > 0.5) return "saddle house on stilts";
    if (s === "gable" && d.motif === "braces" && (pale || d.finish === "lime")) return "white framed gable";
    if (s === "step" && d.mark === "stair" && d.material === "stone") return "stone step pyramid";
    if (s === "parapet" && d.material === "clay" && d.mark === "stair") return "clay step tower";
    return "";
  }
  function daughter(p, o, R) { // the parents' ways, carried to a new place
    const f = fresh(o, R), g = copy({ n: p.n, d: p.d, c: p.c }), land = LANDS[o.biome] || LANDS[5], t = R.range(0.1, 0.22);
    for (const k in NUM) g.n[k] = lerp(g.n[k], f.n[k], NUM[k][2] === "roof" ? t * 0.55 : NUM[k][2] === "body" ? t : 0.35); if (p.n.stilt < 0.5 !== f.n.stilt < 0.5) for (const k of ["stilt", "wh", "wlo", "whi"]) g.n[k] = p.n[k];
    if (!land.m[g.d.material]) { for (const k of ["material", "finish", "cover", "cover2"]) g.d[k] = f.d[k]; for (const k of ["raw", "wall", "thatch", "roof"]) g.c[k] = mix(g.c[k], f.c[k], k === "raw" || k === "thatch" ? 0.8 : 0.5); } else for (const k of ["raw", "wall"]) g.c[k] = shift(g.c[k], R.range(-0.06, 0.06), R.range(0.8, 1.2), R.range(-8, 8));
    const dir = R.chance(0.5) ? 1 : -1; g.c.roof = earthy(shift(g.c.roof, dir * R.range(0.06, 0.14), R.range(0.85, 1.15), dir * R.range(8, 26))); g.c.thatch = shift(g.c.thatch, dir * R.range(0.05, 0.12), R.range(0.85, 1.15), dir * R.range(2, 10)); g.c.accent = earthy(shift(g.c.accent, R.range(-0.05, 0.05), 1, -dir * R.range(10, 35))); g.c.trim = R.chance(0.6) ? g.c.trim : f.c.trim; g.c.glass = shift(g.c.glass, 0.02 * dir, 1, dir * 20); g.c.people = f.c.people;
    for (const [k, q] of [["plan", 0.45], ["rib", 0.35], ["open", 0.35], ["hat", 0.35], ["cut", 0.4], ["shield", 0.35], ["sail", 0.25], ["flag", 0.5], ["division", 0.6], ["plot", 0.4], ["edge", 0.5], ["mark", 0.35], ["motif", 0.2]]) if (R.chance(q)) g.d[k] = f.d[k];
    return tidy(g);
  }
  function shapeOf(n) { let best = "gable", b = 1e9; for (const k in ROOFS) { const P = ROOFS[k]; let s = 0; for (let i = 0; i < 12; i++) { const v = i === 11 ? Math.abs(n[RN[i]]) : n[RN[i]]; s += (v - P[i]) * (v - P[i]) * (i > 8 ? 2 : 1); } const mid = clamp(n.pitch, P[12] * 0.8, P[13] * 1.2); s += (n.pitch - mid) * (n.pitch - mid) * 2; if (s < b) { b = s; best = k; } } return best; }

  // o = {seed, civ, biome, coastal, temper (key or traits), parent?: Style, resources?, color?: '#rrggbb', near?: [Style] of the neighbours alive now, age? 0..7 (0)}
  function of(o) {
    o = o || {}; const key = `style:${o.seed}:${o.civ}`, pg = o.parent && o.parent.gene ? blend(o.parent.gene) : null, near = (o.near || []).filter((s) => s && s.gene).map((s) => blend(s.gene)); let best = null, score = -1;
    for (let k = 0; k < 14; k++) { // neighbours like to differ: of several plausible ways, take the first that is clearly not theirs
      const R = A.rng(key + ":" + k), g = pg ? daughter(pg, o, R) : fresh(o, R); if (borrowed(g) && (best || k < 13)) continue;
      const s = near.length ? Math.min(...near.map((q) => gap(g, q))) : 1; if (s > score) { score = s; best = g; } if (score >= 0.62) break;
    }
    const marks = A.rng(key + ":marks"), seeds = { motif: marks.int(1, 1e9), landmark: marks.int(1, 1e9) }; if (pg) seeds.motif = o.parent.gene.seeds.motif;
    return express({ v: 1, id: o.civ == null ? 0 : o.civ, from: o.parent && o.parent.civ != null ? o.parent.civ : null, seeds, home: best, mix: [] }, o.age || 0);
  }

  /* ---------------------------------------------------------------- mixing: home plus a few remembered influences */
  function weights(gene) { const W = {}; for (const g of GROUPS) { const w = gene.mix.map((m) => MEET[m.kind][g] * m.amt), s = w.reduce((a, b) => a + b, 0), f = s > TOP ? TOP / s : 1; W[g] = w.map((x) => x * f); } return W; }
  const facing = (H, g, k) => (k === "lean" ? Math.abs(g.n[k]) * (H.n[k] < 0 ? -1 : 1) : g.n[k]); // one-sided roofs mix without turning round
  function blend(gene) {
    const H = gene.home, M = gene.mix; if (!M.length) return H; const W = weights(gene), n = {}, d = {}, c = {};
    for (const k in NUM) { const w = W[NUM[k][2]]; n[k] = M.reduce((s, m, i) => s + w[i] * (facing(H, m.g, k) - H.n[k]), H.n[k]); }
    for (const k in COL) { const w = W[COL[k]]; c[k] = H.c[k].map((v, j) => M.reduce((s, m, i) => s + w[i] * (m.g.c[k][j] - v), v)); }
    for (const k in DIS) { const w = W[DIS[k]], vote = {}; vote[H.d[k]] = 1 - w.reduce((a, b) => a + b, 0); M.forEach((m, i) => (vote[m.g.d[k]] = (vote[m.g.d[k]] || 0) + w[i])); let b = H.d[k]; for (const q in vote) if (vote[q] > vote[b] + 1e-9) b = q; d[k] = b; }
    return { n, d, c };
  }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function meet(style, other, kind, years) {
    const K = MEET[kind], t = Math.max(0, +years || 0); if (!K || !other || !other.gene || !t || other.gene.id === style.gene.id) return style;
    const gene = copy(style.gene), flat = tidy(copy(blend(other.gene))), step = 1 - Math.exp(-t / K.T); let m = gene.mix.find((q) => q.id === other.gene.id && q.kind === kind);
    if (!m) { if (gene.mix.length >= 4) settle(gene); m = { id: other.gene.id, kind, amt: 0, g: flat }; gene.mix.push(m); }
    else { for (const k in NUM) m.g.n[k] = r4(lerp(m.g.n[k], flat.n[k], step)); for (const k in COL) m.g.c[k] = mix(m.g.c[k], flat.c[k], step).map(r4); m.g.d = flat.d; } // the other people changes too, and is followed with a lag
    m.amt = Math.round((1 - (1 - m.amt) * Math.exp(-t / K.T)) * 1e6) / 1e6; return express(gene, style.age);
  }
  function settle(gene) { // the weakest old influence becomes simply how things are done here; the look does not jump
    let i = 0; const heft = (m) => m.amt * MEET[m.kind].roof; gene.mix.forEach((m, k) => { if (heft(m) < heft(gene.mix[i])) i = k; }); const before = blend(gene), rest = gene.mix.filter((_, k) => k !== i), W = weights({ mix: rest }), H = gene.home, n = {}, c = {};
    const back = (v, w, o) => { const s = w.reduce((a, b) => a + b, 0); return (v - w.reduce((a, b, j) => a + b * o(rest[j].g), 0)) / (1 - s); };
    for (const k in NUM) n[k] = back(before.n[k], W[NUM[k][2]], (g) => facing(H, g, k)); for (const k in COL) c[k] = H.c[k].map((_, j) => back(before.c[k][j], W[COL[k]], (g) => g.c[k][j]));
    gene.home = tidy({ n, d: before.d, c }); gene.mix = rest;
  }

  /* ---------------------------------------------------------------- eight ages */
  const AGE = [ // height, pitch, width, core, gaps, own shape, glass, soot, jitter, length
    { h: 0.6, p: 1.15, w: 0.98, core: 0, gap: 0.35, own: 0.66, glass: 0, soot: 0, j: 1.5, r: 0.9 }, { h: 0.8, p: 1.08, w: 0.98, core: 0.1, gap: 0.65, own: 0.9, glass: 0, soot: 0, j: 1.25, r: 0.95 },
    { h: 1, p: 1, w: 1, core: 0.35, gap: 0.9, own: 1, glass: 0, soot: 0, j: 1, r: 1 }, { h: 1.35, p: 1.04, w: 1, core: 0.6, gap: 1.05, own: 1, glass: 0, soot: 0.03, j: 0.9, r: 1 },
    { h: 1.65, p: 0.96, w: 1.08, core: 0.8, gap: 1.2, own: 1, glass: 0.06, soot: 0.5, j: 0.8, r: 1.08 }, { h: 1.9, p: 0.95, w: 1.1, core: 1.7, gap: 1.35, own: 1, glass: 0.25, soot: 0.16, j: 0.8, r: 1 },
    { h: 1.7, p: 1.05, w: 1.12, core: 3.6, gap: 1.6, own: 1, glass: 0.65, soot: 0, j: 0.9, r: 0.95 }, { h: 1.6, p: 1.45, w: 1.08, core: 5, gap: 1.7, own: 1.04, glass: 0.82, soot: 0, j: 1, r: 0.9 },
  ];
  const at = (age) => { const a = clamp(+age || 0, 0, 7), i = Math.min(6, Math.floor(a)), t = a - i, o = {}; for (const k in AGE[0]) o[k] = lerp(AGE[i][k], AGE[i + 1][k], t); return o; };
  function grown(b, age) { // a blended gene in a given age: the same roof line and pattern, carried by other means
    const S = at(age), n = Object.assign({}, b.n), c = Object.assign({}, b.c), late = smooth(4.4, 6, age), stars = smooth(6, 7, age);
    if (S.own < 1) for (const [k, v] of [["msx", 0.8], ["msz", 0.7], ["usx", 0.55], ["usz", 0.4], ["round", 0.35]]) n[k] = lerp(v, n[k], S.own);
    n.height = b.n.height * S.h; n.core = (0.75 + b.n.core) * S.core * 0.85; n.pitch = b.n.pitch * S.p; n.width = b.n.width * S.w; n.ratio = lerp(1 + (b.n.ratio - 1) * S.r, 1 + (b.n.ratio - 1) * 0.35, late); n.jitter = b.n.jitter * S.j; n.gaps = clamp(b.n.gaps * S.gap, 0.05, 0.95);
    n.over = lerp(b.n.over, 1 + (b.n.over - 1) * 0.45, late); // towers keep the profile of the house but stand slimmer
    n.wh = b.n.stilt > 0.5 ? lerp(b.n.wh, 0.14, smooth(3, 6, age)) : b.n.wh; n.taper = lerp(b.n.taper, b.n.taper > 1 ? 1 + (b.n.taper - 1) * 1.3 : 1 - (1 - b.n.taper) * 1.25, stars); for (const k of ["wlo", "whi"]) if (b.n.stilt < 0.5) { const mid = (1 + b.n.taper) / 2; n[k] = mid + (b.n[k] - mid) * (1 + 0.9 * stars); } n.twist = stars * (b.n.round > 0.5 ? 0 : (b.n.jitter - 0.2) * 1.6);
    const lime = smooth(1, 2.6, age); c.wall = mix(b.c.raw, b.c.wall, lime); c.roof = mix(b.c.thatch, b.c.roof, lime); // lime, tile and glaze come with the second and third age
    const brick = Math.sin(Math.PI * clamp((age - 3) / 2.6)) * 0.55; c.wall = mix(c.wall, lch(clamp(b.c.wall[0] - 0.14, 0.4, 0.68), 0.075, clamp(hueOf(b.c.wall), 20, 100) * 0.5 + 24), brick); c.wall = mix(c.wall, shift(b.c.wall, 0.08, 0.7), smooth(4.6, 6, age) * 0.6);
    c.roof = mix(c.roof, shift(c.roof, -0.09, 0.6), S.soot); c.glass = shift(b.c.glass, 0.07 * stars, 1 + 0.3 * stars); c.trim = mix(b.c.trim, shift(b.c.trim, 0.05, 0.9), late);
    c.roof = earthy(c.roof); c.wall = earthy(c.wall); return { n, d: b.d, c, glass: S.glass, soot: S.soot, age };
  }
  function great(g) { // temples, halls, towers: the same hand, spoken louder
    const n = Object.assign({}, g.n), c = Object.assign({}, g.c); n.width *= 1.3; n.height = Math.min(n.height * 1.5, 7); n.pitch *= 1.18; n.core = 0; n.jitter = 0; n.gaps *= 0.8; c.wall = shift(c.wall, 0.064); c.roof = mix(c.roof, shift(c.roof, c.roof[0] > 0.58 ? -0.12 : 0.12, 1.1), 0.9); return Object.assign({}, g, { n, c });
  }
  function express(gene, age) {
    age = clamp(age == null ? 2 : +age || 0, 0, 7); const b = blend(gene), g = grown(b, age), n = g.n, d = g.d, c = g.c, H = {}; for (const k in c) H[k] = hex(c[k]);
    return {
      v: 1, civ: gene.id, from: gene.from, age, plan: d.plan, dense: r4(n.dense), roof: { shape: shapeOf(b.n), cover: age < 1.7 ? d.cover : d.cover2, pitch: r4(n.pitch), overhang: r4(Math.max(0, n.over - 1)), pattern: d.rib, colour: H.roof }, wall: { material: age < 1.7 ? d.material : d.finish, colour: H.wall, trim: H.trim, glass: H.glass },
      proportions: { height: r4(n.height), width: r4(n.width), length: r4(n.ratio), taper: r4(n.taper), round: r4(n.round), core: r4(n.core), stilts: n.stilt > 0.5 }, openings: { kind: d.open, share: r4(n.gaps) }, motif: { seed: gene.seeds.motif, kind: d.motif, scale: r4(n.mscale), force: r4(n.mforce) }, landmark: { seed: gene.seeds.landmark, kind: d.mark },
      dress: { hat: d.hat, cloak: r4(n.cloak), cut: d.cut, shield: d.shield, colours: [H.accent, H.trim, H.people] }, hull: { length: r4(n.hlong), beam: r4(n.hbeam), prow: r4(n.prow), stern: r4(n.stern), oars: Math.round(n.oars), sail: d.sail, sailWidth: r4(n.swidth), colours: [H.raw, H.trim, H.people] }, field: { plot: d.plot, edge: d.edge }, banner: { shape: d.flag, division: d.division, device: d.motif, colour: H.people, colours: [H.people, H.accent, H.trim] },
      palette: [H.wall, H.roof, H.trim, H.accent, H.people], guests: gene.mix.map((m) => ({ civ: m.id, kind: m.kind, share: r4(m.amt) })), gene,
    };
  }
  const age = (style, a) => express(style.gene, a), numbers = (style, a) => grown(blend(style.gene), a == null ? style.age : a);

  /* ---------------------------------------------------------------- for the shader: four columns of twelve texels per people */
  const ROWS = 12, COLUMNS = 4;
  function column(g, out, col, width) {
    const n = g.n, d = g.d, c = g.c, put = (r, a, b, e, f) => { const o = 4 * (r * width + col); out[o] = a; out[o + 1] = b; out[o + 2] = e; out[o + 3] = f; }, rgb = (r, q, w) => { const l = lin(q); put(r, l[0], l[1], l[2], w); };
    put(0, n.msx, n.msz, n.mh, n.round); put(1, n.usx, n.usz, n.uh, n.over); put(2, n.tsx, n.tsz, n.pitch, n.eave); put(3, n.sag, n.lean, n.taper, n.th); put(4, n.wh, n.wlo, n.whi, n.stilt); put(5, n.width, n.ratio, n.height, n.core);
    rgb(6, mix(c.wall, c.glass, g.glass * 0.8), n.gaps); rgb(7, c.trim, OPEN.indexOf(d.open)); rgb(8, c.roof, MOTIF.indexOf(d.motif) + 0.99 * clamp(n.mforce)); rgb(9, c.accent, n.mscale); rgb(10, c.people, g.glass); put(11, n.jitter, RIBS.indexOf(d.rib), n.twist, g.soot);
  }
  function pack(style, a, out, slot, slots) { a = clamp(a == null ? style.age : +a, 0, 7); const w = (slots || 64) * COLUMNS, b = blend(style.gene), k = Math.min(7, Math.floor(a)), o = (slot || 0) * COLUMNS; column(grown(b, k), out, o, w); column(grown(b, Math.min(7, k + 1)), out, o + 1, w); column(grown(b, Math.min(3, k)), out, o + 2, w); column(great(grown(b, a)), out, o + 3, w); return out; }
  // What a city shows: slot A builds now, slot B is the quarter that remains after a change of hands, or that guests have built.
  // q = {founder, owner, since, year, guests?: {civ, kind, share: 0..1 as in style.guests, since}}
  function quarters(q) {
    const t = Math.max(0, q.year - q.since); if (q.founder != null && q.owner != null && q.founder !== q.owner) return { a: q.owner, b: q.founder, share: r4(0.3 + 0.7 * Math.exp(-t / 140)), plan: q.founder };
    const g = q.guests, a = q.owner == null ? q.founder : q.owner; return g ? { a, b: g.civ, share: r4(clamp(g.share) * ({ trade: 0.12, marriage: 0.08, conquest: 0.2 }[g.kind] || 0.42) * (1 - Math.exp(-Math.max(0, q.year - g.since) / 60))), plan: q.founder } : { a, b: a, share: 0, plan: q.founder };
  }

  /* ---------------------------------------------------------------- town plans, in units of the town radius */
  function layout(style, o) {
    o = o || {}; const n = o.n || 58, R = A.rng(`style:layout:${o.seed}`), plan = style.plan, D = style.dense || 1, ax = o.river != null ? o.river : R() * Math.PI, ca = Math.cos(ax), sa = Math.sin(ax), dry = o.dry || (() => true), P = [], j = (k) => (R() - 0.5) * k, put = (x, y, turn, rank, size) => P.push({ x, y, turn, rank, size: size || 1 });
    let keep = [0, 0], sites = [], edge = () => 1.02;
    if (plan === "ring") { const gate = R() * 6.283; for (let r = 1; r <= 4; r++) { const q = (0.08 + 0.225 * r) * D, m = Math.round((2 * Math.PI * q) / 0.215); for (let i = 0; i < m; i++) { const a = (i / m) * 6.283 + r * 0.37; if (r > 1 && Math.cos((a - gate) * 3) > 0.972) continue; put(q * Math.cos(a) + j(0.012), q * Math.sin(a) + j(0.012), a + Math.PI / 2, (r - 1) / 4 + R() * 0.2); } } sites = [0.4, 2.5, 4.6].map((a) => [0.62 * D * Math.cos(gate + a), 0.62 * D * Math.sin(gate + a), gate + a + Math.PI / 2]); }
    else if (plan === "grid") { const s = 0.225 * D, u = [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5].map((i) => i * s + Math.sign(i) * Math.floor((Math.abs(i) + 1) / 2) * 0.05); for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { const m = Math.max(Math.abs(i - 3.5), Math.abs(k - 3.5)); if (m < 1) continue; put(u[i], u[k], ((i >> 1) + (k >> 1)) % 2 ? 0 : Math.PI / 2, m / 4 + R() * 0.12, 1); } sites = [[u[5], u[2], 0], [u[1], u[5], 0], [u[6], u[6], 0]]; edge = (a) => 1 / Math.max(Math.abs(Math.cos(a - ax)), Math.abs(Math.sin(a - ax))); }
    else if (plan === "terrace") { const rows = 7; for (let r = 0; r < rows; r++) { const y0 = (-0.72 + r * 0.25) * D, half = (0.5 + 0.5 * Math.sin(((r + 0.7) / rows) * Math.PI)) * 1.06, m = Math.max(3, Math.round((2 * half) / 0.2)); for (let i = 0; i <= m; i++) { const x = -half + (2 * half * i) / m; if (Math.abs(x - 0.12) < 0.07) continue; put(x, y0 + 0.34 * x * x - 0.06, Math.atan(0.68 * x), Math.abs(r - 3) / 5.5 + Math.abs(x) * 0.36 + R() * 0.1, 1.06); } } keep = [0.12, 0.95]; sites = [[0.12, 0.4, 0], [-0.62, 0.02, -0.4], [0.72, -0.3, 0.45]]; edge = (a) => 1.06 - 0.16 * Math.max(0, -Math.sin(a - ax)); }
    else if (plan === "riverfront") { for (const s of [-1, 1]) for (let r = 0; r < 3; r++) { const half = 1.32 - 0.3 * r, m = Math.round((2 * half) / 0.2); for (let i = 0; i <= m; i++) { const x = -half + (2 * half * i) / m, w = 0.15 * Math.sin(x * 2.6), v = s * (0.16 + 0.235 * r) + w; if (r > 0 && Math.abs(x - s * 0.3) < 0.08) continue; put(x, v, Math.atan(0.39 * Math.cos(x * 2.6)), Math.abs(x) * 0.52 + r * 0.17 + R() * 0.08); } } keep = [0.02, 0.66]; sites = [[0.62, -0.62, 0], [-0.62, 0.42, 0], [-0.4, -0.68, 0]]; edge = (a) => 1 / Math.hypot(Math.cos(a - ax) / 1.4, Math.sin(a - ax) / 0.86); }
    else if (plan === "cluster") { const h = [[0, 0]]; for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + j(0.3), r = (0.76 + j(0.16)) * D; h.push([r * Math.cos(a), r * Math.sin(a)]); } h.forEach(([x, y], q) => { const m = q ? 7 + (q % 3) : 8, r = q ? 0.215 + 0.012 * (m - 7) : 0.27, f = R() * 6.283; for (let i = q ? 1 : 0; i < m; i++) { const a = f + (i / m) * 6.283; put(x + r * Math.cos(a), y + r * Math.sin(a), a + Math.PI / 2, q * 0.13 + (i / m) * 0.1, 0.92); } }); sites = [1, 3, 5].map((i) => [h[i][0], h[i][1], R() * 3]); edge = () => 1.12; }
    else if (plan === "star") { const m = R.chance(0.5) ? 5 : 6; for (let k = 0; k < m; k++) { const a = (k / m) * 6.283; for (let i = 0; i < 6; i++) { const r = (0.31 + i * 0.185) * D; for (const s of [-1, 1]) put(r * Math.cos(a) - s * 0.105 * Math.sin(a), r * Math.sin(a) + s * 0.105 * Math.cos(a), a, i / 6.4 + R() * 0.12); } } sites = [0, 2, 4].map((k) => { const a = ((k + 0.5) / m) * 6.283; return [0.52 * Math.cos(a), 0.52 * Math.sin(a), a]; }); edge = (a) => 0.94 + 0.26 * Math.cos((a - ax) * m); }
    else { const L = 1.3; for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const x = -L + (2 * L * i) / 13; put(x, s * 0.125 + 0.1 * Math.sin(x * 1.4), 0.14 * Math.cos(x * 1.4), Math.abs(x + 0.5) * 0.36 + R() * 0.06, 1.02); } [-0.85, -0.28, 0.28, 0.85].forEach((x, k) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (const e of [-1, 1]) if (i < 3 || k % 2 === 0) put(x + e * 0.1, s * (0.37 + i * 0.2) + 0.1 * Math.sin(x * 1.4), Math.PI / 2, 0.24 + i * 0.17 + Math.abs(x) * 0.14 + R() * 0.06, 0.94); }); keep = [-1.42, -0.1]; sites = [[1.42, 0.1, 0], [0.56, 0.42, 0], [-0.56, -0.42, 0]]; edge = (a) => 1 / Math.hypot(Math.cos(a - ax) / 1.55, Math.sin(a - ax) / 1.05); }
    const spin = (q) => [q[0] * ca - q[1] * sa, q[0] * sa + q[1] * ca], houses = [], great = [], M = markOf(style.landmark), big = [keep, ...sites], free = (x, y) => big.every((s, i) => Math.hypot(s[0] - x, s[1] - y) > (i ? 0.15 : 0.2));
    P.sort((a, b) => a.rank - b.rank); const list = []; for (const p of P) { if (list.length >= n) break; if (!free(p.x, p.y)) continue; const q = spin([p.x, p.y]); if (dry(q[0], q[1])) list.push([p, q]); }
    list.forEach(([p, q], i) => houses.push({ x: r4(q[0]), y: r4(q[1]), turn: r4(p.turn + ax + j(0.12)), rank: r4(0.03 + 0.93 * Math.pow(i / list.length, 0.8)), size: r4(p.size * R.range(0.94, 1.04)), kind: 0, seed: r4(R()), scale: [1, 1, 1], lift: 0 }));
    big.forEach((s, i) => { let q = spin(s); for (let t = 0; t < 12 && !dry(q[0], q[1]); t++) q = q.map((v) => v * 0.8); if (!dry(q[0], q[1])) return; const rank = i ? 0.16 + 0.24 * (i - 1) : 0, k = i ? 0.79 - 0.07 * i : 1, turn = (s[2] || 0) + ax, c = Math.cos(turn), z = Math.sin(turn), sd = r4(R()); for (const t of M) { const x = q[0] + (t[0] * c - t[1] * z) * k, y = q[1] + (t[0] * z + t[1] * c) * k; if (dry(x, y)) great.push({ x: r4(x), y: r4(y), turn: r4(turn + (t[6] || 0)), rank, size: r4(k), kind: i ? 6 : 5, seed: sd, scale: [r4(t[2]), r4(t[3]), r4(t[4])], lift: r4(t[5]) }); } });
    const walls = [], m = 24; for (let i = 0; i < m; i++) { const a = (i / m) * 6.283, b = ((i + 1) / m) * 6.283, q = edge(a) * 1.12, p = edge(b) * 1.12, x0 = q * Math.cos(a), y0 = q * Math.sin(a), x1 = p * Math.cos(b), y1 = p * Math.sin(b), x = (x0 + x1) / 2, y = (y0 + y1) / 2; if (dry(x, y)) walls.push({ x: r4(x), y: r4(y), turn: r4(Math.atan2(y1 - y0, x1 - x0)), length: r4(Math.hypot(x1 - x0, y1 - y0)), tower: i % 4 === 0 }); }
    const fields = [], F = style.field.plot; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283 + 0.2, q = edge(a) + 0.32 + (F === "patches" ? j(0.16) : 0.06 * (i % 2)), x = q * Math.cos(a), y = q * Math.sin(a), S = { strips: [0.15, 0.42], squares: [0.28, 0.28], rounds: [0.3, 0.3], terraces: [0.4, 0.16], fans: [0.34, 0.34], patches: [0.2 + R() * 0.16, 0.2 + R() * 0.16] }[F]; if (!dry(x, y) || R.chance(0.14)) continue; fields.push({ x: r4(x), y: r4(y), turn: r4(F === "squares" || F === "strips" ? ax + Math.round((a - ax) / 1.571) * 1.571 : F === "patches" ? R() * 3 : a + Math.PI / 2), w: r4(S[0]), l: r4(S[1]), crop: i % 3, plot: F, edge: style.field.edge }); }
    return { plan, axis: r4(ax), houses: houses.concat(great), walls, fields };
  }
  function markOf(l) { // parts of a great building: [x, y, length, width, height, lift, turn]; each part is one instance of the people's own great house
    const R = A.rng("style:mark:" + l.seed), a = R.range(0.9, 1.1), k = l.kind;
    if (k === "tower") return [[0, 0, 0.62 * a, 0.62, 2.1, 0], [0.13, 0.02, 0.8, 0.9, 0.62, 0]]; if (k === "hall") return [[0, 0, 1.75 * a, 1.15, 0.95, 0], [0, 0, 0.5, 0.45, 0.7, 0.95]];
    if (k === "stack") return [[0, 0, 1.3 * a, 1.2, 0.62, 0], [0, 0, 0.88, 0.85, 0.55, 0.62], [0, 0, 0.5, 0.5, 0.6, 1.17]]; if (k === "pair") return [[-0.1, 0, 0.6, 0.62, 1.7 * a, 0], [0.1, 0, 0.6, 0.62, 1.35, 0]];
    if (k === "court") { const o = [[0, 0, 0.75, 0.75, 1.35 * a, 0]]; for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.283 + 0.3; o.push([0.17 * Math.cos(t), 0.17 * Math.sin(t), 0.42, 0.42, 0.7, 0, t]); } return o; }
    return [[-0.14, 0, 0.8, 0.8, 0.5, 0], [-0.045, 0, 0.8, 0.85, 0.95 * a, 0], [0.06, 0, 0.8, 0.9, 1.5, 0]];
  }

  /* ---------------------------------------------------------------- how far apart two looks are */
  function outline(n) { // half width of an average building at 28 heights, from the front and from the side, in house widths
    const H = n.height * n.width, Q = n.pitch * n.width, L = n.ratio, up = n.stilt > 0.5, lx = [0, n.wh, n.wh + 1e-3, 1], ly = [up ? 0.35 : 1, up ? 0.35 : n.wlo, n.whi, n.taper], t = n.taper, rx = [0, n.eave, n.mh, n.uh, n.th], e = [t * n.over, t * n.over, t * n.msz, t * n.usz, t * n.tsz], ex = [t * n.over, t * n.over, t * n.msx, t * n.usx, t * n.tsx], out = [], top = 3.2;
    for (let i = 0; i < 28; i++) { const y = ((i + 0.5) / 28) * top; let a = 0, b = 0; if (y < H) { const u = y / H; for (let k = 0; k < 3; k++) if (u >= lx[k] && u <= lx[k + 1]) a = lerp(ly[k], ly[k + 1], (u - lx[k]) / Math.max(1e-6, lx[k + 1] - lx[k])); b = a; } else { const u = (y - H) / Q; for (let k = 0; k < 4; k++) { const lo = Math.min(rx[k], rx[k + 1]), hi = Math.max(rx[k], rx[k + 1]); if (u >= lo && u <= hi && hi > lo) { const f = (u - rx[k]) / (rx[k + 1] - rx[k]); a = Math.max(a, lerp(e[k], e[k + 1], f)); b = Math.max(b, lerp(ex[k], ex[k + 1], f)); } } } out.push((a * n.width) / 2, (b * n.width * L) / 2); }
    return out;
  }
  function apart(g, h) { // 0 same, about 1 as different as two styles usually get
    const a = outline(g.n), b = outline(h.n); let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); const form = clamp((s / 28) * 3.1 + Math.abs(g.n.round - h.n.round) * 0.18 + Math.abs(g.n.sag - h.n.sag) * 0.3 + Math.abs(Math.abs(g.n.lean) - Math.abs(h.n.lean)) * 0.12, 0, 1.5);
    let colour = 9; for (const eye in SEE) colour = Math.min(colour, 2.7 * de(see(g.c.roof, eye), see(h.c.roof, eye)) + 1.4 * de(see(g.c.wall, eye), see(h.c.wall, eye)) + 0.4 * de(see(g.c.accent, eye), see(h.c.accent, eye))); colour = clamp(colour, 0, 1.5);
    const plan = g.d.plan === h.d.plan ? Math.abs(g.n.dense - h.n.dense) : 1; return { form, colour, plan, all: 0.42 * Math.min(form, 1) + 0.42 * Math.min(colour, 1) + 0.16 * Math.min(plan, 1) };
  }
  const early = (g) => ({ n: g.n, d: g.d, c: { roof: g.c.thatch, wall: g.c.raw, accent: g.c.accent } }), gap = (g, h) => Math.min(apart(g, h).all, apart(early(g), early(h)).all); // must hold in the first age as well
  const distance = (a, b) => { const o = apart(numbers(a), numbers(b)); for (const k in o) o[k] = r4(o[k]); return o; };

  /* ---------------------------------------------------------------- in words, for the founding screen and for prompts */
  const COLOURS = [["red", 25], ["orange", 55], ["ochre", 80], ["yellow", 100], ["green", 140], ["sea-green", 175], ["teal", 205], ["blue", 250], ["indigo", 280], ["violet", 310], ["rose", 350]];
  function hue(h) { const c = unhex(h), k = chroma(c), w = c[0] > 0.8 ? "pale " : c[0] < 0.45 ? "dark " : ""; if (k < 0.03) return c[0] > 0.84 ? "white" : c[0] < 0.42 ? "charcoal" : w + "grey"; const a = (hueOf(c) + 360) % 360; if (k < 0.075 && a > 30 && a < 110) return c[0] > 0.78 ? "cream" : c[0] > 0.6 ? "sand" : "brown"; let b = COLOURS[0], m = 999; for (const q of COLOURS) { const d = Math.abs(((a - q[1] + 540) % 360) - 180); if (d < m) { m = d; b = q; } } return w + b[0]; }
  const MATWORD = { reed: "woven reed", timber: "timber", clay: "packed clay", stone: "stone", felt: "felt and hide", snow: "white block", turf: "turf", lime: "limewash" }, LATER = ["", "", "", "", "brick, in the tone of the old ", "rendered brick, in the tone of the old ", "glass and pale stone, after the old ", "living glass, after the old "];
  const describe = (s) => { const a = Math.round(s.age), w = ROOFWORD[s.roof.shape]; return `${w[0].toUpperCase() + w.slice(1)} roofs in ${hue(s.roof.colour)} over ${hue(s.wall.colour)} walls of ${LATER[a]}${MATWORD[s.wall.material]}${s.proportions.stilts ? ", raised on posts" : ""}. Their towns are laid out in ${PLANWORD[s.plan]}, and ${s.motif.kind} mark their doors, their shields and their sails.`; };

  /* ---------------------------------------------------------------- the two building shaders. They need HEAD (lit, fin, h11, h21), CLOUD, civ(), east() and cs() of js/render.js.
     simple: today's box and roof (its geometry, aK), rows 2, 5, 6, 8. near: 72 vertices, all rows. Sizes come from the same lines; the near mesh unfolds from the
     simple shape as the near flag (tCity row 4 .x) goes from 0 to 1, so nothing jumps. iS = (length, width, height, lift) of each part, from layout(). */
  const HIDE = "{ gl_Position=vec4(2.,2.,2.,1.); return; }";
  const vertex = (near) => `
  attribute vec3 iP,iC; attribute vec4 iD,iS; attribute vec2 iE; attribute float ${near ? "aR" : "aK"}; varying vec3 vCol,vPw,vUp; varying vec4 vI; varying vec3 vW; uniform float uShadow,uYear,uCity; uniform sampler2D tStyle;
  ${near ? "varying vec4 vG,vQ,vA,vE; varying vec3 vT,vM;" : ""}
  vec4 st(float c,float r){ return texture2D(tStyle,vec2((c+.5)/256.,(r+.5)/12.)); }
  void main(){ vec3 up=normalize(iC); vCol=vec3(0.); vPw=iP; vUp=up; vI=vec4(0.); vW=vec3(0.); ${near ? "vG=vQ=vA=vE=vec4(0.); vT=vM=vec3(0.);" : ""} if(behind(up)) ${HIDE}
    float nr=cs(iD.x,4.).x; ${near ? `if(nr<.001) ${HIDE}` : `if(uShadow<.5&&nr>=.001) ${HIDE}`}
    vec4 s=cs(iD.x,0.); if(s.x+s.w<.004) ${HIDE}
    vec4 s1=cs(iD.x,1.), s2=cs(iD.x,2.), sl=cs(iD.x,3.); float kind=floor(iE.x+.5), seed=iD.z, tech=s.z, sz=s.x, r1=fract(seed*17.), r2=fract(seed*7.3), r3=fract(seed*13.7);
    float on=smoothstep(iD.y,iD.y+.045,sz)*step(.004,sz), ru=step(.01,s.w)*step(iD.y,s.w*.62)*(1.-on)*smoothstep(0.,.3,s.w), core=1.-iD.y;
    float md=smoothstep(.72,.93,tech), ind=smoothstep(.5,.64,tech)*(1.-md), great=step(4.5,kind)*step(kind,6.5), sty=max(great,step(kind,.5)), u0=.0078;
    float co=(h11(seed*53.+1.)<sl.z?sl.y:sl.x)*4.; co+=great>.5?3.:(iD.y<.2&&sl.w>3.5&&r1<.5?2.:step(h11(seed*91.+7.),fract(sl.w)));
    vec4 S2=st(co,2.),S5=st(co,5.),S6=st(co,6.),S8=st(co,8.); vec3 wall=S6.rgb*(.90+.2*r1), rf=S8.rgb*(.88+.24*r2); float win=1., lift=0., tip=S2.x, tz=S2.y, eh=S2.w, th=1.-.9*step(.5,eh), eave=1.1;
    float w=u0*S5.x, l=w*S5.y, H=w*S5.z*(1.+S5.w*core*core*(.35+.65*r3)*(.35+sz)), roof=w*S2.z;
    ${near ? "vec4 S0=st(co,0.),S1=st(co,1.),S3=st(co,3.),S4=st(co,4.),S7=st(co,7.),S9=st(co,9.),SA=st(co,10.),SB=st(co,11.); H*=1.+nr*SB.x*(r2-.5)*1.4;" : ""}
    if(sty>.5){ lift=iS.w*H+step(.01,iS.w)*roof*.3; H*=iS.z; w*=iS.y; l*=iS.x; roof*=iS.y; }
    if(kind==0.&&ind>.5&&r3>.94){ w*=.36; l=w; H*=2.6; roof=0.; win=0.; sty=0.; } /* a chimney */
    if(kind==5.) on=min(on,1.)*s2.y*smoothstep(.14,.24,sz);
    if(kind==1.){ on=smoothstep(0.,8.,uYear-iE.y)*uLife; ru=0.; w=.0062+.0042*sz; l=w; H=.0085+.0080*sz; roof=.013+.017*sz; tip=.05; tz=.05; wall=vec3(.94,.87,.72); rf=vec3(1.,.70,.24); win=0.; }
    if(kind==2.||kind==3.){ on=clamp(s2.x*1.6-iD.y*.6,0.,1.)*step(.004,sz); ru=0.; win=0.; wall=mix(vec3(.66,.60,.52),S6.rgb,.5)*(.85+.3*r1); rf=wall; if(kind==2.){ l=iE.y; w=.0024; H=.0062; roof=0.; } else { w=.0056; l=w; H=.0105; roof=.0052; tip=.05; tz=.05; rf=S8.rgb; } }
    if(kind==4.){ on=smoothstep(.16,.24,sz)*s2.z; ru=0.; win=0.; l=mix(.0034,.0021,uNear); w=mix(.024,.019,uNear); H=.0017; roof=0.; wall=vec3(.40,.28,.18); rf=vec3(.50,.36,.24); }
    if(kind==7.){ on=smoothstep(.12,.5,s1.z)*(1.-step(.9,iD.y)); ru=0.; win=0.; w=.0072; l=w; H=.0006; roof=.0078; tip=.03; tz=.03; rf=mix(civ(s2.w),vec3(.95,.88,.74),.25); wall=rf*.6; }
    if(sty<.5){ eh=0.; th=1.; if(kind==2.||kind==4.||kind==0.) { eave=1.; tip=1.; tz=1.; } }
    { float lf=smoothstep(0.,.22,uLife*1.2-.25-iD.y*.45-seed*.2); on*=lf; ru*=lf; }
    if(kind<.5||great>.5) on*=smoothstep(.13,.22,sz); /* until then render draws a camp */
    float gone=max(on,ru); if(gone<.08) ${HIDE}
    if(ru>on){ H*=.16+.42*r2; roof=0.; w*=.9; win=0.; sty=0.; lift=0.; wall=mix(vec3(.38,.35,.31),vec3(.26,.31,.18),r1); rf=wall; }
    float burn=smoothstep(.6,1.,s1.z)*step(kind,6.5); if(burn>.0&&kind!=1.&&kind!=2.){ float hit=step(.45,r2)*burn; H*=1.-.5*hit; roof*=1.-hit; wall=mix(wall,vec3(.10,.07,.06),burn*.75); rf=mix(rf,vec3(.09,.06,.05),burn*.8); }
    float rise=gone*(1.+.35*sin(gone*3.1416)); w*=.55+.45*gone; l*=.55+.45*gone; H*=rise; roof*=rise; lift*=rise;
    float K=1.+uCity*(kind==1.||kind==2.?1.:kind==4.?0.:1.), Kp=K; if(kind<2.||kind>3.) if(kind!=7.) K*=1.-(kind==0.?.12:kind==4.?.0:kind==1.?.50:.08)*uNear; w*=K;l*=K;H*=K;roof*=K;lift*=K;
    vec2 d=position.xz, z=vec2(1.); float y=0., k=0.;
    ${near ? `float R=floor(aR+.5), f=R<5.5?0.:R<6.5?S0.z:R<7.5?S1.z:1., nx=nr*sty, hf=R<4.5?0.:R<5.5?S2.w:R<6.5?S0.z:R<7.5?S1.z:S3.w;
    /* the simple shape */ if(R<.5) y=0.; else if(R<2.5) y=H*S4.x; else if(R<4.5) y=H; else { y=H+roof*mix(eh,th,f); z=mix(vec2(eave),vec2(tip,tz),f); }
    /* the people's own */ vec2 z1=vec2(1.); float y1=y; if(R<.5) z1=vec2(S4.w>.5?S4.y:1.); else if(R<1.5) z1=vec2(S4.y); else if(R<2.5) z1=vec2(S4.z); else { z1=vec2(S3.z); if(R>4.5){ z1*=R<5.5?vec2(S1.w):R<6.5?S0.xy:R<7.5?S1.xy:S2.xy; y1=H+roof*hf; if(R>5.5||S2.w<.5) y1+=roof*S3.x*(abs(d.x)*2.-.35)*max(hf,.25); } }
    if(kind==1.&&R<3.5) z*=1.35-.35*y/max(H,1e-6);
    z=mix(z,z1,nx); y=mix(y,y1,nx); d=mix(d,normalize(d)*.54,S0.w*nx); k=R<3.5?0.:R<5.5?1.:R<6.5?1.35:R<7.5?1.7:2.;
    vec2 q=vec2(d.x*l*z.x,d.y*w*z.y+w*S3.y*hf*S3.z*nx*step(4.5,R)); float tw=SB.z*nx*y/max(H+roof,1e-6), ct=cos(tw), sn=sin(tw); q=vec2(q.x*ct-q.y*sn,q.x*sn+q.y*ct);
    vG=vec4(q.x,y,q.y,H)/(u0*K); vQ=vec4(nr,floor(SB.y+.5),S4.w>.5&&sty>.5?S4.x:0.,SB.w); vT=mix(S7.rgb,civ(s1.x),great*.7); /* the people's colour: only in the trim of great buildings */ vA=vec4(S9.rgb,sty>.5?S8.w:-1.); vE=vec4(S7.w,S6.w,SA.w,S9.w); vM=vec3(S3.w<.5&&S2.w<.5&&sty>.5?1.:0.,great,seed); ` : `k=aK; y=aK<.5?H*position.y:aK<1.5?H+roof*eh:H+roof*th; if(aK>.5) z=aK<1.5?vec2(eave):vec2(tip,tz); if(kind==1.&&aK<.5) z*=1.35-.35*position.y; vec2 q=vec2(d.x*l*z.x,d.y*w*z.y);`}
    vec3 e=east(up), n=cross(up,e); float cr=cos(iD.w), sr=sin(iD.w);
    vec3 bs=iC+(iP-iC)*Kp+e*(q.x*cr-q.y*sr)+n*(q.x*sr+q.y*cr); y+=lift; vec3 p=bs+up*(y-(lift>0.?0.:.0014*K));
    if(uShadow>.5){ float g=max(dot(up,uSun),.14); vec3 t=uSun-up*dot(up,uSun); float tl=length(t); p=bs-t/max(tl,1e-3)*(y*min(tl/g,2.4))+up*.0013; }
    vCol=k<.5?wall:rf; vCol=mix(vCol,vec3(1.3,1.0,.6),on*(1.-on)*2.4*(1.-step(6.5,kind)));
    vI=vec4(win*s.y*(1.-s1.y*.8)*on*(1.-burn),md,seed,kind==1.?on:win<.5?-1.:0.); vW=vec3(position.x+position.z,y/(.0046*K),k); vPw=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;

  const MARK = `float mark(float k,float x,float v){ x*=5.;
    if(k<.5) return step(.5,fract(v*2.+.25)); if(k<1.5) return mod(floor(x)+floor(v*2.),2.); if(k<2.5) return step(abs(v-.5-(abs(fract(x*.5)-.5)*1.3-.32)),.19); if(k<3.5) return step(abs(fract(x*.5)-.5)*1.7+abs(v-.5),.44);
    if(k<4.5) return step(abs(v-.5-.24*sin(x*3.1416)),.18); if(k<5.5) return step(fract(x),.42); if(k<6.5) return step(min(abs(fract(x*.4+v*.5)-.5),abs(fract(x*.4-v*.5)-.5)),.1); if(k<7.5) return step(length(vec2(fract(x)-.5,(v-.5)*.9)),.31);
    if(k<8.5) return step(v,floor(abs(fract(x*.25)-.5)*8.+.5)/4.); if(k<9.5){ float r=floor(v*2.); float d=length(vec2(fract(x+.5*r)-.5,fract(v*2.))); return step(d,.52)*step(.26,d); } if(k<10.5) return max(step(v,.36),step(fract(x),.36)); return step(min(abs(fract(x*.5+v)-.5),abs(fract(x*.5-v)-.5)),.13); }`;
  const NIGHT = "float night=max(1.-smoothstep(-.1,.16,dot(vUp,uSun)),uDark*.9);";
  const fragment = (near) => `varying vec3 vCol,vPw,vUp; varying vec4 vI; varying vec3 vW; ${near ? "varying vec4 vG,vQ,vA,vE; varying vec3 vT,vM; " + MARK : ""}
  void main(){ vec3 N=normalize(cross(dFdx(vPw),dFdy(vPw))), V=normalize(uCam-vPw); if(dot(N,V)<0.) N=-N; vec3 N2=normalize(N+vUp*.1), al=vCol; float glow=0., sheen=0.; ${NIGHT}
    ${near ? `vec3 L=vG.xyz, A1=dFdx(L), A2=dFdy(L), Nl=normalize(cross(A1,A2)+1e-9); float nr=vQ.x, H=vG.w, v=L.y, ny=abs(Nl.y); vec2 t2=normalize(vec2(-Nl.z,Nl.x)+1e-5); float u=dot(L.xz,t2), px=length(vec2(length(A1),length(A2))); vec4 t=texture(tN,vPw*260.+vI.z*3.);
    if(vA.w>-.5&&vI.w<.5){ float mk=floor(vA.w), fo=fract(vA.w), gl=vE.z; vec3 q=al;
      bool body=vW.z<.01, gable=!body&&(ny<.13||(vM.x>.5&&ny<.5));
      if(body||gable){ if(gable) q=mix(q,mix(vCol,vT,.35),.8);
        if(vQ.z>0.&&body&&v<vQ.z*H-.015){ if(nr>.5&&abs(fract(u/.27)-.5)<.37) discard; q=vT*.55+.05; }
        else if(ny<.6){ float fh=.06+.11*fo, per=mix(9.,1.7,smoothstep(.4,.8,gl)), dn=gable?v-H:mod(H-v,per), fz=step(.025,dn)*step(dn,.025+fh); 
          q*=mix(1.,.80+.38*t.a,1.-gl*.7); q*=mix(mix(vec3(.70,.62,.55),vec3(1.),gl),vec3(1.),smoothstep(0.,.3,v+(t.r-.5)*.2)); 
          float kO=floor(vE.x+.5), sh=mix(.36,.19,gl), cw=mix(kO==3.?.42:.29,.16,gl), top=gable?9.:H-fh-.05; vec2 g=vec2(u/cw+.5,(v-.02-vQ.z*H)/sh), f=fract(g), c=floor(g); float has=step(h21(c+vM.z*91.),.25+.75*vE.y)*step((c.y+1.)*sh+vQ.z*H,top)*step(0.,g.y)*float(body);
          vec2 hw=kO<.5?vec2(.09,.28):kO<1.5?vec2(.21,.22):kO<2.5?vec2(.16,.36):kO<3.5?vec2(.38,.2):kO<4.5?vec2(.33,.40):vec2(.27,.27); if(kO==4.&&c.y>.5) hw=vec2(.2,.24); hw=mix(hw,vec2(.42,.36),smoothstep(.4,.9,gl)); vec2 a=abs(f-vec2(.5,.52)); float bl=clamp(px/cw*1.2,.02,.5);
          float in1=kO>4.5&&gl<.5?1.-smoothstep(hw.x-bl,hw.x+bl,length(a*vec2(1.,sh/cw))):(1.-smoothstep(hw.x-bl,hw.x+bl,a.x))*(1.-smoothstep(hw.y-bl,hw.y+bl,a.y)); if(kO==4.&&c.y<.5&&f.y>.6) in1*=step(length(vec2(a.x,(f.y-.6)*1.3)),.35);
          float fr=(1.-smoothstep(hw.x+.05,hw.x+.05+bl,a.x))*(1.-smoothstep(hw.y+.06,hw.y+.06+bl,a.y))*has*(1.-gl); in1*=has; float fade=smoothstep(.55,.2,px/cw);
          q=mix(q,vT,fr*.7*fade); vec3 rv=reflect(-V,N); float sk=dot(rv,vUp)*.5+.5; vec3 pane=mix(vec3(.07,.06,.065),mix(vCol*(.45+.35*h21(c+3.)),mix(vCol*.35,uAtm*.75+.08,sk*sk),.10+.45*pow(1.-max(dot(N,V),0.),1.5)+.22*h21(c+5.)),gl); q=mix(q,pane,in1*mix(.35,1.,fade)); glow=in1*step(.38,h21(c+vM.z*37.)); sheen=gl*(.35+.65*in1); if(gl>.3) q*=1.15;
          if(body&&c.x==0.&&v-vQ.z*H<.30&&a.x<.27&&gl<.6&&v>vQ.z*H) q=mix(q,vA.rgb*.62,fade);
          float m=mark(mk,u*vE.w,clamp((dn-.025)/fh,0.,1.)); vec3 fc=mix(vT,vA.rgb,m); q=mix(q,mix(mix(vT,vA.rgb,.5),fc,smoothstep(.30,.10,px)),fz*(.55+.45*fo)*(1.-gl*.25));
          if(mk==6.&&body&&gl<.3) q=mix(q,vT,.8*fade*step(abs(abs(fract(u/.58)-.5)-abs(fract(v/.72)-.5)),.05)); }
        q=mix(q,q*vec3(.62,.58,.56),vQ.w*.45*(.6+.8*t.r)); }
      else { float r=vQ.y, z=v-H; q*=.84+.32*t.a; float fd=smoothstep(.22,.06,px);
        if(r>.5&&r<1.5) q*=mix(1.,(.76+.38*fract(z*11.)),fd); else if(r>1.5&&r<2.5) q*=mix(1.,.72+.4*smoothstep(.1,.3,abs(fract(u*4.5)-.5)),fd); else if(r>2.5&&r<3.5) q=mix(q,mix(vT,vA.rgb,.25),step(vW.z,1.09)*.85+step(1.93,vW.z)*.7); else if(r>3.5&&r<4.5) q=mix(q,mix(q*1.35+.05,vA.rgb,.35),step(.5,fract(u*1.6))*.75); else if(r>4.5) q*=mix(1.,.74+.5*h21(floor(vec2(u,z)*4.5)+vM.z*9.),fd);
        q=mix(q,vec3(.13,.24,.07)*(.7+.7*t.g),smoothstep(.6,.8,vE.z)*step(vW.z,1.5)*smoothstep(.44,.56,t.r)*fd*.85); sheen=vE.z*.4; q*=.86+.14*smoothstep(1.,1.5,vW.z); }
      al=mix(vCol,q,nr); }
    else if(vI.w<-.5) al*=mix(1.,.72+.5*t.a+.2*step(.12,fract(v*4.))-.1,nr);
    vec3 c=lit(al,N2,vUp,cloudSh(vUp),.8+.2*vW.z); vec3 hv=normalize(uSun+V); c+=uSunCol*sheen*nr*dayAt(vUp)*(pow(max(dot(N,hv),0.),24.)*.22)+uAtm*sheen*nr*.10*dayAt(vUp)*pow(1.-max(dot(N,V),0.),2.);
    c+=mix(vec3(2.6,1.05,.28),mix(vec3(2.,1.7,1.1),vCol*3.,.35),vE.z)*glow*night*vI.x*1.4*nr;`
    : `vec3 c=lit(al,N2,vUp,cloudSh(vUp),.8+.2*vW.z); if(vW.z<.01&&vI.w>-.5&&vI.w<.5&&abs(dot(N,vUp))<.5){ vec2 g=vec2(vW.x*4.,vW.y*2.2), f=fract(g); float w=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.8)*step(.35,h21(floor(g)+vI.z*91.)); c*=1.-w*.2*vI.y; c+=mix(vec3(2.6,1.05,.28),vec3(2.,1.7,1.1),vI.y)*w*night*vI.x*1.6; }`}
    c+=vec3(1.6,.9,.25)*max(vI.w,0.)*(.08+.6*night)*smoothstep(.5,2.,vW.z); gl_FragColor=fin(c,1.); }`;
  function mesh() { // the near mesh: nine rings of eight. Attributes position (x, 0, z in -.5...5) and aR (ring); indexed
    const p = [], r = [], ix = [], c = [[-0.5, 0.5], [0, 0.5], [0.5, 0.5], [0.5, 0], [0.5, -0.5], [0, -0.5], [-0.5, -0.5], [-0.5, 0]];
    for (let k = 0; k < 9; k++) for (const q of c) { p.push(q[0], 0, q[1]); r.push(k); } for (let k = 0; k < 8; k++) if (k !== 3) for (let i = 0; i < 8; i++) { const a = 8 * k + i, b = 8 * k + ((i + 1) % 8); ix.push(a, b, b + 8, a, b + 8, a + 8); } for (let i = 1; i < 7; i++) ix.push(64, 64 + i, 65 + i);
    return { position: new Float32Array(p), aR: new Float32Array(r), index: new Uint16Array(ix) };
  }
  const GLSL = { vertex, fragment, mesh };

  A.Style = { of, age, meet, pack, layout, quarters, distance, numbers, describe, outline: (s, a) => outline(numbers(s, a).n), lab: unhex, see: (h, eye) => hex(see(unhex(h), eye)), borrowed: (s) => borrowed(blend(s.gene)), GLSL, ROWS, COLUMNS, NUM, KEYS, ROOFS, MEET };
})(typeof window !== "undefined" ? window : globalThis);
