// Plays whole games and records what happened. Used by the workers of test/balance.js.
const fs = require("fs"), path = require("path"), JS = process.env.JSDIR || path.join(__dirname, "..", "js"), js = (f) => path.join(JS, f + ".js"); // JSDIR: test a changed copy of js/
for (const f of ["common", "world", "culture", "history"]) require(js(f));
const A = globalThis.AEON, stub = require("./balance.stub.js"), source = {};
for (const f of ["hazards", "ages"]) if (fs.existsSync(js(f)) && !process.env.STUBS) try { require(js(f)); source[f] = "real"; } catch (e) { source[f] = "broken: " + e.message; }
const noRealm = process.env.STUBS || !fs.existsSync(js("realm"));
for (const [f, k] of [["minds", "Minds"], ["stories", "Stories"], ["realm", "Realm"]]) {
  if (f === "stories" && !noRealm && !fs.existsSync(js(f))) { source[f] = "absent"; continue; } // the real realm runs without stories: do not feed it false ones
  let err = fs.existsSync(js(f)) ? null : "missing";
  if (!err && !process.env.STUBS) try { require(js(f)); if (!A[k]) err = "sets no AEON." + k; } catch (e) { err = String(e.message).split("\n")[0]; }
  if (process.env.STUBS) err = "STUBS=1";
  if (err) stub[f](); source[f] = err ? "STUB (" + err + ")" : "real";
}
const TEMPERS = ["warlike", "seafaring", "devout", "inventive", "mercantile"], JOBS = ["farm", "craft", "army", "mind", "faith"];
const worlds = new Map(); function world(seed) { if (!worlds.has(seed)) { if (worlds.size > 2) worlds.clear(); worlds.set(seed, A.World.create(seed)); } return worlds.get(seed); }
const RAW = { decide: A.Minds.decide, answer: A.Minds.answer };

