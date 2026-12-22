require("../js/envoy.js"); const assert = require("assert"), E = AEON.Envoy;
const V = { civ: 0, name: "Mili", year: 300, gold: 50, grain: 40, jobs: { farm: 5, craft: 2, army: 2, mind: 1, faith: 0 }, heirs: [{ id: "h1" }], cities: [{ id: 3, name: "Ve Lev" }], offers: [{ id: 9 }],
  neighbours: [{ civ: 1, name: "Kove", trust: 20, war: null, grievances: [{ text: "You burned the mill.", year: 200, weight: 2 }] }, { civ: 2, name: "Lusi", trust: 80, war: 7 }], options: { found: [500], targets: [{ civ: 1, city: 4 }] } };
(async () => {
  const T = { "more farmers": "jobs", "build walls in ve lev": "build", "trade with the Kove": "offer", "attack the kove": "war", "make peace with the Lusi": "stance", "send spies to the Kove": "scheme", "settle somewhere new": "found", "accept": "answer", "free guilds": "law", "a gift for the Lusi": "gift", "marriage with the Kove": "offer" };
  for (const t in T) { const r = await E.order(t, V); assert.equal(r.orders[0] && r.orders[0].do, T[t], t); if (T[t] === "jobs") assert.equal(Object.values(r.orders[0].jobs).reduce((a, b) => a + b), 10); }
  assert.equal((await E.order("purple", V)).orders.length, 0);
  const bad = [{ do: "war", to: 99, stance: "raid" }, { do: "found", cell: 1 }, { do: "gift", to: 1, gold: 1e9 }, { do: "offer", to: 1, give: [{ kind: "city", city: 4 }], want: [{ kind: "city", city: 4 }] }, { do: "jobs", jobs: { farm: 100, army: 100 } }, { do: "constructor" }, null];
  const c = E.clean(bad, V); assert.deepEqual(c.map((o) => o.do), ["gift", "offer", "jobs"]); assert.equal(c[0].gold, 50); assert.equal(c[1].give.length, 0); assert.equal(c[2].jobs.farm, 5);
  for (let i = 0; i < 500; i++) { const j = E.evenJobs({ farm: Math.random(), craft: Math.random(), army: Math.random(), mind: Math.random() }); assert.equal(Object.values(j).reduce((a, b) => a + b), 10); }
  const back = { civ: 1, name: "Kove", neighbours: [{ civ: 0, trust: 20, grievances: [{ text: "They burned the mill." }] }] }, realm = { player: 0, view: (i) => (i === 0 ? V : back) };
  const s = await E.talk({ realm, civ: 1, text: "Hello", talk: [] }); assert(s.mood === "cold" && s.text.includes("mill") && !/undefined/.test(s.text));
  globalThis.claude = { use: async () => ({ json: async (p) => (assert(!p.includes("portrait")), p.startsWith("You play") ? { text: "Hm.", mood: "odd", offer: { give: [{ kind: "gold", amount: 5 }], want: [{ kind: "city", city: 3 }] } } : { orders: [{ do: "policy", to: 1, stance: "friendly" }], reply: "Done." }) }) };
  assert.equal((await E.order("be nice", V)).source, "claude"); const q = await E.talk({ realm, civ: 1, text: "Hi" }); assert.equal(q.mood, "polite"); assert.equal(q.offer.give[0].amount, 5); assert.equal(q.offer.want.length, 0);
  globalThis.claude.use = async () => { throw new Error("must not be asked again"); };
  const fresh = () => { delete require.cache[require.resolve("../js/envoy.js")]; require("../js/envoy.js"); return AEON.Envoy; };
  let F = fresh(), n = 0; globalThis.claude = { use: async () => { n++; return null; } }; await F.order("more farmers", V); await F.order("more farmers", V); assert.equal(n, 1);
  F = fresh(); globalThis.claude = { use: async () => ({ json: () => new Promise(() => {}) }) }; assert.equal((await F.order("more farmers", V, null, { ms: 50 })).source, "words");
  F = fresh(); n = 0; globalThis.claude = { use: async () => ({ json: async () => { n++; throw { code: "not_granted" }; } }) }; await F.order("more farmers", V); await F.order("more farmers", V); assert.equal(n, 1);
  F = fresh(); const ac = new AbortController(); globalThis.claude = { use: async () => ({ json: (p, o) => new Promise((_, r) => o.signal.addEventListener("abort", () => r(Object.assign(new Error("x"), { name: "AbortError" })))) }) };
  setTimeout(() => ac.abort(), 20); await assert.rejects(F.order("more farmers", V, null, { signal: ac.signal }));
  console.log("ok envoy tests"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
