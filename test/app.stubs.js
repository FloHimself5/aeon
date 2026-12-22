// Stand-ins for modules that are missing. Each part is used only if test/app.drive.mjs asks for it.
(function (root) {
  const A = root.AEON, want = root.__stubs || [], use = (n) => want.includes(n);
  if (A.Culture && !A.Culture.myth) A.Culture.myth = () => ({ title: "Why the tide keeps time", text: "Before there were days, the sea breathed in and forgot to breathe out. A woman named the first wave, and it was so surprised that it came to her. The others followed. They have been leaving ever since, but politely." });
  if (A.Culture && !A.Culture.describe) A.Culture.describe = (e, x) => ({ title: { war: "The War of the Two Bridges", plague: "The Grey Cough", wonder: "The Stair at " + x.city.name }[e.type] || "The " + e.type + " at " + x.city.name, text: "It began with a boundary stone moved in the night, nine paces, by someone who swore it had always been there. By winter the " + x.civ.name + " had stopped arguing about the stone." });
  if (use("history")) A.History = { create(w, seed) {
    const r = A.rng(seed + ":stubhist"), landc = []; for (let i = 0; i < w.n; i++) if (w.elev[i] >= 0 && w.fertility[i] > 0.2) landc.push(i);
    const civs = [], cities = [], events = [], hues = ["#c8553d", "#d9a441", "#6a9f7e", "#4f86a8", "#a9698a", "#8c9c4a", "#d07f5a", "#5fb0aa", "#7f78b5", "#b9b08a"];
    for (let i = 0; i < 26; i++) { const parent = i < 5 ? null : r.int(0, i - 1), born = i < 5 ? r.int(20, 90) * 10 : Math.min(9000, civs[parent].born + r.int(60, 260) * 10), died = r.chance(0.8) ? Math.min(9990, born + r.int(60, 320) * 10) : null;
      const lang = A.Culture.createLanguage(seed + i, parent == null ? undefined : civs[parent].lang), traits = { warlike: r(), seafaring: r(), devout: r(), inventive: r(), mercantile: r() };
      const c = { id: i, name: lang.peopleName("p" + i), color: hues[i % 10], lang, parent, born, died: died && died > born ? died : null, capital: r.pick(landc), traits, sigilSeed: seed + i, size: 0.4 + r() };
      c.myth = A.Culture.myth({ seed: seed + i, lang, people: c.name, biomeName: "grassland", coastal: true, year: born, traits }); civs.push(c);
      for (let k = 0; k < 5; k++) { const f = c.born + r.int(0, 40) * 10; cities.push({ id: cities.length, civ: i, name: lang.placeName("c" + k), cell: k ? r.pick(landc) : c.capital, founded: f, died: c.died && r.chance(0.5) ? c.died + 20 : null, peak: 90000 * r() }); } }
    const types = "birth city war conquest peace plague famine discovery wonder voyage schism golden collapse prophet disaster trade".split(" ");
    for (let i = 0; i < 420; i++) { const y = r.int(20, 998) * 10, al = civs.filter((c) => c.born <= y && (c.died == null || c.died > y)); if (!al.length) continue; const c = r.pick(al), t = r.pick(types), ci = r.pick(cities.filter((k) => k.civ === c.id));
      events.push({ year: y, type: t, civ: c.id, city: ci.id, cell: ci.cell, weight: r.chance(0.045) ? 5 : r.int(1, 4), ...A.Culture.describe({ type: t, year: y }, { civ: c, city: ci, lang: c.lang, year: y, seed: seed + i }) }); }
    events.sort((a, b) => a.year - b.year); events.forEach((e, i) => (e.id = i));
    const wave = (y) => 0.55 + 0.45 * Math.sin(y / 700) * Math.sin(y / 1900 + 1), alive = (c, y) => c.born <= y && (c.died == null || c.died > y);
    const pop = (c, y) => (alive(c, y) ? 40000 * c.size * Math.exp(y / 1500) * wave(y) * Math.min(1, (y - c.born + 20) / 500) * (c.died == null ? 1 : Math.min(1, (c.died - y + 20) / 300)) : 0);
    const P = w.pos, moods = ["dawn", "growth", "golden", "strife", "dark", "growth", "golden", "industrial", "strife", "stellar"], names = ["The First Fires", "The Long Furrow", "The Bronze Noon", "The Century of Knives", "The Quiet", "The Mending", "The Gilded Tide", "The Smoke Years", "The Breaking", "The Open Sky"];
    return { years: 10000, step: 10, civs, cities, events, discoveries: [], ending: { kind: "garden", title: "A quiet garden", text: "The last engines were left where they stopped, and moss had them by spring. Those who remain keep bees, argue about rain, and look up on clear nights without needing to go." },
      ownerAt(y, out) { out = out || new Int16Array(w.n); out.fill(-1); const L = civs.filter((c) => alive(c, y)); for (const i of landc) { let b = -1, bd = 0.8; for (const c of L) { const j = c.capital, d = P[3 * i] * P[3 * j] + P[3 * i + 1] * P[3 * j + 1] + P[3 * i + 2] * P[3 * j + 2]; if (d > bd) { bd = d; b = c.id; } } out[i] = b; } return out; },
      cityPop: (id, y) => { const c = cities[id]; return c.founded <= y && (c.died == null || c.died > y) ? c.peak * wave(y) : 0; },
      civStats: (id, y) => ({ cells: 100, pop: pop(civs[id], y), cities: cities.filter((c) => c.civ === id && c.founded <= y).length, tech: y / 900 }),
      worldPop: (y) => civs.reduce((s, c) => s + pop(c, y), 0), era: (y) => { const i = Math.min(9, Math.floor(y / 1000)); return { name: names[i], mood: moods[i], tension: 0.4, tech: i }; }, routes: () => [] };
  } };
  if (use("render")) A.Render = { create(cv, w, h) { // a flat orthographic globe
    const g = cv.getContext("2d"), on = {}; let lon = 0, lat = 0.2, y = 0, own, dead = false, fly = null, W, H, R, mode = "living", t0 = 0, ready = 0;
    const size = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W; cv.height = H; R = Math.min(W, H) * 0.42; }; size();
    const proj = (i) => { const x = w.pos[3 * i], py = w.pos[3 * i + 1], z = w.pos[3 * i + 2], a = x * Math.cos(lon) - z * Math.sin(lon), b = x * Math.sin(lon) + z * Math.cos(lon), c = py * Math.cos(lat) - b * Math.sin(lat), d = py * Math.sin(lat) + b * Math.cos(lat); return { x: W / 2 + a * R, y: H / 2 - c * R, visible: d > 0.15, d }; };
    const draw = (t) => { if (dead) return; requestAnimationFrame(draw); const dt = Math.min(0.1, (t - t0) / 1000); t0 = t; if (fly) { fly.t = Math.min(1, fly.t + dt / 1.4); lon = fly.a + (fly.b - fly.a) * fly.t; lat = fly.c + (fly.d - fly.c) * fly.t; if (fly.t === 1) fly = null; } else lon += dt * 0.02;
      if (t < ready) return; ready = t + 60; g.fillStyle = "#03101a"; g.fillRect(0, 0, W, H); own = h.ownerAt(y, own); const s = Math.max(3, R / 38);
      for (let i = 0; i < w.n; i++) { const p = proj(i); if (p.d < 0) continue; g.globalAlpha = 0.35 + 0.65 * p.d; g.fillStyle = mode === "peoples" && own[i] >= 0 ? h.civs[own[i]].color : A.World.BIOMES[w.biome[i]].color; g.fillRect(p.x - s / 2, p.y - s / 2, s * 1.2, s * 1.2); } g.globalAlpha = 1; };
    requestAnimationFrame(draw);
    const at = (e) => { let b = null; for (let i = 0; i < w.n; i++) { const p = proj(i); if (p.d < 0) continue; const d = Math.hypot(p.x - e.offsetX, p.y - e.offsetY); if (d < 20 && (!b || d < b.d)) b = { d, cell: i }; } if (!b) return null; const c = h.cities.find((c) => c.cell === b.cell && c.founded <= y); return { cell: b.cell, city: c ? c.id : null, civ: own[b.cell] >= 0 ? own[b.cell] : null }; };
    let dx = 0; cv.addEventListener("pointerdown", (e) => (dx = e.clientX)); cv.addEventListener("click", (e) => { const p = Math.abs(e.clientX - dx) < 5 && at(e); if (p && on.pick) on.pick(p); }); cv.addEventListener("pointermove", (e) => on.hover && on.hover(at(e), e.offsetX, e.offsetY));
    return { setYear: (v) => (y = v), setMode: (m) => (mode = m), flyTo: (i) => { fly = { t: 0, a: lon, b: Math.atan2(w.pos[3 * i], w.pos[3 * i + 2]), c: lat, d: Math.asin(w.pos[3 * i + 1]) * 0.7 }; }, select() {}, resize: size, dispose: () => (dead = true), on: (n, f) => (on[n] = f), project: proj, pulse() {}, setPaused() {}, intro() {} };
  } };
  // wars and city states over the real history, until history.js has its own
  if (A.History) { const make = A.History.create; A.History.create = (w, seed) => { const h = make(w, seed); if (typeof h.warsAt === "function") return h; const r = A.rng(seed + ":stubwars");
    h.wars = h.events.filter((e) => e.type === "war" && e.other != null).map((e, i) => { const start = e.year + r() * 5, end = Math.min(10000, start + r.int(12, 70)), n = r.int(2, 7), battles = []; for (let k = 0; k < n; k++) battles.push({ year: start + ((end - start) * (k + 0.6)) / (n + 0.2), cell: e.cell != null ? e.cell : h.civs[e.civ].capital, winner: r.chance(0.55) ? e.civ : e.other, size: r.int(1, 5), city: null }); return { id: i, a: e.civ, b: e.other, start, end, winner: r.chance(0.8) ? (r.chance(0.6) ? e.civ : e.other) : null, name: e.title, eventId: e.id, battles }; });
    h.warsAt = (y) => h.wars.filter((q) => q.start <= y && q.end > y);
    h.cityState = (id, y) => { const c = h.cities[id], pop = h.cityPop(id, y), p0 = h.cityPop(id, y - 20), own = c.died != null && y >= c.died ? null : c.civ; return { pop, tier: pop < 400 ? 0 : pop < 2500 ? 1 : pop < 12000 ? 2 : pop < 60000 ? 3 : pop < 600000 ? 4 : 5, owner: own, state: y < c.founded ? "unfounded" : c.died != null && y >= c.died ? "ruined" : pop > p0 * 1.02 ? "growing" : pop < p0 * 0.98 ? "shrinking" : "stable" }; };
    return h; }; }
  // nudges over the real history, until history.js replays them itself
  if (A.History) { const make = A.History.create; A.History.create = (w, seed, nudges) => { const h = make(w, seed, nudges); if (h.nudges || !nudges) return h; h.stubbed = true;
    h.nudges = nudges.map((n, i) => { if (/fail/.test(n.text)) return { ...n, applied: false, reason: "They have no ships yet" }; const e = { id: 90000 + i, year: n.year + 3, type: n.type === "disaster" ? "disaster" : n.type, civ: n.civ, city: n.city, cell: n.cell, weight: 4, title: "What was asked for", text: "Nobody could say who had asked. It happened all the same.", nudge: i }; h.events.push(e); return { ...n, applied: true, eventId: e.id }; });
    h.events.sort((a, b) => a.year - b.year); return h; }; }
})(window);
