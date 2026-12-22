for (const f of ["common", "world", "culture", "history", "nudge"]) require("../js/" + f + ".js");
const assert = require("assert"), N = AEON.Nudge;
(async () => {
  const W = AEON.World.create("ember"), H = AEON.History.create(W, "ember"), y = 4500, S = N.snapshot(W, H, y);
  assert(S.civs.length > 1 && S.cities.length > 3); const [a, b] = S.civs, T = S.cities[0];
  const want = { "a plague hits the largest empire": "plague", "a volcano erupts": "disaster", "the smallest people attack the biggest": "war", "peace at last": "peace", "someone invents sailing ships": "discovery", "a new ice age": "climate", "a revolution": "revolt", "a golden age": "golden", "a new tribe appears": "birth", "a comet strikes": "disaster" };
  want[`${b.name} invade ${a.name}`] = "war"; want[`burn ${T.name}`] = "raze";
  for (const t in want) { const r = await N.ask(t, W, H, y); assert.equal(r.nudges[0] && r.nudges[0].type, want[t], t); assert.equal(r.source, "words"); }
  const w = (await N.ask(`${b.name} invade ${a.name}`, W, H, y)).nudges[0]; assert.deepEqual([w.civ, w.other], [b.id, a.id]);
  assert.equal((await N.ask("purple", W, H, y)).nudges.length, 0);
  assert.equal(N.clean([{ type: "war", civ: 9999, other: a.id }, { type: "constructor" }, null, { type: "disaster", cell: -4, kind: "x" }], S, W, y, "x").length, 1);
  globalThis.claude = { use: async () => ({ json: async (p) => { assert(p.includes("Wish")); return { nudges: [{ type: "golden", civ: a.id, strength: 9 }], reply: "Gold it is." }; } }) };
  const c = await N.ask("make them rich", W, H, y); assert.equal(c.source, "claude"); assert.equal(c.nudges[0].strength, 3);
  console.log("ok nudge tests; prompt", N.brief("x", S).length, "chars;", S.civs.length, "peoples alive"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
