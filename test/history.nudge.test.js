// node test/history.nudge.test.js [seeds]  Every nudge type at several years: the past stays as it was, the effect shows, reasons are plain.
const { A } = require("./history.load.js");
const TYPES = "war peace alliance unite schism revolt golden decline plague famine bounty disaster climate discovery prophet trait grow raze wonder found voyage birth".split(" ");
const KEYS = A.History.KEYS, pick = (r, l) => l[r.int(0, l.length - 1)];
// A nudge such as js/nudge.js would send: living peoples, standing cities, land cells.
function make(w, h, r, type, year) {
  const own = h.ownerAt(year), civs = h.civs.filter((c) => c.born <= year && (c.died === null || c.died > year) && h.civStats(c.id, year).cells > 0), cities = h.cities.filter((c) => c.founded <= year && (c.died === null || c.died > year) && own[c.cell] >= 0);
  const q = { year: Math.floor(year) + 1, type, strength: r.int(1, 3), text: "test " + type }; if (civs.length) q.civ = pick(r, civs).id; const others = civs.filter((c) => c.id !== q.civ);
  const touch = others.filter((c) => { for (let i = 0; i < w.n; i++) if (own[i] === q.civ) for (let k = 0; k < 6; k++) { const j = w.nbr[6 * i + k]; if (j >= 0 && own[j] === c.id) return true; } return false; }); if (others.length) q.other = pick(r, touch.length ? touch : others).id;
  const at = h.warsAt(year); if (type === "peace" && at.length) { const x = pick(r, at); q.civ = x.a; q.other = x.b; }
  if (/plague|revolt|grow|raze|wonder/.test(type) && cities.length) { const c = pick(r, cities); q.city = c.id; q.cell = c.cell; } if (type === "plague" && r.chance(0.5)) delete q.city;
  if (/disaster|found|voyage|birth/.test(type)) { do q.cell = r.int(0, w.n - 1); while (w.elev[q.cell] < 0 || (type !== "disaster" && own[q.cell] >= 0)); }
  if (type === "disaster") q.kind = pick(r, ["eruption", "quake", "flood", "comet"]); if (type === "climate") q.kind = pick(r, ["warmer", "colder", "wetter", "drier"]); if (type === "discovery") q.key = KEYS[Math.min(11, Math.floor(q.civ === undefined ? 1 : h.civStats(q.civ, year).tech) + r.int(1, 3))];
  if (type === "trait") { q.trait = pick(r, ["warlike", "seafaring", "devout", "inventive", "mercantile"]); q.delta = pick(r, [-0.6, 0.6]); } return q;
}
function samePast(w, a, b, Y) { // everything before the year Y
  const bad = [], eq = (x, y, m) => { if (JSON.stringify(x) !== JSON.stringify(y)) bad.push(m); };
  const E = (h) => h.events.filter((e) => e.year < Y); eq(E(a), E(b), "events"); eq(...[a, b].map((h) => h.discoveries.filter((d) => d.year < Y)), "discoveries");
  eq(...[a, b].map((h) => h.civs.filter((c) => c.born < Y).map((c) => [c.id, c.name, c.color, c.parent, c.born, c.capital, c.myth, c.died < Y ? c.died : null])), "peoples"); eq(...[a, b].map((h) => h.cities.filter((c) => c.founded < Y).map((c) => [c.id, c.civ, c.name, c.cell, c.founded, c.died !== null && c.died < Y ? [c.died, c.peak] : 0])), "cities");
  eq(...[a, b].map((h) => h.wars.filter((x) => x.start < Y).map((x) => [x.id, x.a, x.b, x.start, x.name, x.style, x.eventId, x.end < Y ? [x.end, x.winner] : 0, x.battles.filter((z) => z.year < Y)])), "wars"); eq(...[a, b].map((h) => h.darkAges.filter((d) => d.start < Y).map((d) => [d.start, d.kind, d.event])), "dark ages");
  for (const y of [Y - 0.01, Y - 1, Y - 3.5, Y - 9, Y - 24, Y * 0.8, Y * 0.5, Y * 0.2]) {
    if (y < 0) continue; if (Buffer.compare(Buffer.from(a.ownerAt(y).buffer), Buffer.from(b.ownerAt(y).buffer))) bad.push("owners at " + y); eq(a.worldPop(y), b.worldPop(y), "world population at " + y); eq(a.era(y), b.era(y), "era at " + y); eq(a.routes(y), b.routes(y), "routes at " + y);
    eq(...[a, b].map((h) => h.cities.filter((c) => c.founded <= y).map((c) => h.cityState(c.id, y))), "city states at " + y); eq(...[a, b].map((h) => h.civs.filter((c) => c.born <= y).map((c) => h.civStats(c.id, y))), "statistics at " + y); eq(...[a, b].map((h) => h.warsAt(y).map((x) => [x.id, Array.from(h.front(x.id, y))])), "fronts at " + y);
    if (y < Y - 23) eq(...[a, b].map((h) => h.armies(y).map((m) => [m.war, m.civ, m.from, m.to, m.t, m.size])), "armies at " + y);
  } return [...new Set(bad)];
}
module.exports = { make, samePast, TYPES };
// A handful of random nudges for one world, for the general test (NUDGED=1 node test/history.test.js).
module.exports.some = (w, seed) => { const r = A.rng(seed + ":some"), list = []; let y = r.int(300, 2500); while (y < 9900 && list.length < 7) { const h = A.History.create(w, seed, list); list.push(make(w, h, r, pick(r, TYPES), y)); y += r.int(1, 2600); } return list; };
if (require.main === module) {
  const count = +process.argv[2] || 3, YEARS = [350, 1503, 2999, 4004, 5550, 6417, 8000, 9241, 9700], seeds = "ember marble willow quartz tide lantern saffron umber".split(" ").slice(0, count); let runs = 0, fails = 0, slow = 0, sum = 0; const T = {}, why = {};
  const fail = (m) => { fails++; if (fails < 40) console.log("  - " + m); };
  for (const seed of seeds) {
    const w = A.World.create(seed), h = A.History.create(w, seed), r = A.rng(seed + ":test");
    for (const type of TYPES) for (const y of YEARS) {
      const q = make(w, h, r, type, y), was = JSON.stringify(q); let g; const t0 = performance.now(); try { g = A.History.create(w, seed, [q]); } catch (e) { fail(`${seed} ${JSON.stringify(q)} threw ${e.stack.split("\n").slice(0, 3).join(" ")}`); continue; } const ms = performance.now() - t0; slow = Math.max(slow, ms); sum += ms; runs++;
      const n = g.nudges[0], id = `${seed} ${type} ${y} s${q.strength}`, c = (T[type] = T[type] || { done: 0, not: 0 }); if (JSON.stringify(q) !== was) fail(id + " changed its input");
      for (const b of samePast(w, h, g, q.year)) fail(`${id}: the past changed: ${b}`);
      if (!n.applied) { c.not++; if (!n.reason || !/^[A-ZÀ-Þ].*\.$/.test(n.reason)) fail(`${id}: no plain reason (${n.reason})`); else why[type + ": " + n.reason.replace(/\b[A-ZÀ-Þ][\wÀ-ɏ’'-]*( [A-ZÀ-Þ][\wÀ-ɏ’'-]*)*/g, "N")] = 1; continue; }
      c.done++; const e = g.events[n.eventId]; if (!e || e.nudge !== 0 || e.year < q.year || e.year > q.year + 20) fail(`${id}: event ${e && e.year} for a nudge in ${q.year}`); if (e && !/^[^a-z].{20,}/.test(e.text)) fail(`${id}: text ${e.text}`);
      // Some wishes are fulfilled by the event alone: a treaty without a war (or with one that was ending anyway), a first contact, a change of temper.
      const quiet = type === "trait" || (e && e.kind === "contact") || (type === "peace" && !h.warsAt(y).some((x) => x.end > q.year + 20 && ((x.a === q.civ && x.b === q.other) || (x.b === q.civ && x.a === q.other))));
      const p = q.year + 20, S = (z) => [Array.from(z.ownerAt(p)).join(), z.worldPop(p), z.warsAt(p).length, z.cities.map((k) => z.cityState(k.id, p).pop + "" + z.cityState(k.id, p).wonder)]; if (JSON.stringify(S(h)) === JSON.stringify(S(g)) && !quiet) fail(`${id}: nothing to see after 20 years`);
    }
  }
  console.log(Object.keys(T).map((k) => `${k} ${T[k].done}/${T[k].done + T[k].not}`).join("  ")); if (process.env.V) console.log(Object.keys(why).sort().join("\n"));
  // several in a row, each made from the history the one before it left behind
  for (const seed of seeds) {
    const w = A.World.create(seed), r = A.rng(seed + ":chain"), list = []; let h = A.History.create(w, seed), y = r.int(300, 1500); const first = h;
    while (y < 9900) { list.push(make(w, h, r, pick(r, TYPES), y)); let g; try { g = A.History.create(w, seed, list); } catch (e) { fail(`${seed} chain ${JSON.stringify(list)} ${e.stack.split("\n").slice(0, 3)}`); break; } runs++; for (const b of samePast(w, h, g, list[list.length - 1].year)) fail(`${seed} chain of ${list.length}: the past changed: ${b}`); if (JSON.stringify(g.events) !== JSON.stringify(A.History.create(w, seed, list).events)) fail(seed + " chain is not deterministic"); h = g; y += r.int(1, 1200); }
    if (JSON.stringify(first.events) !== JSON.stringify(A.History.create(w, seed, []).events)) fail(seed + " does not come back after undo"); console.log(seed, "chain of", list.length, "applied", h.nudges.filter((n) => n.applied).length, h.ending.kind);
  }
  console.log(`${runs} runs, ${(sum / runs).toFixed(0)} ms on average, slowest ${slow.toFixed(0)} ms`); console.log(fails ? fails + " FAILED" : "ALL PASS"); process.exit(fails ? 1 : 0);
}
