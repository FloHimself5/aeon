// node test/culture.test.js [--samples [seed]]
const path = require("path"), js = path.join(__dirname, "..", "js");
require(path.join(js, "common.js")); require(path.join(js, "culture.js"));
const A = globalThis.AEON, C = A.Culture;
const TYPES = "birth city war conquest peace plague famine discovery wonder voyage schism golden collapse prophet disaster trade".split(" ");
const KEYS = "fire farming bronze writing sail iron philosophy print steam electricity flight space".split(" ");
const HINTS = [undefined, "river", "coast", "mountain", "forest", "desert", "plain", "ocean", "range", "continent", "island"];
const BIOMES = ["deep ocean", "shallow sea", "ice", "tundra", "boreal forest", "temperate forest", "grassland", "desert", "savanna", "rainforest", "mountain", "wetland"];
let bad = 0; const ok = (name, pass, info) => { if (!pass) bad++; console.log((pass ? "ok   " : "FAIL ") + name + (info ? "  " + info : "")); };
const words = (s) => s.split(/\s+/).length;

function stubWorld(seed, n = 24) { // civs, languages and cities shaped like the contract
  const r = A.rng(seed + ":stub"), civs = [], cities = [];
  for (let i = 0; i < n; i++) {
    const parent = i > 5 && r.chance(0.6) ? r.int(0, i - 1) : null;
    const lang = parent === null ? C.createLanguage(seed + ":l" + i) : C.createLanguage(seed + ":l" + i, civs[parent].lang);
    civs.push({ id: i, name: lang.peopleName(i), lang, parent, traits: { warlike: r(), seafaring: r(), devout: r(), inventive: r(), mercantile: r() } });
    for (let k = 0; k < 6; k++) cities.push({ id: cities.length, civ: i, name: lang.placeName("c" + k, r.pick(HINTS.slice(0, 7))) });
  }
  return { civs, cities, r };
}
function chronicle(seed, n = 500, ordinal) {
  const w = stubWorld(seed), r = w.r, nth = {}, mix = TYPES.concat("city city city city war war war conquest conquest discovery trade peace".split(" ")), out = [];
  const years = Array.from({ length: n }, () => r.int(0, 1000) * 10).sort((a, b) => a - b);
  years.forEach((year, id) => {
    const type = r.pick(mix), civ = r.pick(w.civs); let other; do other = r.pick(w.civs); while (other === civ);
    const city = r.chance(0.7) || type === "city" ? r.pick(w.cities.filter((c) => c.civ === civ.id)) : undefined;
    if (!["war", "conquest", "peace", "trade", "schism"].includes(type)) other = undefined;
    const ev = { id, year, type, civ: civ.id, weight: r.int(1, 5) }; if (type === "discovery" && r.chance(0.5)) ev.key = r.pick(KEYS);
    out.push({ ev, civ, other, city, ...C.describe(ev, { civ, other, city, lang: civ.lang, otherLang: other && other.lang, year, seed, n: ordinal ? (nth[type] = (nth[type] || 0) + 1) : undefined }) });
  });
  return out;
}

if (process.argv[2] === "--samples") {
  const s = process.argv[3] || "ember";
  for (const e of chronicle(s, +process.argv[4] || 90)) console.log(`${e.ev.year} [${e.ev.type}${e.ev.key ? ":" + e.ev.key : ""}] ${e.title}\n    ${e.text}`);
  const w = stubWorld(s);
  w.civs.slice(0, 8).forEach((c, i) => { const m = C.myth({ seed: s + i, lang: c.lang, people: c.name, biomeName: BIOMES[(i * 5 + 2) % 12], coastal: i % 2 === 0, year: 0, traits: c.traits }); console.log(`\n## ${m.title} (${BIOMES[(i * 5 + 2) % 12]}, ${words(m.text)} words)\n${m.text}`); });
  return;
}

