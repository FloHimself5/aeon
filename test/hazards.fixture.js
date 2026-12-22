// A small stand-in for Realm: nations with a simple economy on the real planet, who apply the effects of js/hazards.js.
require("../js/common.js"); require("../js/world.js"); require("../js/culture.js"); require("../js/hazards.js");
const A = globalThis.AEON, Hz = A.Hazards, cl = (v, a, b) => Math.max(a, Math.min(b, v)), worlds = {};
const LAWS = ["open gates", "closed gates", "land reform", "old privileges", "levy", "free guilds", "temple tithe", "schools for all"], B = ["walls", "granary", "harbour", "temple", "school", "market", "wonder"], RES = ["copper", "iron", "coal", "stone", "timber", "salt"];
const world = (s) => worlds[s] || (worlds[s] = A.World.create(s));
function make(seed, o = {}) {
  const w = world(o.world || "hazard" + (A.hash(seed) % 4)), r = A.rng(seed + ":fixture"), P = w.pos, dot = (a, b) => P[3 * a] * P[3 * b] + P[3 * a + 1] * P[3 * b + 1] + P[3 * a + 2] * P[3 * b + 2];
  const good = [...Array(w.n).keys()].filter((i) => w.elev[i] > 0.01 && w.fertility[i] > 0.25), civs = [], cities = [], N = o.nations || 9, per = o.per || 1, lang = A.Culture.createLanguage(seed);
  for (let c = 0; c < N; c++) {
    const home = r.pick(good); civs.push({ civ: c, name: lang.peopleName("p" + c), people: 0, grain: 0, need: 1, gold: 60, army: 100, jobs: { farm: 5, craft: 2, army: 1, mind: 1, faith: 1 }, laws: [], atWar: false, unrest: 10, style: o.style || r.pick(["careless", "careful", "mixed", "mixed", "mixed"]) });
    const near = good.filter((i) => dot(i, home) > 0.93).sort((a, b) => dot(b, home) - dot(a, home));
    for (let k = 0; k < per; k++) add(c, k ? near[Math.min(near.length - 1, r.int(3, Math.max(4, near.length - 1)))] : home);
  }
  function add(c, cell) { const id = cities.length, s = Hz.site(w, cell); cities.push({ id, civ: c, name: lang.placeName("c" + id), pop: 800, room: 1500, site: Object.assign({}, s, o.site), buildings: [], routes: [], besieged: null, uses: s.woods > 0.4 && r() < 0.6 ? ["timber"] : s.slope > 0.35 && r() < 0.7 ? [r.pick(RES)] : [], waste: 0 }); if (o.city) Object.assign(cities[id], JSON.parse(JSON.stringify(o.city))); }
  function routes() { for (const c of cities) c.routes = cities.filter((x) => x !== c).map((x) => [dot(x.site.cell, c.site.cell), x.id]).filter((x) => x[0] > 0.85).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 3).map((x) => x[1]); }
  for (const c of civs) { c.people = cities.filter((x) => x.civ === c.civ).reduce((s, x) => s + x.pop, 0); c.need = c.people; c.grain = c.people * 0.5; } routes();
  const S = { seed, w, civs, cities, turn: 0, tick: 0, peril: Hz.start({ seed }), all: [], links: [], signs: [], effects: [], marks: [], opts: o, lost: 0, born: 0, pushes: r };
  S.land = () => ({ year: S.tick * 10, turn: S.turn, climate: { wet: Math.sin(S.turn / 9 + 1) * 0.6, warm: Math.sin(S.turn / 23) * 0.7 }, civs, cities: cities.filter((c) => c.pop > 0) });
  S.decide = () => { if (o.frozen) return; for (const c of civs) {
    const own = cities.filter((x) => x.civ === c.civ && x.pop > 0); if (!own.length) continue;
    const st = c.style, hungry = c.grain < c.need * 0.5; c.atWar = r() < (c.atWar ? 0.7 : 0.08);
    if (st === "careful") { c.jobs = { farm: hungry ? 6 : 5, craft: hungry ? 2 : 3, army: 1, mind: 1, faith: 0 }; if (c.grain > c.need * 0.9) c.grain *= 0.85; }
    else if (st === "careless") c.jobs = { farm: 7, craft: 0, army: 2, mind: 0, faith: 1 };
    else if (r() < 0.35) { const f = hungry ? 7 : r.int(3, 6), k = r.int(0, 3), m = r.int(0, 2), i = Math.min(r.int(0, 3), 10 - f - Math.min(k, 10 - f)), a = Math.max(0, Math.min(m, 10 - f - k - i)); c.jobs = { farm: f, craft: Math.min(k, 10 - f), army: a, mind: i, faith: Math.max(0, 10 - f - k - i - a) }; }
    if (r() < 0.12) c.laws = [r.pick(LAWS), r.pick(LAWS)].filter((x, i, l) => l.indexOf(x) === i); if (st === "careful" && S.peril.nodes.some((n) => n.turn === S.turn - 1 && n.civ === c.civ && n.about === "plague" && n.kind === "sign")) c.laws = ["closed gates"];
    if (r() < 0.3) { const x = r.pick(own), b = r.pick(st === "careful" ? ["school", "granary", "walls", "temple", "market", "harbour"] : B); if (!x.buildings.includes(b) && (b !== "harbour" || x.site.coast)) x.buildings.push(b); }
    for (const x of own) x.besieged = c.atWar && r() < 0.12 ? (c.civ + 1) % N : null;
    if (!o.fixed && own.length < 9 && r() < 0.14) { const near = good.filter((i) => dot(i, own[0].site.cell) > 0.9 && cities.every((y) => dot(y.site.cell, i) < 0.9992)); if (near.length) { add(c.civ, r.pick(near)); routes(); } }
  } };
  S.step = () => { const t0 = process.hrtime.bigint(), l = S.land(), res = Hz.step(S.peril, l, A.rng(seed + ":tick" + S.tick)); S.ms = Number(process.hrtime.bigint() - t0) / 1e6; S.peril = res.peril; S.tick++; for (const k of ["effects", "links", "signs", "marks"]) S[k].push(...res[k]); S.all.push(...res.happenings);
    for (const e of res.effects) { const c = civs[e.civ], x = e.target != null && cities[e.target]; if (e.kind === "cityPop") { x.pop = Math.max(0, x.pop + e.amount); S.lost -= e.amount; } else if (["grain", "gold", "army", "unrest"].includes(e.kind)) c[e.kind] = Math.max(0, c[e.kind] + e.amount); else if (e.kind === "building") x.buildings = x.buildings.filter((b) => b !== e.what); }
    return res; };
  S.next = () => { S.decide(); const out = []; for (let i = 0; i < 3; i++) out.push(S.step()); S.turn++;
    if (!o.frozen) for (const c of civs) { const own = cities.filter((x) => x.civ === c.civ), p = own.reduce((s, x) => s + x.pop, 0); c.people = p; c.need = p; c.grain = cl(c.grain + p * (0.205 * c.jobs.farm - 1), 0, p * 2); if (c.grain <= 0) for (const x of own) x.pop = Math.floor(x.pop * 0.94);
      else for (const x of own) x.pop = Math.floor(x.pop * (1 + 0.13 * cl(1.25 - x.pop / x.room, -0.3, 1))); for (const x of own) x.room = Math.min(20000, x.room * (1 + 0.022 * c.jobs.craft)); c.gold += c.jobs.craft * 14; c.unrest = Math.max(0, c.unrest - 4); c.people = own.reduce((s, x) => s + x.pop, 0); }
    return out; };
  return S;
}
module.exports = { A, Hz, make, world, LAWS, B };
