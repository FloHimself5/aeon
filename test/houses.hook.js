// The hook for js/render.js, exactly as tried in test/houses.html: [text to find, text to put in its place]. Without AEON.Houses nothing changes.
// To insert it for good: node test/houses.hook.js  prints whether every place is still found; node test/houses.hook.js --write js/render.js inserts it.
(function (root) {
  const HOOK = [
    // 1. create the crowd and feed it with the near towns of the first two ages and with the camps
    ["    /* the detailed houses stand in a small buffer of their own", `    /* real small buildings (js/houses.js) for near camps and villages; later ages keep the detailed mesh until js/houses.js has them */
    const crowd = A.Houses && STY && !low ? A.Houses.crowd({ THREE, shadow: shadowF, ground: surfR, add: (g, m, order) => { const x = add(g, m, order); if (order === 3) nearOnly.push(x); return x; }, mat: (vs, fs, x) => { const m = x.shadow ? mat(EAST + CITY + vs, fs, { cells: 1, u: x.uniforms, p: lifted(4) }) : mat(EAST + CITY + vs, fs, { cells: 1, cloud: 1, u: x.uniforms }); m.side = THREE.DoubleSide; return m; } }) : null;
    const crowdAge = (c) => { const v = Math.round(cityD[CW + 4 * c]); return [v, styles[v] ? Math.max(0, styleAge[v]) : 99]; };
    const crowdHas = (c) => !!crowd && crowdAge(c)[1] < 2.6 && !(cityD[4 * c + 3] > 0.05), crowdSkips = (c, k) => crowdHas(c) && (k === 0 || k === 5 || k === 6 || k === 8);
    const HUTS = [[0.2, 0.8], [1.15, 0.72], [2.15, 0.82], [3.3, 0.78], [4.15, 0.82], [5.4, 0.86], [2.75, 1.22], [0.7, 1.2], [1.7, 1.25], [3.75, 1.24], [4.8, 1.26]], crowdPlaces = new Map();
    function crowdFeed(set, dt) { const L = []; for (const c of set) { if (!crowdHas(c)) continue; const [civ, age] = crowdAge(c), size = cityD[4 * c], camp = size < 0.19, id = cities[c].cell + (camp ? "c" : "t") + master.by[c].length; let q = crowdPlaces.get(id); if (!q) { if (camp) { const w = campSpot(cities[c].cell), l = Math.hypot(...w.p), u0 = w.p.map((v) => v / l), hs = []; HUTS.forEach((h, i) => { const p = offset(u0[0], u0[1], u0[2], h[0] + w.an, h[1] * 0.0215); if (dry(p)) hs.push({ p, turn: h[0] + w.an + Math.PI / 2, rank: hs.length / 12, seed: (i * 0.618 + 0.13) % 1, kind: 0 }); }); q = { centre: u0, houses: hs }; } else q = { centre: [cityPos[3 * c], cityPos[3 * c + 1], cityPos[3 * c + 2]], houses: master.by[c].map((i) => ({ p: [master.iP[3 * i], master.iP[3 * i + 1], master.iP[3 * i + 2]], rank: master.iD[4 * i + 1], seed: master.iD[4 * i + 2], turn: master.iD[4 * i + 3], kind: master.iE[2 * i] })) }; crowdPlaces.set(id, q); } L.push({ id: c, key: cities[c].cell, style: styles[civ], civ, age, size, camp, centre: q.centre, houses: q.houses }); } crowd.set(L); crowd.tick(dt, cam.position); }
    /* the detailed houses stand in a small buffer of their own`],
    ["for (const i of master.by[c]) { if (m >= NBC) break; for (const n2 in nbB)", "for (const i of master.by[c]) { if (m >= NBC) break; if (crowdSkips(c, master.iE[2 * i])) continue; for (const n2 in nbB)"],
    ["nbM.visible = set.length > 0 && nbM.geometry.instanceCount > 0; }", "nbM.visible = set.length > 0 && nbM.geometry.instanceCount > 0; if (crowd) crowdFeed(set, dt); }"],
    ["const key = set.join(); if (key !== nearKey)", "const key = set.map((c) => c + (crowdHas(c) ? 'h' : '')).join(); if (key !== nearKey)"],
    // 2. the old tents go; fire, people, boat and racks stay
    ["PLACE.forEach((t, i) => hut(q, V,", "if (!crowd) PLACE.forEach((t, i) => hut(q, V,"],
  ];
  const apply = (src) => { const missing = []; for (const [a, b] of HOOK) { if (src.split(a).length !== 2) missing.push(a.slice(0, 60)); else src = src.replace(a, () => b); } return { src, missing }; };
  root.HOUSES_HOOK = apply;
  if (typeof module !== "undefined" && typeof require !== "undefined" && require.main === module) { const fs = require("fs"), f = process.argv[3] || require("path").join(__dirname, "../js/render.js"), r = apply(fs.readFileSync(f, "utf8")); console.log(r.missing.length ? "not found: " + r.missing.join(" | ") : "every place found"); if (process.argv[2] === "--write" && !r.missing.length) { fs.writeFileSync(f, r.src); console.log("inserted into " + f); } }
})(typeof window !== "undefined" ? window : globalThis);
