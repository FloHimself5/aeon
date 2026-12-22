// Tiny stand-in for js/realm.js and js/minds.js, only to test the balance harness itself. Its numbers mean NOTHING.
const A = globalThis.AEON;
exports.minds = function () {
  const plan = (j) => (v) => ({ orders: [{ do: "jobs", jobs: j }].concat(v.options.found.length ? [{ do: "found", cell: v.options.found[0] }] : [], v.offers.map((o) => ({ do: "answer", offer: o.id, accept: true }))), reasons: [] });
  const J = (farm, craft, army, mind, faith) => ({ farm, craft, army, mind, faith });
  const war = (v) => { const o = plan(J(4, 1, 5, 0, 0))(v), t = v.options.targets[0]; if (t && v.neighbours.every((n) => n.war == null)) o.orders.push({ do: "war", to: t.civ, city: t.city, stance: "siege" }); return o; };
  A.Minds = { decide: (v, t, r) => (t.warlike > 0.7 ? war(v) : plan(J(5, 2, 2, 1, 0))(v)), answer: () => ({ accept: true, reason: "stub" }), regent: (v) => plan(J(6, 1, 2, 1, 0))(v),
    styles: { farmer: plan(J(8, 1, 1, 0, 0)), trader: plan(J(5, 5, 0, 0, 0)), conqueror: war, scholar: plan(J(5, 0, 1, 4, 0)), zealot: plan(J(5, 0, 1, 0, 4)), passive: () => ({ orders: [] }) } };
};
exports.stories = function () { // one kind of scene, three rhythms
  const every = { Chronicler: 3, Trickster: 1, Mourner: 5 };
  A.Stories = { start: (o) => ({ teller: o.teller || "Chronicler", n: 0 }), cast: () => [], step: (t, v) => ({ tale: t, effects: [], scenes: v.turn % every[t.teller] ? [] : [{ id: "s" + v.turn, thread: "mine", title: "The mine", text: "", cast: [], weight: 2, choices: [{ id: "a", text: "Dig", hint: "" }, { id: "b", text: "Close it", hint: "", cost: { gold: 2 } }] }] }),
    choose: (t, s, c) => ({ tale: t, text: "", effects: [{ kind: "gold", amount: c === "a" ? 3 : -2, because: "the mine" }] }) };
};
exports.realm = function () {
  const R = (A.Realm = {});
  R.sites = () => Array.from({ length: 10 }, (_, i) => ({ cell: i * 100, title: "S" + i, food: 0.5, water: 0.5, safety: 0.5, trade: 0.5 }));
  R.canFound = () => ({ ok: true });
  R.create = function (world, seed, setup, log) {
    const C = [0, 1, 2, 3].map((id) => ({ id, name: "N" + id, people: 1000, grain: 500, gold: 10, tech: 0, jobs: { farm: 5, craft: 2, army: 1, mind: 1, faith: 1 }, cities: [{ id, cell: id * 10 }], laws: [], traits: { warlike: A.rng(seed + id)() } }));
    const wars = [], done = []; let sub = [], open = [], tale = A.Stories.start({ seed, setup, teller: setup.teller });
    const H = { civs: C, wars, events: [], discoveries: [], cities: [], civStats: (i) => ({ pop: C[i].people, cells: C[i].cities.length * 9, cities: C[i].cities.length, tech: C[i].tech }) };
    const r = { now: 0, turn: 0, player: 0, over: null, history: H, why: () => [], save: () => JSON.parse(JSON.stringify({ v: 1, seed, setup, log: done })) };
    r.view = (i) => { const c = C[i], at = wars.find((w) => w.end == null && (w.a === i || w.b === i)), foes = r.turn < 3 ? [] : C.filter((d) => d !== c && d.people > 0);
      return Object.assign(JSON.parse(JSON.stringify(c)), { civ: i, year: r.now, turn: r.turn, temper: "warlike", need: c.people, harvest: c.people * 0.2 * c.jobs.farm, income: c.jobs.craft, unrest: 10, unity: 0.5, learning: 0, army: (c.people * c.jobs.army) / 40, heirs: [], offers: [], building: [], resources: [], recent: [],
        neighbours: foes.map((d) => ({ civ: d.id, name: d.name, trust: 50, fear: 20, people: d.people, army: d.people / 20, sure: 1, border: true, war: at && (at.a === d.id || at.b === d.id) ? at.id : null, warSince: null, wars: [], policy: "neutral", theirPolicy: "neutral", treaties: [], kin: false, grievances: [], kindness: [] })),
        options: { found: c.people > 1500 * c.cities.length ? [r.turn * 7 + i] : [], targets: foes.map((d) => ({ civ: d.id, city: d.cities[0].id, odds: "even", supply: "fair" })), build: ["walls"], laws: ["levy"], cost: { walls: 5 } } }); };
    r.submit = (o) => { sub = o; return o.map((x) => ({ order: x, ok: true })); };
    r.advance = () => {
      done.push({ turn: r.turn, orders: sub });
      for (const q of open) { const o = sub.find((x) => x.do === "choose" && x.scene === q.id); for (const e of A.Stories.choose(tale, q.id, o ? o.choice : "a").effects) C[r.player].gold += e.amount; }
      const all = C.map((c, i) => (c.people <= 0 ? [] : i === r.player ? sub : A.Minds.decide(r.view(i), c.traits, A.rng(seed + i + ":" + r.turn)).orders));
      all.forEach((os, i) => os.forEach((o) => { const c = C[i]; if (o.do === "jobs") c.jobs = o.jobs; if (o.do === "found") c.cities.push({ id: 100 + r.turn * 4 + i, cell: o.cell }); if (o.do === "law") c.laws.push(o.law); if (o.do === "war") wars.push({ id: wars.length, a: i, b: o.to, start: r.now, end: null, winner: null, battles: [] }); }));
      C.forEach((c, i) => { if (c.people <= 0) return; c.people = Math.round(c.people * (1 + 0.02 * (c.jobs.farm - 3) + A.rng(seed + "g" + i + r.turn).range(-0.05, 0.05))); c.gold += c.jobs.craft; c.tech += c.jobs.mind * 0.05; });
      wars.forEach((w) => { if (w.end != null) return; w.end = r.now + 30; const a = C[w.a], b = C[w.b]; w.winner = a.people * a.jobs.army > b.people * b.jobs.army ? w.a : w.b; const l = C[w.winner === w.a ? w.b : w.a]; l.people = l.people < 700 ? 0 : Math.round(l.people * 0.8); });
      r.now += 30; r.turn++; sub = []; if (C[r.player].people <= 0) r.over = { kind: "gone", title: "Gone", text: "stub" };
      open = A.Stories.step(tale, r.view(r.player)).scenes;
      return { from: r.now - 30, to: r.now, events: [], news: [], changes: [], scenes: open, won: [], lost: [], over: r.over };
    };
    r.fork = () => { const s = r.save(), f = R.create(world, seed, setup, s.log); f.player = r.player; return f; };
    for (const l of log || []) { r.submit(l.orders); r.advance(); }
    return r;
  };
  R.load = (w, s) => R.create(w, s.seed, s.setup, s.log);
};
