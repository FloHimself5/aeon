// node test/hazards.test.js : checks for js/hazards.js against a small stand-in for Realm.
const assert = require("assert"), { A, Hz, make, world } = require("./hazards.fixture.js"), T = Hz.tables, J = JSON.stringify, ok = (s) => console.log("ok   " + s);
const BADTEXT = /undefined|NaN|null|[<>{}]|\[object|  /, clean = (s) => typeof s === "string" && s.length > 2 && !BADTEXT.test(s);

{ const rules = T.RULES.length, more = Hz.kinds.reduce((s, k) => s + T.H[k].pushl.filter((p) => p.why).length + T.H[k].byl.length, 0); assert(Hz.kinds.length >= 15 && rules >= 50); ok(Hz.kinds.length + " hazards, " + rules + " rules, " + more + " links into and out of hazards"); }

{ // determinism, replay from JSON, no change to the input
  const a = make("det"), b = make("det"); let ra, rb; for (let i = 0; i < 40; i++) { a.next(); b.next(); } assert.equal(J(a.peril), J(b.peril)); assert.equal(J(a.links), J(b.links));
  const back = JSON.parse(J(a.peril)), before = J(a.peril), land = a.land(), l0 = J(land); let p = a.peril, q = back; const w = JSON.parse(l0); w.cities.reverse(); w.civs.reverse();
  for (let i = 0; i < 12; i++) { ra = Hz.step(p, land, A.rng("r" + i)); rb = Hz.step(JSON.parse(J(q)), w, A.rng("r" + i)); assert.equal(J(ra), J(rb)); p = ra.peril; q = rb.peril; }
  assert.equal(J(a.peril), before); const fz = JSON.parse(before), deep = (o) => { if (o && typeof o === "object") { Object.values(o).forEach(deep); Object.freeze(o); } return o; }; deep(fz); assert.equal(J(Hz.step(fz, land, A.rng("r0"))), J(Hz.step(a.peril, land, A.rng("r0")))); assert.equal(J(fz), before); assert.equal(J(land), l0); ok("same input, same output; survives JSON; order of cities does not matter; input unchanged"); }

{ // structure over many worlds: signs, causes, bounds, limits, texts
  let harms = 0, signs = 0, hits = 0, eff = 0, maxPop = 0, texts = new Set();
  for (let s = 0; s < 12; s++) {
    const S = make("w" + s), seen = new Map(), sg = {}, ends = {}, ids = new Set([...Array(9).keys()]);
    for (let turn = 0; turn < 60; turn++) { S.decide(); const lost = {}, harm = {}, sgn = {}, pop0 = S.civs.map((c) => c.people);
      for (let k = 0; k < 3; k++) { const grain = S.civs.map((c) => c.grain), res = S.step();
        for (const h of res.happenings) { assert(!seen.has(h.id)); seen.set(h.id, h); assert(clean(h.title) && clean(h.text), h.text); texts.add(h.text); assert(ids.has(h.civ) && h.weight >= 1 && h.weight <= 5 && Number.isInteger(h.cell)); }
        for (const l of res.links) { assert(seen.has(l.from) && seen.has(l.to), "broken link"); assert(l.from !== l.to && clean(l.because)); assert(seen.get(l.from).year <= seen.get(l.to).year); }
        const linked = new Set(res.links.map((l) => l.to));
        for (const g of res.signs) { signs++; assert(clean(g.text) && g.help.length && g.help.every(clean) && T.H[g.about]); sg[g.city + g.about] = turn; sgn[g.civ] = (sgn[g.civ] || 0) + 1; }
        for (const h of res.happenings) if (T.H[h.kind] && !h.quiet) { assert(linked.has(h.id), h.kind + " came from nowhere"); if (h.good) continue; harms++; harm[h.civ] = (harm[h.civ] || 0) + 1; const wide = T.H[h.kind].wide, own = S.cities.filter((c) => wide && c.civ === h.civ), before = [h.city].concat(own.map((c) => c.id)).map((c) => sg[c + h.kind]).filter((x) => x != null); assert(before.some((x) => x < turn), h.kind + " without a sign"); }
        for (const e of res.effects) { eff++; assert(ids.has(e.civ) && Number.isFinite(e.amount) && e.amount !== 0 && clean(e.because) && seen.has(e.cause)); if (["mood", "herd", "forest", "soil", "disease", "learning", "faith", "unity"].includes(e.kind)) assert(Math.abs(e.amount) <= 0.6); else assert(Number.isInteger(e.amount) || e.kind === "unrest"); if (e.kind === "cityPop") { hits++; lost[e.civ] = (lost[e.civ] || 0) - e.amount; } if (e.kind === "grain" && e.amount < 0) assert(-e.amount <= grain[e.civ] * 0.4 + 1); }
        for (const id in res.peril.cities) for (const v of res.peril.cities[id].q) assert(v >= 0 && v <= 1);
        for (const id in res.peril.civs) assert(res.peril.civs[id].big.length <= 2);
        for (const m of res.marks) assert(Number.isInteger(m.cell) && m.kind && m.until > res.happenings[0].year); }
      for (const c in lost) { maxPop = Math.max(maxPop, lost[c] / pop0[c]); assert(lost[c] <= pop0[c] * 0.1 + 1); } for (const c in harm) assert(harm[c] <= 2); for (const c in sgn) assert(sgn[c] <= 2);
      S.turn++; for (const c of S.civs) { const own = S.cities.filter((x) => x.civ === c.civ); for (const x of own) x.pop = Math.floor(x.pop * 1.06) + 5; c.people = c.need = own.reduce((q, x) => q + x.pop, 0); c.grain = Math.min(c.need * 1.5, c.grain + c.need * (0.2 * c.jobs.farm - 1)); if (c.grain < 0) c.grain = 0; } } }
  ok(harms + " blows, each with a sign in an earlier turn and a named cause; " + signs + " signs; " + eff + " effects in bounds; worst turn cost " + (maxPop * 100).toFixed(1) + "% of a people"); }

{ // preparation helps: the same places and weather, other choices
  const SITE = { river: 0.7, coast: 1, slope: 0.4, woods: 0.7, grass: 0.6, wetland: 0.2 }, tot = {}, per = {};
  for (const [name, city, jobs, laws, store] of [["careless", { buildings: ["market"], uses: ["copper", "timber"], pop: 1500, room: 1400 }, { farm: 7, craft: 0, army: 2, mind: 0, faith: 1 }, ["old privileges"], 0.2], ["prepared", { buildings: ["school", "granary", "walls"], uses: ["copper"], pop: 1500, room: 2600 }, { farm: 5, craft: 3, army: 1, mind: 1, faith: 0 }, ["land reform"], 0.9]]) {
    tot[name] = 0; per[name] = {}; let g = 0, n = 0; for (let s = 0; s < 30; s++) { const S = make("prep" + s, { frozen: true, fixed: true, per: 2, site: SITE, city }); for (const c of S.civs) { c.jobs = jobs; c.laws = laws; } for (let i = 0; i < 40; i++) { for (const x of S.cities) x.pop = 1500; for (const c of S.civs) { c.people = c.need = 3000; c.grain = 3000 * store; c.gold = 100; } S.next(); } tot[name] += S.lost; for (const e of S.effects) if (e.kind === "grain" && e.amount < 0) g -= e.amount; for (const h of S.all) if (T.H[h.kind] && !h.good) { n++; per[name][h.kind] = (per[name][h.kind] || 0) + 1; } }
    console.log("     " + name + ": lost " + (tot[name] / (30 * 9 * 40 * 3000) * 100).toFixed(2) + "% of its people per turn, blows per nation and turn " + (n / 10800).toFixed(2) + " " + J(per[name])); }
  assert(tot.prepared < tot.careless * 0.5); ok("preparation saves " + Math.round(100 - (100 * tot.prepared) / tot.careless) + "% of the lives"); }

{ // same rules for everyone: renumbered nations meet the same number of blows on average; nothing asks who the player is
  const src = require("fs").readFileSync(__dirname + "/../js/hazards.js", "utf8"); assert(!/player/.test(src.replace(/\/\/.*/g, "").replace(/"[^"]*"/g, ""))); assert(!/Math\.random|Date\b/.test(src));
  const n = Array(9).fill(0); for (let s = 0; s < 40; s++) { const S = make("fair" + s, { style: "mixed" }); for (let i = 0; i < 30; i++) S.next(); for (const h of S.all) if (T.H[h.kind] && !h.good) n[h.civ]++; } const m = n.reduce((a, b) => a + b) / 9; assert(n.every((x) => Math.abs(x - m) < m * 0.3), J(n)); ok("same rules for all nations: " + J(n)); }

{ // chains end: take the causes and the weather away and it becomes quiet
  let late = 0, sum = 0, worst = 0; const rng = A.rng;
  for (let s = 0; s < 10; s++) {
    const S = make("end" + s); for (let i = 0; i < 30; i++) S.next(); let p = S.peril; const L = S.land(); L.climate = {};
    for (const c of L.civs) { c.jobs = { farm: 5, craft: 2, army: 1, mind: 1, faith: 1 }; c.laws = []; c.atWar = false; c.grain = c.need * 0.4; }
    for (const c of L.cities) { c.buildings = []; c.uses = []; c.besieged = null; c.room = c.pop * 3; c.site = { ...c.site, volcano: 0, fault: 0, moist: 0.5 }; }
    for (const k in p.regions) Object.assign(p.regions[k], { rain: 0, cold: 0, wind: 0 });
    A.rng = (x) => { if (!/:sky:/.test(x)) return rng(x); return () => 0.5; }; // still air
    for (let i = 0; i < 120; i++) { const r = Hz.step(p, { ...L, turn: 30 + Math.floor(i / 3), year: 900 + 10 * i }, rng("still" + i)); p = r.peril; const n = r.happenings.filter((h) => T.H[h.kind]).length; sum += n; if (n) worst = Math.max(worst, i); if (i >= 60) late += n; }
    A.rng = rng;
  }
  assert.equal(late, 0); ok("without new causes every chain ends: " + sum + " echoes in 10 worlds, the last after " + (worst / 3).toFixed(0) + " turns"); }

{ // why, now, brief, empty input, unknown fields
  const S = make("why"); for (let i = 0; i < 40; i++) S.next(); const last = S.peril.nodes.filter((n) => !n.quiet).slice(-1)[0], w = Hz.why(S.peril, last.id); assert(w.length && w.length <= 6 && w.every((x) => clean(x.text) && clean(x.because))); const b = Hz.brief(S.peril, 0); assert(b.chains.every((c) => c.civ === 0 && c.links.length && clean(c.text)) && b.signs.every((g) => clean(g.text))); Hz.now(S.peril, 0);
  const bare = Hz.step(Hz.start({ seed: 1 }), { civs: [{ civ: 3 }], cities: [{ id: 1, civ: 3, pop: 40, site: Hz.site(world("hazard0"), 100) }, { id: 2, civ: 9, pop: 4, site: {} }] }, A.rng("x")); assert(bare.peril.tick === 1 && Object.values(bare.peril.cities).every((c) => c.q.every(Number.isFinite))); Hz.step(Hz.start({}), { civs: [], cities: [] }, A.rng("x")); ok("why, now, brief; empty and half-filled land"); }

{ // cost: the machine may be busy, so the quietest of six batches counts
  const S = make("speed", { per: 22, fixed: true }); S.cities.length = 198; for (let i = 0; i < 20; i++) S.next(); const L = S.land(), med = []; let p = S.peril; for (let b = 0; b < 6; b++) { const ms = []; for (let i = 0; i < 150; i++) { const g = A.rng("s" + b + ":" + i), t = process.hrtime.bigint(), r = Hz.step(p, L, g); ms.push(Number(process.hrtime.bigint() - t) / 1e6); p = r.peril; } ms.sort((x, y) => x - y); med.push(ms[75]); }
  console.log("     " + L.cities.length + " cities: batch medians " + med.map((x) => x.toFixed(2)).join(", ") + " ms; peril " + Math.round(J(p).length / 1024) + " KB"); assert(Math.min(...med) < 3); ok("under 3 ms per tick"); }
