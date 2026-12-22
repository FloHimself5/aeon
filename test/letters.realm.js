// Letters against the real simulation: node test/letters.realm.js [seed] [turns] [print]
for (const f of ["common", "world", "culture", "history", "minds", "realm", "letters"]) require("../js/" + f + ".js");
const A = globalThis.AEON, L = A.Letters, seed = process.argv[2] || "ember", turns = +process.argv[3] || 60, show = +process.argv[4] || 0, w = A.World.create(seed), tempers = ["warlike", "devout", "mercantile"]; let bad = 0, n = 0; const topics = {};
for (const temper of tempers) {
  const sites = A.Realm.sites(w, seed), site = sites[tempers.indexOf(temper) % sites.length], setup = { cell: site.cell, name: "Tamori", temper, house: "Vesh" }, R = A.Realm.create(w, seed, setup), past = [], reps = [], r = A.rng(seed + temper);
  const check = (s, what) => { n++; if (typeof s !== "string" || !s || /undefined|null|NaN|[<>{}|\u2014]/.test(s)) { bad++; console.log("BAD", what, s); } };
  check(L.opening({ seed, setup, site, lang: (R.history.civs.find((c) => c.id === R.player) || {}).lang }), "opening"); if (show) console.log("OPENING", temper, site.title, "|", L.opening({ seed, setup, site }));
  let peek = null; for (let t = 0; t < turns && !R.over; t++) {
    const V = R.view(R.player), o = (A.Minds.regent(V, null).orders || []).slice(); if (r.chance(0.3) && V.options && V.options.laws && V.options.laws.length) o.push({ do: "law", law: r.pick(V.options.laws), on: true }); if (r.chance(0.15) && V.options && V.options.targets && V.options.targets.length) { const x = r.pick(V.options.targets); o.push({ do: "war", to: x.civ, city: x.city, stance: "siege" }); }
    R.submit(o); const old = V.ruler, rep = R.advance(), V2 = R.view(R.player); reps.push(rep); if (!peek) { peek = Object.assign({}, rep, { events: rep.events && rep.events.length }); if (show > 1) console.log(JSON.stringify({ rep: peek, view: Object.assign({}, V2, { neighbours: (V2.neighbours || []).slice(0, 1), options: 0, heirs: 0 }) }).slice(0, 4500)); }
    const l = L.letter({ seed, realm: R, view: V2, report: rep, past }); if (l) { past.push(l); check(l.text, "letter"); check(l.from + l.place + l.role, "head"); topics[l.topic] = (topics[l.topic] || 0) + 1; if (show && t < show) console.log(`[${temper} ${t} ${l.topic} need ${V2.need} grain ${V2.grain} harvest ${V2.harvest}] ${l.year} ${l.place}: ${l.text}`); } else { bad++; console.log("no letter", t); }
    if (rep.rulerDied) { const e = L.farewell({ seed, ruler: typeof rep.rulerDied === "object" ? rep.rulerDied : old, realm: R, report: rep }); check(e, "farewell"); if (show) console.log("  +", e); }
    for (const c of rep.lost || []) check(L.exile({ seed, realm: R, cause: { kind: "conquest" } }), "exile");
  }
  const b = L.returning({ seed, reports: reps.slice(-3), regent: "Orsa", realm: R }); check(b, "returning"); if (show) console.log("REGENT", b);
  for (const c of R.history.cities.filter((c) => c.died !== null && c.died !== undefined).slice(0, 6)) { const u = L.ruin({ seed, realm: R, city: c, finder: R.player, year: R.now }); check(Object.values(u).join(" "), "ruin"); if (show) console.log("RUIN", u.theory, "//", u.truth); }
}
console.log(`${n} texts from the real realm, ${bad} bad`, topics); process.exit(bad ? 1 : 0);
