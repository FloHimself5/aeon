// node test/history.story.js [seed] [minWeight] : prints one world's chronicle.
const { A, real } = require("./history.load.js"), seed = process.argv[2] || "marble", min = +process.argv[3] || 1;
const w = A.World.create(seed), h = A.History.create(w, seed); let era = "";
console.log(`${seed} ${w.archetype || ""} (real: ${real.join(", ") || "none"})  ${h.civs.length} peoples, ${h.cities.length} cities, ${h.events.length} events`);
for (const e of h.events) { const E = h.era(e.year); if (E.name !== era) { era = E.name; console.log(`\n== ${era} (${E.mood}, tech ${E.tech}, tension ${E.tension}, ${(h.worldPop(e.year) / 1e6).toFixed(2)}M people, ${h.civs.filter((c) => c.born <= e.year && (c.died === null || c.died > e.year)).length} peoples, ${h.routes(e.year).length} routes)`); }
  if (e.weight >= min) console.log(`${String(e.year).padStart(5)} ${"*".repeat(e.weight).padEnd(5)} [${e.type}] ${e.title} | ${e.text}${e.cause !== undefined ? "  <- " + h.events[e.cause].year + " " + h.events[e.cause].type : ""}`); }
console.log("\nENDING", h.ending);