// determinism, and independence from call order
{
  const a = C.createLanguage("x"), b = C.createLanguage("x");
  b.personName("zz"); b.word("house"); b.placeName("q");
  const f = (l) => JSON.stringify([l.name, l.phonology, l.word("river"), l.placeName("p1", "coast"), l.personName(3), l.peopleName(1)]);
  ok("language deterministic in any call order", f(a) === f(b));
  const da = C.createLanguage("y", a), db = C.createLanguage("y", b);
  ok("daughter deterministic", f(da) === f(db), `${a.name} river=${a.word("river")} -> ${da.name} river=${da.word("river")}`);
  const strip = (l) => JSON.stringify(l.map((e) => [e.title, e.text]));
  ok("chronicle deterministic", strip(chronicle("d1", 200)) === strip(chronicle("d1", 200)));
  ok("sigil deterministic", C.sigil("a", "#336699") === C.sigil("a", "#336699") && C.sigil("a", "#336699") !== C.sigil("b", "#336699"));
}
// names
{
  let long = 0, short = 0, n = 0, ugly = 0, odd = 0, syl = 0, dupP = 0, sets = 0, langNames = new Set(), langs = 0, maxLen = 0;
  for (let i = 0; i < 150; i++) {
    let l = C.createLanguage("n" + i);
    for (let g = 0; g < 3; g++) {
      if (g) l = C.createLanguage("n" + i + "g" + g, l);
      langs++; langNames.add(l.name);
      const places = [], all = [l.name];
      for (let k = 0; k < 20; k++) places.push(l.placeName("k" + k, HINTS[k % 11]));
      for (let k = 0; k < 20; k++) all.push(l.personName(k)); all.push(l.peopleName(0), l.peopleName(1));
      sets++; dupP += places.length - new Set(places).size;
      for (const s of all.concat(places)) {
        n++; maxLen = Math.max(maxLen, s.length); if (s.length > 14) long++; if (s.length < 3) short++;
        if (!C.clean(s)) { ugly++; if (ugly < 9) console.log("  ugly:", s); } if (!/^[A-Z\u00C0-\u00DE][a-z\u00DF-\u00FF]*([ -][A-Z\u00C0-\u00DE][a-z\u00DF-\u00FF]*)?$/.test(s)) odd++;
        syl += (s.match(/[aeiouyöü]+/gi) || []).length;
      }
      for (const m of "river white mother fire debt peace home enough price way grief".split(" ")) { const x = l.word(m); n++; if (!x || !/^[a-zöü]+$/.test(x)) odd++; if (!C.clean(x)) ugly++; }
    }
  }
  ok("names 3 to 14 letters", !long && !short, `${n} names, longest ${maxLen}, ${(syl / (n - 150 * 33)).toFixed(2)} vowel groups on average`);
  ok("no ugly or real-world names", ugly === 0, `${ugly} found`);
  ok("names well formed", odd === 0, `${odd} odd`);
  ok("place names rarely repeat in a language", dupP / (sets * 20) < 0.01, `${dupP} repeats in ${sets * 20}`);
  ok("language names distinct", langNames.size / langs > 0.97, `${langNames.size}/${langs}`);
}
// prose safety over random and sparse contexts
{
  const r = A.rng("fuzz"), ws = [stubWorld("f1"), stubWorld("f2"), stubWorld("f3")], BAD = /undefined|\bnull\b|\bNaN\b|\[object|[<>{}|—–]|\b(the the|a an|an a|a the|a a|the a|in in|of of|an? (geese|oxen))\b|  | [,.;!?]|\.\./i;
  let fails = [], n = 30000, maxS = 0, titleMax = 0, leads = {};
  for (let i = 0; i < n; i++) {
    const w = r.pick(ws), civ = r.pick(w.civs), other = r.pick(w.civs), type = r.pick(TYPES), ctx = { year: r.int(0, 10000), seed: "s" + (i % 50) };
    if (r.chance(0.8)) ctx.civ = r.chance(0.1) ? { id: 1, name: "The " + civ.name } : civ;
    if (r.chance(0.5)) ctx.other = other; if (r.chance(0.5)) ctx.city = r.pick(w.cities);
    if (r.chance(0.5)) ctx.lang = civ.lang; if (r.chance(0.5)) ctx.otherLang = other.lang;
    const ev = { id: i, year: ctx.year, type }; if (r.chance(0.3)) ev.key = r.pick(KEYS); if (r.chance(0.5)) ev.weight = r.int(1, 5);
    const d = C.describe(ev, ctx), all = d.title + "\n" + d.text;
    if (BAD.test(all) || /\.”? [a-zöü]|! [a-zöü]/.test(all)) fails.push(type + ': ' + all);
    maxS = Math.max(maxS, (d.text.match(/[.?!]”?(?= |$)/g) || []).length); titleMax = Math.max(titleMax, d.title.length);
  }
  ok("prose clean over 30000 random contexts", !fails.length, fails.slice(0, 5).join("\n"));
  ok("at most 3 to 4 sentences", maxS <= 4, `max ${maxS}, longest title ${titleMax}`);
  const none = TYPES.map((t) => { const s = new Set(); for (let y = 0; y < 10000; y += 5) s.add(C.describe({ type: t, year: y }, { year: y, seed: "q" }).text.replace(/\b(valley|river|hill|marsh|salt|plains)\b/g, "#").split(" ").slice(0, 3).join(" ")); return [t, s.size]; });
  ok("10+ openings per type with nothing but a year", none.every((x) => x[1] >= 10), none.map((x) => x.join(" ")).join(", "));
}
// repetition across a 500-event chronicle
for (const ordinal of [false, true]) {
  console.log(ordinal ? "-- with the optional ctx.n ordinal" : "-- contract fields only");
  let exact = 0, open4 = 0, near = 0, sent = 0, total = 0, tot = 0, titles = 0;
  for (let k = 0; k < 10; k++) {
    const ch = chronicle("rep" + k, 500, ordinal), names = [];
    const mask = (e) => e.text.replace(/\b[A-ZÖÜ][\wöüÖÜ]*([ -][A-ZÖÜ][\wöüÖÜ]*)?/g, "X");
    const seenT = new Set(), seenS = new Map(), last = {}, seenTitle = new Set();
    ch.forEach((e, i) => {
      tot++; if (seenT.has(e.text)) exact++; seenT.add(e.text);
      if (seenTitle.has(e.title)) titles++; seenTitle.add(e.title);
      const o = mask(e).split(" ").slice(0, 4).join(" "); const L = (last[e.ev.type] = last[e.ev.type] || []);
      if (L.slice(-5).includes(o)) { near++; if (process.env.V) console.log('near', e.ev.type, o); } L.push(o);
      for (const s of mask(e).split(/(?<=[.?!]”?) /)) { total++; if (seenS.has(s)) sent++; seenS.set(s, 1); }
    });
  }
  ok("no entry repeated word for word", exact / tot < 0.005, `${exact}/${tot}`);
  ok("same opening within 5 entries of its type", near / tot < (ordinal ? 0.05 : 0.15), `${((100 * near) / tot).toFixed(1)}%`);
  ok("sentences seen before in the same chronicle (names masked)", sent / total < (ordinal ? 0.2 : 0.3), `${((100 * sent) / total).toFixed(1)}%`);
  ok("titles repeated", titles / tot < 0.3, `${((100 * titles) / tot).toFixed(1)}%`);
}
// myths
{
  const w = stubWorld("m"), r = A.rng("mm"); let lo = 999, hi = 0, fail = [], set = new Set(), n = 3000;
  for (let i = 0; i < n; i++) {
    const c = r.pick(w.civs), ctx = { seed: i, lang: r.chance(0.9) ? c.lang : undefined, people: r.chance(0.95) ? c.name : undefined, biomeName: r.chance(0.95) ? r.pick(BIOMES) : undefined, coastal: r.chance(0.5), year: 10, traits: r.chance(0.9) ? c.traits : undefined };
    const m = C.myth(ctx), k = words(m.text); lo = Math.min(lo, k); hi = Math.max(hi, k); set.add(m.text);
    if (/undefined|\bnull\b|\bNaN\b|[<>{}|—–]|\b(the the|a an|a the)\b|  /i.test(m.title + ' ' + m.text) || /\.”? [a-zöü]/.test(m.text)) fail.push(m.text);
  }
  ok("myths 60 to 120 words", lo >= 60 && hi <= 120, `${lo}..${hi}, ${set.size} distinct of ${n}`); ok("myths clean", !fail.length, fail.slice(0, 2).join("\n"));
}
// sigils
{
  const set = new Set(); let good = true;
  for (let i = 0; i < 2000; i++) { const s = C.sigil("s" + i, "#" + (A.hash("c" + i) & 0xffffff).toString(16).padStart(6, "0")); set.add(s.replace(/sg\w+/g, "")); if (/NaN|undefined/.test(s) || !s.startsWith("<svg") || !s.endsWith("</svg>")) good = false; }
  ok("sigils well formed", good, `${set.size} distinct of 2000`); ok("sigil survives a missing colour", !/NaN|undefined/.test(C.sigil("a") + C.sigil("b", "#abc")));
}
// speed
{
  const w = stubWorld("speed", 30), t0 = performance.now(), N = 20000;
  for (let i = 0; i < N; i++) { const civ = w.civs[i % 30], other = w.civs[(i + 7) % 30]; C.describe({ id: i, year: i % 10000, type: TYPES[i % 16] }, { civ, other, city: w.cities[i % 180], lang: civ.lang, otherLang: other.lang, year: i % 10000, seed: "sp" }); }
  const us = ((performance.now() - t0) * 1000) / N; ok("describe() fast", us < 200, `${us.toFixed(1)} microseconds each`);
  const t1 = performance.now(); stubWorld("whole", 40); chronicle("whole", 700); ok("40 languages, 240 cities, 700 events", performance.now() - t1 < 500, `${(performance.now() - t1).toFixed(0)} ms`);
}
console.log(bad ? `\n${bad} FAILED` : "\nall passed"); process.exitCode = bad ? 1 : 0;
