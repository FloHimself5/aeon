// node test/hazards.play.js [seed] [--all] : the chains of a 60-turn world as trees. node test/hazards.play.js --stats [n] : measures.
const { Hz, make } = require("./hazards.fixture.js"), arg = process.argv.slice(2), T = Hz.tables;
function run(seed, turns = 60) { const S = make(seed); for (let i = 0; i < turns; i++) S.next(); return S; }
function graph(S) {
  const by = new Map(S.all.map((n) => [n.id, { ...n, kids: [], par: [], d: 0, h: 0 }])); for (const l of S.links) { const a = by.get(l.from), b = by.get(l.to); if (a && b) { b.par.push([a, l.because]); a.kids.push(b); } }
  for (const n of by.values()) for (const [p] of n.par) { n.d = Math.max(n.d, p.d + 1); n.h = Math.max(n.h, p.h + (loud(p) ? 1 : 0)); } return by;
}
const rooted = (n) => n.kind === "choice" || n.par.some((p) => rooted(p[0]));
const loud = (n) => !n.quiet && n.kind !== "averted";
function path(n) { const L = []; let c = n, w = ""; for (;;) { L.unshift([c, w]); const p = c.par.slice().sort((a, b) => b[0].h - a[0].h || b[0].d - a[0].d)[0]; if (!p) break; L[0][1] = p[1]; c = p[0]; } return L; }
module.exports = { run, graph, path, loud };
if (require.main !== module) return;
if (arg[0] === "--stats") {
  const seen = {}, C = {}, n = +arg[1] || 20, len = {}, shapes = {}, kinds = {}; let H = 0, good = 0, av = 0, sg = 0, turns = 0, both = 0, foreign = 0, ms = 0, fz = 0, hitS = 0;
  Hz.watch = (k, id) => { (C[k] = C[k] || {})[id] = (C[k][id] || 0) + 1; };
  for (let i = 0; i < n; i++) { const S = run("s" + i), g = graph(S); for (const q of S.signs) { const y = S.all.find((h) => h.id === q.id).year; fz++; if (S.all.some((h) => h.kind === q.about && h.civ === q.civ && h.year > y && h.year <= y + 120)) hitS++; } turns += 60 * 9; sg += S.signs.length; for (const l of S.links) seen[l.because.replace(/ from .*/, "")] = 1;
    for (const x of g.values()) { if (x.kind === "averted") av++; if (!loud(x)) continue; H++; if (x.good) good++; kinds[x.kind] = (kinds[x.kind] || 0) + 1; len[x.h] = (len[x.h] || 0) + 1; const p = path(x), s = p.filter((y) => loud(y[0])).map((y) => y[0].kind).join(">"); if (x.h > 0) shapes[s] = (shapes[s] || 0) + 1; if (rooted(x)) both++; if (p.some((y) => y[0].civ !== x.civ)) foreign++; } }
  console.log(H, "hazards,", (H / turns).toFixed(2), "per nation and turn; good", good, "averted", av, "signs", sg, "followed within 4 turns", (hitS / fz).toFixed(2), "| rooted in a decision", (both / H).toFixed(2), "| from another nation", (foreign / H).toFixed(2));
  console.log("hazards before this one in its chain:", len); console.log("kinds", kinds); console.log("different chains", Object.keys(shapes).length, Object.entries(shapes).sort((a, b) => b[1] - a[1]).slice(0, 12).map((x) => x.join(" ")).join(" | "));
  const dead = []; for (const r of T.RULES) if (!seen[r.why.replace(/ from .*/, "")]) dead.push(r.id + ((C.rule || {})[r.id] ? (r.k < 0 ? " (relief)" : " (never the main cause)") : " (NEVER)"));
  for (const k in T.H) { for (const p of T.H[k].pushl) if (p.why && !seen[p.why]) dead.push(p.id + ((C.push || {})[p.id] ? (p.a < 0 ? " (relief)" : " (never the main cause)") : " (NEVER)")); for (const b of T.H[k].byl) if (!(C.by || {})[b.id]) dead.push(b.id + " (NEVER)"); }
  console.log("links never shown as a cause:", dead.length); console.log(dead.join("; ")); Hz.watch = null; process.exit(0);
}
const seed = arg.find((a) => a[0] !== "-") || "ember", S = run(seed), G = graph(S), used = new Set(), ends = [...G.values()].filter(loud).sort((a, b) => b.h - a.h || b.d - a.d);
let shown = 0; console.log("World", seed, "- hazards", ends.length, "signs", S.signs.length);
for (const e of ends) { if (shown >= (arg.includes("--all") ? 99 : 6) || e.h < 1) break; const p = path(e); if (p.filter((x) => used.has(x[0].id)).length > p.length / 2) continue; shown++; console.log("\n" + "=".repeat(70)); p.forEach(([n, w], i) => { used.add(n.id); if (w) console.log("  ".repeat(i) + "| " + w); console.log("  ".repeat(i) + (loud(n) ? "* " : "- ") + "[" + n.year + "] " + (loud(n) ? n.title + ". " : "") + n.text); }); }