// ---- bots: the styles of Minds, plus our own: careful, careless (random orders), silent (none), mirror (thinks like a rival) ----
const shift = (j, to, n) => { j = Object.assign({}, j); while (n-- > 0) { const from = JOBS.filter((k) => k !== to && j[k] > (k === "farm" ? 3 : 0)).sort((a, b) => j[b] - j[a])[0]; if (!from) break; j[from]--; j[to]++; } return j; };
function careful(v, rng) { // a sensible human: eat first, keep up with threats, settle, build, make friends, end bad wars
  const o = [], n = v.neighbours, need = v.need || 1, foe = Math.max(0, ...n.filter((x) => x.war != null || x.trust < 35).map((x) => x.army)), cost = v.options.cost || {};
  let j = v.jobs, gold = v.gold; if (v.harvest < need || v.grain < need * 0.3) j = shift(j, "farm", 1); else if (foe > v.army && j.army < 4) j = shift(j, "army", 1); else if (v.harvest > need * 1.2 && j.farm > 4) { j = Object.assign({}, j); j.farm--; j[j.mind < 2 ? "mind" : "craft"]++; }
  if (v.unrest > 45 && j.faith < 3) j = shift(j, "faith", 1);
  if (n.length && j.army < 1) { j = Object.assign({}, j); j.army = 1; j[JOBS.slice().sort((a, b) => j[b] - j[a])[0]]--; } // somebody must stand at the gate
  if (JOBS.some((k) => j[k] !== v.jobs[k])) o.push({ do: "jobs", jobs: j });
  if (v.options.found.length && v.unrest < 50 && v.people > 400) { o.push({ do: "found", cell: v.options.found[0] }); }
  const c = v.cities[0]; for (const w of ["granary", "walls", "market", "school", "temple"]) if (c && v.options.build.includes(w) && !(c.buildings || c.built || []).includes(w) && gold >= (cost[w] || 0)) { o.push({ do: "build", city: c.id, what: w }); break; }
  for (const x of v.offers) { const a = RAW.answer(v, x, v.temper, rng); o.push({ do: "answer", offer: x.id, accept: !!(a && a.accept) }); }
  for (const x of n) if (x.war != null && x.army > v.army * 0.8) o.push({ do: "stance", war: x.war, stance: "peace" });
  const f = n.find((x) => x.war == null && !x.treaties.includes("trade") && x.trust > 35); if (f) o.push({ do: "offer", to: f.civ, give: [{ kind: "treaty", treaty: "trade" }], want: [] });
  return { orders: o };
}
function candidates(v) { // one of every kind of order that is open now
  const o = [], c = v.cities[0], n = v.neighbours, calm = n.filter((x) => x.war == null), J = (k) => ({ do: "jobs", jobs: shift(v.jobs, k, 1) });
  for (const k of JOBS) o.push(["jobs:" + k, J(k)]); if (!c) return o;
  if (v.options.found.length) o.push(["found", { do: "found", cell: v.options.found[0] }]);
  for (const w of v.options.build) { const k = typeof w === "string" ? w : w.what; o.push(["build:" + k, { do: "build", city: (w && w.city) || c.id, what: k }]); }
  for (const l of v.options.laws) { const k = typeof l === "string" ? l : l.law, on = !v.laws.includes(k); o.push(["law:" + k + (on ? "" : " (repeal)"), { do: "law", law: k, on }]); }
  const t = v.options.targets.find((t) => calm.some((x) => x.civ === t.civ)); if (t) for (const s of ["raid", "siege", "hold"]) o.push(["war:" + s, { do: "war", to: t.civ, city: t.city, stance: s }]);
  if (calm[0]) { const to = calm[0].civ; for (const x of ["trade", "defence", "nonaggression"]) o.push(["offer:" + x, { do: "offer", to, give: [{ kind: "treaty", treaty: x }], want: [] }]); o.push(["offer:marriage", { do: "offer", to, give: [{ kind: "marriage" }], want: [] }]);
    o.push(["policy:friendly", { do: "policy", to, stance: "friendly" }], ["policy:rival", { do: "policy", to, stance: "rival" }]); if (v.gold >= 4) o.push(["gift", { do: "gift", to, gold: Math.floor(v.gold / 3) }]); for (const k of ["spy", "rumour", "back heir", "sabotage"]) o.push(["scheme:" + k, { do: "scheme", to, kind: k }]); }
  const w = n.find((x) => x.war != null); if (w) for (const s of ["raid", "siege", "hold", "peace"]) o.push(["stance:" + s, { do: "stance", war: w.war, stance: s }]);
  return o;
}
const OWN = { careful, careless: (v, r) => { const c = candidates(v), o = []; for (let i = 0; i < 2 && c.length; i++) o.push(r.pick(c)[1]); return { orders: o }; }, silent: () => ({ orders: [] }), mirror: (v, r) => RAW.decide(v, v.temper || "inventive", r) };
const styleNames = Object.keys(A.Minds.styles || {}).concat(Object.keys(OWN));
function steer(style, v, temper, rng) { // styles may be functions, {decide}, or tempers for Minds.decide
  const s = OWN[style] || A.Minds.styles[style]; let r;
  if (typeof s === "function") r = OWN[style] ? s(v, rng) : s.length >= 3 ? s(v, temper, rng) : s(v, rng); else if (s && typeof s.decide === "function") r = s.decide(v, temper, rng); else r = RAW.decide(v, s, rng);
  return Array.isArray(r) ? r : (r && r.orders) || [];
}
const alive = (R, c) => { const s = R.history.civStats(c.id, R.now); return s && s.pop > 0 ? s : null; };
const power = (s) => (s && s.pop ? Math.sqrt(s.pop) * (1 + (s.tech || 0) * 0.15) * (1 + Math.log2(1 + s.cities) * 0.2) : 0);
function ranks(R) { return R.history.civs.map((c) => { const s = alive(R, c); return s && { id: c.id, p: power(s), pop: s.pop, cities: s.cities, tech: s.tech || 0 }; }).filter(Boolean).sort((a, b) => b.p - a.p); }
const TELLERS = ["Chronicler", "Trickster", "Mourner"], PICKS = ["random", "greedy", "character"];
// How a bot answers scenes. greedy: always the cheapest choice; character: no answer, the ruler's own nature decides.
function answers(scenes, pick, rng) {
  if (pick === "character") return []; const cost = (c) => ((c.cost && c.cost.gold) || 0) + ((c.cost && c.cost.grain) || 0);
  return scenes.filter((s) => s.choices && s.choices.length).map((s) => ({ do: "choose", scene: s.id, choice: (pick === "greedy" ? s.choices.slice().sort((a, b) => cost(a) - cost(b))[0] : rng.pick(s.choices)).id }));
}
// Listen in on every effect that a story asks for, with the stocks it met.
let ear = null; if (A.Stories) { const S = A.Stories, step = S.step, choose = S.choose, hear = (from, es, v) => { if (ear && es) for (const e of es) ear.push({ from, kind: e.kind, amount: e.amount, target: e.target, because: e.because, stock: v && (e.kind === "army" ? v.army : e.kind === "gold" ? v.gold : e.kind === "grain" ? v.grain : null), turn: v && v.turn }); };
  S.step = function (t, v) { const r = step.apply(S, arguments); hear("step", r && r.effects, v); return r; }; S.choose = function (t, id, c, v) { const r = choose.apply(S, arguments); hear("choose", r && r.effects, v); return r; }; }
