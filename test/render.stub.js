// Stub history for test/render.html and test/preview, used only while js/history.js is missing. Not shipped.
(function (root) {
  const A = (root.AEON = root.AEON || {}), cl = (x, a, b) => Math.min(b, Math.max(a, x));
  if (A.History) return;
  A.History = { stub: true, create(w, seed) {
    const r = A.rng(seed + ":h"), land = []; for (let i = 0; i < w.n; i++) if (w.elev[i] >= 0 && w.fertility[i] > 0.15) land.push(i);
    const hues = ["#d8563f", "#e2a33b", "#4f8fd6", "#8f5cc4", "#3fae8b", "#d86a9c", "#7da83a", "#c97b45", "#5bc0cf", "#b34a63", "#6673d9", "#d9c24f"], civs = [], cities = [], events = [];
    for (let i = 0; i < 24; i++) { const born = 400 + i * 330 + r.int(0, 200); civs.push({ id: i, name: "People " + i, color: hues[i % 12], born, died: i % 5 === 4 || i > 18 ? null : born + r.int(1500, 4200), capital: r.pick(land), traits: {}, sigilSeed: "s" + i, reach: r.range(0.25, 0.6) }); }
    const D = (a, b) => Math.acos(cl(w.pos[3 * a] * w.pos[3 * b] + w.pos[3 * a + 1] * w.pos[3 * b + 1] + w.pos[3 * a + 2] * w.pos[3 * b + 2], -1, 1));
    for (const c of civs) for (let k = 0; k < 8; k++) { let cell = c.capital; if (k) { cell = r.pick(land); for (let q = 0; q < 60 && D(cell, c.capital) > c.reach * 0.8; q++) cell = r.pick(land); if (D(cell, c.capital) > c.reach * 0.8) continue; } if (cities.some((q) => D(q.cell, cell) < 0.05)) continue; const founded = c.born + k * 160; cities.push({ id: cities.length, civ: c.id, name: "City", cell, founded, died: c.died && r.chance(0.6) ? c.died + 60 : null, peak: r.range(2e4, k ? 4e5 : 2e6) }); }
    cities.forEach((c, i) => i % 9 === 0 && events.push({ id: i, year: c.founded + 300, type: "wonder", civ: c.civ, city: c.id, cell: c.cell, weight: 4 }));
    for (let y = 900; y < 9900; y += 90) { const a = r.pick(civs); events.push({ id: events.length, year: y, type: r.pick(["war", "plague", "conquest"]), civ: a.id, other: r.pick(civs).id, cell: a.capital, weight: 3 }); }
    events.sort((a, b) => a.year - b.year);
    const dark = (y) => (y > 5200 && y < 5900 ? 0.12 : 1), tech = (y) => cl((y / 10000) * 11.9, 0, 11), J = A.noise3(seed + "o");
    const mood = (y) => dark(y) < 1 ? "dark" : y > 9000 ? "stellar" : y > 7600 ? "industrial" : y < 1500 ? "dawn" : y > 4200 && y < 5200 ? "strife" : y > 3000 && y < 4200 ? "golden" : "growth";
    return { seed, years: 10000, step: 10, civs, cities, events, discoveries: [],
      ownerAt(y, out) { out = out || new Int16Array(w.n); const al = civs.filter((c) => c.born <= y && (c.died == null || c.died > y)); for (let i = 0; i < w.n; i++) { out[i] = -1; if (w.elev[i] < 0) continue; let b = 0; for (const c of al) { const g = c.reach * cl((y - c.born) / 1500, 0.06, 1) * (0.8 + 0.5 * J(w.pos[3 * i] * 4, w.pos[3 * i + 1] * 4, w.pos[3 * i + 2] * 4 + c.id)) - D(i, c.capital); if (g > b) { b = g; out[i] = c.id; } } } return out; },
      cityPop(id, y) { const c = cities[id]; return y < c.founded || (c.died != null && y >= c.died) ? 0 : c.peak * cl((y - c.founded) / 2500, 0.03, 1) * dark(y) * (0.3 + 0.7 * y / 10000); },
      civStats(id, y) { return { cells: 100, pop: 1e5, cities: 3, tech: tech(y) }; }, worldPop: (y) => y * 1e4,
      era: (y) => ({ name: "Era", mood: mood(y), tension: 0.3, tech: tech(y) }),
      routes(y) { const al = cities.filter((c) => c.founded < y && (c.died == null || c.died > y)), o = []; for (let i = 0; i + 3 < al.length && o.length < 40; i++) { const a = al[i], b = al[i + (i % 3) + 1], d = D(a.cell, b.cell); if (d < 1.2) o.push({ a: a.id, b: b.id, kind: i % 2 ? "sea" : "land" }); } return o; } };
  } };
})(typeof window !== "undefined" ? window : globalThis);
