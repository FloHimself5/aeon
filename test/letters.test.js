// node test/letters.test.js : determinism, clean text, word counts, repetition, hints and speed.
const { A, make, langs, NAMES } = require("./letters.fixtures.js"), L = A.Letters; let bad = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c && bad++ < 25) console.log("FAIL " + m); }, wc = (s) => s.trim().split(/\s+/).length;
const JUNK = /undefined|\bnull\b|NaN|\[object|[<>{}|]|\u2014|::|\s[,.;]|  |\bthe the\b|\ba [aeio][a-z]|^[a-z]|[^.]\.\.(?!\.)|\.”\.|[.!?] [a-z]|\$/i, LOWER = /^[a-z]|[.!?] [a-z]/;
const text = (s, at, lo, hi) => { ok(typeof s === "string" && s.length > 0, at + " no text"); if (typeof s !== "string") return; const m = JUNK.exec(s.replace(/\ba (one|useful|uni|eu)/gi, "")); ok(!m || (/^[.!?] [A-Z]$|^[A-Z]$/.test(m[0])), at + " junk [" + (m && m[0]) + "]: " + s); ok(!LOWER.test(s), at + " case: " + s); if (lo) ok(wc(s) >= lo && wc(s) <= hi, at + " words " + wc(s) + ": " + s); };
const topics = {}, lens = []; let nulls = 0, n = 0;
for (const sparse of [0, 0.1, 0.3, 0.6]) for (let g = 0; g < 12; g++) for (let t = 0; t < 60; t++) {
  const f = make(g, t, sparse), at = `${sparse}/${g}/${t}`, l = L.letter(f); n++;
  ok(JSON.stringify(l) === JSON.stringify(L.letter(f)), at + " letter not deterministic");
  if (!l) { nulls++; ok(sparse > 0, at + " null letter from full data"); } else { text(l.text, at + " letter " + l.topic, 40, 90); lens.push(wc(l.text)); topics[l.topic] = (topics[l.topic] || 0) + 1; for (const k of ["from", "role", "place"]) ok(typeof l[k] === "string" && l[k] && !/undefined|null|NaN|</.test(l[k]), at + " " + k + " " + l[k]); ok(Number.isInteger(l.year), at + " year " + l.year); if (!sparse) ok(l.year > f.report.from && l.year <= f.report.to, at + " year outside the turn"); if (l.spoken) ok(!/\b(write|wrote|ink|letter|paper|read)\b/i.test(l.text), at + " writes before writing: " + l.text); }
  const u = L.ruin({ seed: f.seed, realm: f.realm, city: sparse > 0.2 ? {} : f.cities[t % 12], finder: t % 5, year: 2000 }); for (const k of ["title", "found", "theory", "truth"]) text(u[k], at + " ruin " + k);
  const e = L.farewell({ seed: f.seed, ruler: f.view.ruler, realm: f.realm, report: f.report }); text(e, at + " farewell", 4, 50);
  text(L.returning({ seed: f.seed, reports: [f.report, make(g, t + 1, sparse).report].slice(0, 1 + (t % 2)), regent: t % 3 ? "Orsa" : undefined, realm: f.realm }), at + " returning", 25, 130);
  text(L.exile({ seed: f.seed, realm: f.realm, cause: ["conquest", "revolt", "vassal", "minority", "famine", null, { kind: "conquest", civ: 1 }][t % 7] }), at + " exile", 35, 110);
  const site = { cell: t, title: ["A river bend", "Bay", "Pass", "Oasis", "Island", "Old wood", "Fen", "Snow field", "Meadow", ""][t % 10], text: "", food: (t % 7) / 7, water: 0.5, safety: 0.6, trade: 0.9 };
  text(L.opening({ seed: g, setup: { cell: t, name: NAMES[g % 5], temper: ["warlike", "seafaring", "devout", "inventive", "mercantile", undefined][t % 6], house: t % 2 ? "Orrin" : "" }, site: sparse > 0.2 ? undefined : site, lang: sparse ? undefined : langs[g % 5] }), at + " opening", 60, 90);
}
for (const k of Object.keys(L)) if (k !== "_") for (const x of [undefined, null, {}, { seed: 1 }, { reports: null, ruler: null, realm: null }]) { try { L[k](x); checks++; } catch (e) { ok(false, k + " throws on " + JSON.stringify(x) + ": " + e.message); } }
// order of calls must not matter
{ const a = make(3, 7), first = JSON.stringify(L.letter(a)); for (let i = 0; i < 700; i++) L.letter(make(100 + i, 5)); ok(JSON.stringify(L.letter(a)) === first, "depends on call order"); }
// repetition over long games: plain calls, and calls that pass the earlier letters as `past`
const lines = []; for (const withPast of [false, true]) {
  let worst = 0, openRep = 0, sentRep = 0, sentAll = 0, near = 0, twice = 0, same = 0;
  for (let g = 0; g < 20; g++) { const seen = new Set(), op = [], sn = {}, past = []; let last = ""; for (let t = 0; t < 100; t++) { const l = L.letter(Object.assign(make("rep" + g, t), withPast ? { past } : {})); if (!l) continue; past.push(l); if (seen.has(l.text)) same++; seen.add(l.text); const o = l.text.split(/[.!?]/)[0].replace(new RegExp(NAMES.join("|") + "|[A-Z][a-z-]+ (have|is)", "g"), ""), k = op.lastIndexOf(o); if (k >= 0) { openRep++; if (op.length - k <= 10) near++; } op.push(o); if (l.topic === last) twice++; last = l.topic; for (const s of l.text.split(/(?<=[.!?])\s+/)) if (wc(s) > 5) { sn[s] = (sn[s] || 0) + 1; sentAll++; if (sn[s] > 1) sentRep++; worst = Math.max(worst, sn[s]); } } }
  lines.push(`${withPast ? "with past" : "plain    "}: opening seen before ${(openRep / 20).toFixed(1)}%, within 10 turns ${(near / 20).toFixed(1)}%, same topic twice running ${(twice / 20).toFixed(1)}%, repeated sentences ${(100 * sentRep / sentAll).toFixed(1)}%, worst sentence ${worst} times in a game, identical letters ${same}/2000`);
  ok(near / 2000 < (withPast ? 0.01 : 0.06), "openings return within ten turns too often: " + near); ok(same <= (withPast ? 4 : 20), "identical letters " + same);
}
// hunger shows before the numbers are critical
let shown = 0, all = 0; const FOOD = /bread|grain|flour|barley|loaf|loaves|harvest|granary|corn|soup|hungry|apple peel|wheel|geese|eat|stores|food|winters|summers/i; for (let t = 0; t < 400; t++) { const f = make("h", t); f.view.grain = Math.round(f.view.people * 0.25); f.view.harvest = Math.round(f.view.people * 0.95); all++; const l = L.letter(f); if (l && FOOD.test(l.text)) shown++; } ok(shown / all > 0.8, "hunger shown in only " + shown + "/" + all);
let sh2 = 0; for (let t = 0; t < 400; t++) { const f = make("h2", t); f.view.grain = Math.round(f.view.people * 0.03); f.view.harvest = Math.round(f.view.people * 0.8); const l = L.letter(f); if (l && (FOOD.test(l.text) || /hungry|famine/.test(l.topic))) sh2++; } ok(sh2 / 400 > 0.95, "acute hunger shown in only " + sh2);
const T0 = process.hrtime.bigint(), fs = Array.from({ length: 500 }, (_, i) => make("s", i)), T1 = process.hrtime.bigint(); fs.forEach((f) => L.letter(f)); const T2 = process.hrtime.bigint();
lens.sort((a, b) => a - b); const missing = Object.keys(L._.TOPICS).filter((k) => !topics[k]);
console.log(`${n} situations, ${checks} checks, ${bad} failed | letters: ${lens.length}, null ${nulls}, words ${lens[0]}..${lens[lens.length >> 1]}..${lens[lens.length - 1]}`);
console.log(`topics used ${Object.keys(topics).length}/${Object.keys(L._.TOPICS).length}, never: ${missing.join(", ") || "none"}`);
console.log("20 games x 100 turns\n  " + lines.join("\n  "));
console.log(`lean years visible in ${shown}/${all} letters, acute hunger in ${sh2}/400 | ${(Number(T2 - T1) / 5e8).toFixed(3)} ms per letter`); process.exit(bad ? 1 : 0);