function setupOf(job) { const w = world(job.seed), S = A.Realm.sites(w, job.seed), s = S[job.site % S.length]; return [w, { cell: s.cell, name: "Tessari", temper: job.temper, teller: job.teller || "Chronicler" }, s]; }
const label = (o) => o.do + (o.what || o.law || o.kind || o.stance ? ":" + (o.what || o.law || o.kind || o.stance) : "");

function game(job, probe) {
  const [w, setup, site] = setupOf(job); let t0 = performance.now(); const R = A.Realm.create(w, job.seed, setup), out = Object.assign({}, job, { rows: [], orders: {}, refused: {}, createMs: performance.now() - t0, advMs: 0, scores: site, scenes: [], effects: [] });
  let contact = null, open = [];
  for (let i = 0; i < job.turns; i++) {
    const v = R.view(R.player), rng = A.rng(job.seed + ":bot:" + job.style + ":" + R.turn);
    if (contact === null && v.neighbours.length) contact = R.turn;
    if (probe && job.at && job.at.includes(R.turn)) probe(R, v);
    ear = out.effects; const mine = answers(open, job.pick || "random", A.rng(job.seed + ":pick:" + R.turn));
    for (const r of R.submit(steer(job.style, v, job.temper, rng).concat(mine)) || []) { const k = label(r.order || {}); out.orders[k] = (out.orders[k] || 0) + 1; if (!r.ok) { const q = k + " | " + r.reason; out.refused[q] = (out.refused[q] || 0) + 1; } }
    t0 = performance.now(); const rep = R.advance(); out.advMs = Math.max(out.advMs, performance.now() - t0); ear = null;
    open = rep.scenes || []; for (const s of open) out.scenes.push({ turn: R.turn, thread: s.thread, title: s.title, weight: s.weight, n: (s.choices || []).length, words: String(s.text || "").split(/\s+/).length });
    if (probe && job.kind === "scene" && open.length) probe(R, v, open);
    const L = ranks(R), me = L.findIndex((x) => x.id === R.player), m = L[me], x = R.view(R.player) || {};
    out.rows.push({ y: R.now, pop: m ? m.pop : 0, p: m ? m.p : 0, rank: me < 0 ? null : me + 1, n: L.length, lead: L[0] ? L[0].id : null, cities: m ? m.cities : 0, tech: m ? m.tech : 0, people: x.people, grain: x.grain, need: x.need, harvest: x.harvest, gold: x.gold, army: x.army, unrest: x.unrest, status: x.status || null, lost: (rep.lost || []).length, won: (rep.won || []).length, news: (rep.news || []).map((e) => e.title).slice(0, 6), all: L.map((q) => [q.id, Math.round(q.p), Math.round(q.pop)]) });
    if (R.over) { out.over = Object.assign({ year: R.now }, R.over); break; }
  }
  out.contact = contact; out.player = R.player; const H = R.history;
  out.wars = H.wars.filter((q) => q.end != null && q.end <= R.now).map((q) => ({ a: q.a, b: q.b, w: q.winner, y: [q.start, q.end], n: q.battles.length }));
  out.types = {}; for (const e of H.events) if (e.civ === R.player) out.types[e.type] = (out.types[e.type] || 0) + 1;
  out.saveKB = JSON.stringify(R.save()).length / 1024; return out;
}
const measure = (f) => { const x = f.view(f.player) || {}, s = f.history.civStats(f.player, f.now) || {}; return { people: x.people || 0, grain: x.grain || 0, gold: x.gold || 0, army: x.army || 0, learning: (x.tech || 0) + (x.learning || 0), unrest: x.unrest || 0, cities: (x.cities || []).length, trust: (x.neighbours || []).reduce((a, n) => a + n.trust, 0), p: power(s), over: !!f.over, them: Object.fromEntries(f.history.civs.map((c) => [c.id, f.view(c.id)]).filter((q) => q[1] && q[0] !== f.player).map(([i, q]) => { const l = q.neighbours.find((n) => n.civ === f.player); return [i, { trust: l ? l.trust : 0, unrest: q.unrest, unity: q.unity * 100, grain: q.grain, people: q.people }]; })) }; };
// Every choice of a scene, played out for a short and a long while in forks of the same world.
function scenes(job) {
  const out = [];
  game(job, (R, v, open) => {
    if (!open || out.length >= 8) return; const s = open[0];
    const r = { title: s.title, thread: s.thread, turn: R.turn, before: measure(R), list: [] };
    for (const c of s.choices) { const f = R.fork(), k = f.submit([{ do: "choose", scene: s.id, choice: c.id }]); if (k && k[0] && !k[0].ok) { r.list.push({ id: c.id, no: k[0].reason }); continue; } f.advance(); const near = measure(f); for (let i = 0; i < 4 && !f.over; i++) f.advance(); r.list.push({ id: c.id, text: c.text, near, far: measure(f) }); }
    out.push(r);
  });
  return { sceneForks: out };
}
// Fork a running game: one order each, then the same steady hand for h turns. "again" repeats the present jobs: the noise floor.
function choices(job) {
  const out = [], h = job.horizon || 6;
  game(Object.assign({}, job, { turns: Math.max(...job.at) + 1 }), (R, v) => {
    const run = (o) => { const f = R.fork(); const res = f.submit(o ? [o] : []); if (o && res && res[0] && !res[0].ok) return null; f.advance(); for (let i = 1; i < h && !f.over; i++) f.advance(); return measure(f); };
    const res = { turn: R.turn, base: run(null), again: run({ do: "jobs", jobs: v.jobs }), list: [] };
    for (const [k, o] of candidates(v)) res.list.push([k, run(o), o.to]);
    out.push(res);
  });
  return { choices: out };
}
// The same nation, the same bot, once in the player's seat and once as a rival (civ 1 then sits in the player's seat and is
// steered by its own mind). Realm fixes the player to nation 0, so a copy of its source with a movable seat is used here.
let Seat = null; function seatRealm() {
  if (Seat || source.realm !== "real") return Seat || A.Realm; const src = fs.readFileSync(js("realm"), "utf8"), was = "player = 0;"; if (src.split(was).length !== 2) return null;
  const real = A.Realm; new Function(src.replace(was, "player = setup.seat || 0;"))(); Seat = A.Realm; A.Realm = real; return Seat;
}
function swap(job) {
  const [w, setup] = setupOf(job), Rm = seatRealm(); if (!Rm) return { swap: { fail: "the player's seat was not found in realm.js" } };
  const trace = (seat) => {
    const R = Rm.create(w, job.seed, Object.assign({ seat }, setup)), T = []; if (Rm === A.Realm) R.player = seat;
    const mind = (v, temper) => { const rng = A.rng(job.seed + ":swap:" + v.civ + ":" + v.turn); return v.civ === 0 ? { orders: steer(job.style, v, job.temper, rng), reasons: [] } : RAW.decide(v, temper, rng); };
    A.Minds.decide = (v, temper) => mind(v, temper);
    try {
      for (let i = 0; i < job.turns && !R.over; i++) { const v = R.view(seat); R.submit(mind(v, seat ? v.temper : job.temper).orders); R.advance(); T.push(R.history.civs.map((c) => { const s = R.history.civStats(c.id, R.now); return s ? Math.round(s.pop) + "/" + s.cities + "/" + (s.tech || 0) : "-"; }).join(" ")); }
    } finally { A.Minds.decide = RAW.decide; } return T;
  };
  const a = trace(0), b = trace(1), len = Math.min(a.length, b.length); let i = 0; while (i < len && a[i] === b[i]) i++; const popAt = (t) => { const x = t[len - 1].split(" ")[0]; return x === "-" ? 0 : +x.split("/")[0]; };
  return { swap: { style: job.style, seed: job.seed, same: i === len, firstDiff: i, a: popAt(a), b: popAt(b), moved: true, at: [a[i], b[i]] } };
}
module.exports = { run: (job) => (job.kind === "scene" ? scenes(job) : job.kind === "choice" ? choices(job) : job.kind === "swap" ? swap(job) : game(job)), source, styleNames, TEMPERS, TELLERS, PICKS, candidates, steer, world, A };
