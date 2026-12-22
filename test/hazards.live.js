// node test/hazards.live.js [seed] : a reign in flowing time with one order after another; prints what the player would see. --test: checks. --stats [n]
const { Hz, A, world } = require("./hazards.fixture.js"), J = JSON.stringify, assert = require("assert"), T = Hz.tables;
const PLANS = { clear: [[1, "clear"]], fill: [[1, "fill"], [6, "fill"]], mine: [[1, "mine"]], mixed: [[1, "clear"], [4, "fill"], [12, "mine"], [20, "settle"], [26, "road"], [34, "canal"], [42, "camp"], [50, "burn"]], build: [[1, "build", 0, "granary"], [3, "build", 0, "market"], [5, "build", 0, "walls"]], none: [] };
function reign(seed, plan, years, o = {}) {
  const w = world(o.world || "hazard" + (A.hash(seed) % 4)), r = A.rng(seed + ":live"), good = [...Array(w.n).keys()].filter((i) => w.elev[i] > 0.01 && w.fertility[i] > 0.3 && w.river[i] > 0.05), home = r.pick(good), P = w.pos, dot = (a, b) => P[3 * a] * P[3 * b] + P[3 * a + 1] * P[3 * b + 1] + P[3 * a + 2] * P[3 * b + 2];
  const near = good.filter((i) => dot(i, home) > 0.9 && i !== home).sort((a, b) => dot(b, home) - dot(a, home)), lang = A.Culture.createLanguage(seed), cells = [home, near[3 % near.length], near[Math.floor(near.length / 2)], near[near.length - 1]];
  const cities = cells.map((c, i) => ({ id: i, civ: i < 2 ? 0 : i - 1, name: lang.placeName("t" + i), pop: 60, room: 130, site: { ...Hz.site(w, c), ...o.site }, buildings: [], routes: cells.map((_, k) => k).filter((k) => k !== i).slice(0, 2), besieged: null, uses: [] })), civs = [0, 1, 2].map((c) => ({ civ: c, name: "n" + c, people: 60, grain: 60, need: 60, gold: 20, army: 5, laws: [] }));
  let p = Hz.start({ seed, live: true }), y = 0; const all = [], links = [], signs = [], effects = [], marks = [], running = plan.map((q, i) => ({ at: q[0], kind: q[1], left: 1, order: "o" + i, city: q[2] || 0, what: q[3] })), dt = o.dt || 0.1; let max = 0;
  while (y < years - 1e-6) {
    const works = []; for (const q of running) if (y >= q.at && q.left > 0) { const a = Math.min(q.left, dt / 1.5); q.left -= a; if (q.left < 1e-9) q.left = 0; works.push({ kind: q.kind, city: q.city, amount: a, order: q.order, what: q.what, from: ["settle", "road", "camp", "march"].includes(q.kind) ? 2 : undefined }); if (q.kind === "build" && !q.left) cities[q.city].buildings.push(q.what); if (q.kind === "mine" && !q.left) cities[q.city].uses.push("copper"); if (q.kind === "fill") civs[0].grain = Math.min(civs[0].need * 2.2, civs[0].grain + civs[0].need * a); }
    const t0 = process.hrtime.bigint(), out = Hz.flow(p, { year: y, civs, cities: cities.filter((c) => c.pop > 0) }, dt, A.rng(seed + ":" + Math.round(y * 1000)), works); max = Math.max(max, Number(process.hrtime.bigint() - t0) / 1e6); p = out.peril; y += dt;
    all.push(...out.happenings); links.push(...out.links); signs.push(...out.signs); effects.push(...out.effects); marks.push(...out.marks); for (const e of out.effects) if (e.kind === "cityPop") cities[e.target].pop += e.amount; else if (e.kind === "grain") civs[e.civ].grain = Math.max(0, civs[e.civ].grain + e.amount);
    for (const c of civs) { const own = cities.filter((x) => x.civ === c.civ); for (const x of own) { x.pop = Math.min(4000, x.pop * (1 + 0.03 * dt * Math.max(0, 1.3 - x.pop / x.room))); x.room *= 1 + 0.025 * dt; } c.people = c.need = own.reduce((s, x) => s + x.pop, 0); c.grain += (c.need * 0.9 - c.grain) * (c.grain > c.need ? 0.02 : 0.15) * dt; }
    for (const c of civs) for (const x of cities) x.pop = Math.max(20, x.pop);
  }
  return { p, all, links, signs, effects, marks, cities, civs, max };
}
module.exports = { reign, PLANS };
if (require.main !== module) return;
const arg = process.argv.slice(2);
if (arg[0] === "--stats") {
  const n = +arg[1] || 40, med = (l) => (l.sort((a, b) => a - b), l.length ? l[l.length >> 1].toFixed(1) : "-");
  for (const k in PLANS) { const first = [], sign = [], blow = [], deep = [], kinds = {}; let blows = 0, mine = 0, quiet = 0, S = 0, kept = 0;
    for (let i = 0; i < n; i++) { const R = reign("L" + i, PLANS[k], 60), me = R.all.filter((h) => h.civ === 0), of = me.filter((h) => h.work && h.kind !== "work"), b = me.filter((h) => T.H[h.kind] && !h.quiet); const f = of.find((h) => h.kind !== "sign"); if (f) first.push(f.year); const s = R.signs.find((x) => x.civ === 0 && x.work); if (s) sign.push(R.all.find((h) => h.id === s.id).year); const g = b.find((h) => h.work); if (g) blow.push(g.year); blows += b.length; mine += b.filter((h) => h.work).length; quiet += me.filter((h) => h.quiet).length; S += R.signs.filter((x) => x.civ === 0).length; for (const h of b) kinds[h.kind] = (kinds[h.kind] || 0) + 1; }
    console.log(k.padEnd(6), "first link year", med(first), `(${first.length}/${n})`, "first sign", med(sign), `(${sign.length})`, "first disaster of one's own", med(blow), `(${blow.length})`, "| per 60 years: blows", (blows / n).toFixed(1), "own", (mine / n).toFixed(1), "signs", (S / n).toFixed(1), "quiet", (quiet / n).toFixed(1), J(kinds)); }
  process.exit(0);
}
if (arg[0] === "--test") {
  const a = reign("a", PLANS.mixed, 60), b = reign("a", PLANS.mixed, 60); assert.equal(J(a.p), J(b.p)); assert.equal(J(JSON.parse(J(a.p))), J(a.p)); console.log("ok   deterministic");
  let blows = 0, own = 0, max = 0; for (let i = 0; i < 40; i++) { const R = reign("t" + i, PLANS.mixed, 60), ids = new Map(R.all.map((h) => [h.id, h])), linked = new Set(R.links.map((l) => l.to)); max = Math.max(max, R.max);
    for (const l of R.links) assert(ids.get(l.from) && ids.get(l.to) && ids.get(l.from).year <= ids.get(l.to).year + 1e-9); for (const h of R.all) { assert(h.line && h.line.length < 170 && !/undefined|NaN|[<>{}]/.test(h.text + h.title + h.line + h.because)); if (h.work && h.kind !== "work") { own++; const y = Hz.why(R.p, h.id, 40); assert(!R.p.nodes.some((n) => n.id === h.work && R.p.nodes.some((m) => m.id === h.id)) || y.some((q) => q.id === h.work), "work not among the causes"); assert(ids.get(h.work).kind === "work" && h.order === ids.get(h.work).order); }
      if (T.H[h.kind] && !h.quiet && !h.good) { blows++; assert(linked.has(h.id)); const s = R.signs.map((q) => [q, ids.get(q.id)]).filter(([q, g]) => q.about === h.kind && q.civ === h.civ && g.year <= h.year - 1.9); assert(s.length, h.kind + " without a sign in time, world t" + i + " year " + h.year + " " + J(R.signs.filter((q) => q.about === h.kind).map((q) => [q.civ, q.city, ids.get(q.id).year])) + " city " + h.city); } }
    for (const e of R.effects) assert(Number.isFinite(e.amount) && e.amount && e.turns === undefined); for (const s of R.signs) assert(s.help.length && (!s.ask || s.ask.text)); }
  console.log("ok  ", blows, "blows, all with a sign at least 2 years (10 s) ahead and a cause;", own, "happenings traced to an order; slowest call", max.toFixed(2), "ms");
  const x = reign("dt", PLANS.mixed, 60, { dt: 0.05 }), y = reign("dt", PLANS.mixed, 60, { dt: 0.2 }); console.log("ok   steps of 0.05 / 0.2 years:", x.all.length, "/", y.all.length, "happenings"); process.exit(0);
}
const R = reign(arg[0] || "ember", PLANS[arg[1]] || PLANS.mixed, 60), ids = new Map(R.all.map((h) => [h.id, h]));
for (const h of R.all) if (h.civ === 0) { const m = Math.round(h.year * 5); console.log(`${String(Math.floor(m / 60))}:${String(m % 60).padStart(2, "0")} y${h.year.toFixed(1).padStart(5)} ${h.kind === "work" ? "ORDER " : h.kind === "sign" ? "  sign" : h.quiet ? "   .  " : h.good ? "  good" : "  BLOW"} ${h.quiet ? "" : h.title + ". "}${h.line}${h.because ? "  <- " + h.because : ""}${h.work && h.kind !== "work" ? "  [" + ids.get(h.work).title + "]" : ""}`); }
