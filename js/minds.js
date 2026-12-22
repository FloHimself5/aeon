// Aeon minds: how nations think, bargain and explain themselves; dynasties; the regent; the player's five advisers.
// Pure functions over a View (see GAME.md). Nothing here can see or change the realm.
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const JOBS = ["farm", "craft", "army", "mind", "faith"];
  const arr = (v) => (Array.isArray(v) ? v : []), num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), c01 = (v) => clamp(v, 0, 1);
  const nameOf = (r) => (r && typeof r === "object" ? r.name : r) || "";
  const bareName = (s) => String(s || "").replace(/^the\s+/i, "").trim();

  /* ---------------------------------------------------------------- *
   *  Words. {a|b} picks one, {tok} fills in. A line is chosen by turn, walking through its list, so nothing
   *  is said twice until every other line of that list has had its go.
   * ---------------------------------------------------------------- */
  function fill(tpl, v, r) {
    for (let g = 0; g < 4 && tpl.indexOf("{") >= 0; g++) tpl = tpl.replace(/\{([^{}]*)\}/g, (m, k) => (k.indexOf("|") >= 0 ? r.pick(k.split("|")) : v[k] === undefined || v[k] === null ? "" : String(v[k])));
    tpl = tpl.replace(/'/g, "’").replace(/  +/g, " ").trim().replace(/\b([Aa]) (?=[aeiou])(?!one\b|uni|use|eu)/g, "$1n ");
    return (tpl.charAt(0).toUpperCase() + tpl.slice(1)).replace(/([.?!]) ([a-zöü])/g, (m, a, b) => a + " " + b.toUpperCase());
  }
  // Nothing may be mentioned before it exists. Each group: [name, the age from which everyone has it, words, the inventions that bring it].
  const THINGS = [
    ["writing", 3, /\b(writ\w*|wrote|letters?|papers?|sign|signs|signed|signature\w*|signing|read|reads|reading|books?|archive|librar\w*|notebook|pages?|column|lists?|draft\w*|contracts?|receipt|maps?|bills?|budget|figures|ink|recipes?|document\w*|clerks?|monday|tuesday|thursday|friday|seal|chart|calendar|notes|diar\w*|margins?|copies|copying|copy|percent\w*|office|portraits?|scroll\w*|ribbon)\b/i, /writ|script|alphabet/],
    ["coin", 4, /\b(coins?|moneylender|pawned|purse|wages|toll|tolls|rent|price of a|dearer|by my first name|treasurer)\b/i, /coin|money/],
    ["riders", 1, /\b(horses?|cavalry|riders?|riding|saddle\w*)\b/i, /horse|rid|chariot/],
    ["metal", 2, /\b(solvent|garrisons?|sergeants?|captains?|infirmary|barracks|palace|kingdom|candles?|chapel|ambassadors?|sword\w*|bells?|forges?|candlesticks|helmet|locks?|smith\w*|armou?r)\b/i, /bronze|copper|metal/],
    ["science", 6, /\b(lens|lenses|science|sciences|statistic\w*|pump|machines?|spectacles)\b/i, /philosoph|glass|scien/],
    ["press", 7, /\b(cards|clocks?|cannon\w*|guns?|powder|print\w*|newspaper\w*|coffee|tea|asparagus)\b/i, /print|powder|clock/]
  ];
  const needsOf = new Map(), needs = (l) => { let n = needsOf.get(l); if (!n) needsOf.set(l, (n = THINGS.filter((t) => t[2].test(l)))); return n; };
  const known = (V, t) => { const tech = num(V && V.tech, 0), inv = arr(V && V.inventions); return tech >= t[1] + (inv.length ? 2 : 0) || inv.some((k) => t[3].test(String((k && k.key) || k))); };
  const fits = (l, V) => needs(l).every((t) => known(V, t)), ageFit = (list, V) => { const l = list.filter((q) => fits(q, V)); return l.length ? l : list; };
  const turnOf = (V) => num(V.turn, Math.floor(num(V.year, 0) / 30));
  const pickLine = (list, key, turn) => list[(turn + A.hash(key)) % list.length];
  const say = (list, key, turn, v) => fill(pickLine(list, key, turn), v, A.rng("say:" + key + turn));
  const SMALL = "no one two three four five six seven eight nine ten eleven twelve".split(" ");
  const nice = (n) => { n = Math.max(1, n); const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1)); return Math.max(1, Math.round(n / p) * p); };
  const count = (n) => { n = Math.round(num(n, 0)); return n <= 12 ? SMALL[Math.max(0, n)] : nice(n).toLocaleString("en-US"); };

  /* ---------------------------------------------------------------- *
   *  Dynasty
   * ---------------------------------------------------------------- */
  const QUIRKS = [ // [text, the skill it goes with or ""]
    ["keeps bees and tells them the news", ""], ["names every horse, and remembers the names", "war"], ["laughs at the wrong moment, and is usually forgiven", "talk"], ["writes down dreams and reads them out at breakfast", "learn"],
    ["counts stairs aloud", "build"], ["never sits with a back to the door", "war"], ["knows the kitchen staff better than the ministers", "talk"], ["collects other people's spoons", ""], ["sings while deciding", ""],
    ["sleeps four hours and thinks everyone should", "learn"], ["draws bridges in the margins of treaties", "build"], ["walks the walls at night, in slippers", "war"], ["asks children for advice, and takes it", "talk"], ["eats standing up", "war"],
    ["mends locks badly", "build"], ["reads letters from the bottom up", "learn"], ["has a tame heron that hates everyone else", ""], ["remembers birthdays, including those of enemies", "talk"], ["argues with maps", "war"],
    ["plants a tree after every quarrel, and has a wood", "build"], ["wears the same coat every day and has forty of them", ""], ["learned eleven words of every language, all of them polite", "talk"], ["cannot pass a loose stone without kicking it back into the wall", "build"], ["takes notes at funerals", "learn"],
    ["weeps at songs and never at battles", "war"], ["talks to the portraits", ""], ["watches the stars, and rather more often the neighbours", "learn"], ["cooks for the guards on feast days, rather well", "talk"], ["refuses to say the number seven", ""],
    ["dictates letters from the bath", ""], ["knows the name of every river, and what it did", "learn"], ["whittles small animals during audiences", "build"], ["fences left-handed, to be interesting", "war"], ["always carries bread, for ducks and emergencies", ""],
    ["bets on snails", ""], ["corrects the priests' arithmetic", "learn"], ["thanks the furniture", ""], ["has slept in every village at least once", "talk"], ["keeps a list of apologies owed, and pays them", "talk"], ["tests each new door personally", "build"]
  ];
  const FLAWS = {
    proud: ["cannot bear to be corrected", "would rather lose a town than an argument"], greedy: ["counts other people's money", "has never once been the first to stop eating"], suspicious: ["believes every closed door is about {him}", "has the soup tasted, and then has the taster watched"],
    rash: ["decides first and thinks on the way", "has never read a letter to the end"], timid: ["mistakes delay for wisdom", "agrees with whoever spoke last"], vengeful: ["keeps a list, and it is not a short one", "has forgiven nobody since childhood"],
    vain: ["has replaced three portrait painters", "believes compliments, which is expensive"], soft: ["cannot say no to a sad face", "gives away what the treasury has not got yet"], idle: ["governs mostly after noon, and not on hot days", "signs whatever is on top of the pile"],
    stubborn: ["has changed one opinion in a lifetime, and regrets it", "treats good advice as an ambush"], jealous: ["dislikes any general who is cheered", "cannot stand a clever cousin"], drinks: ["is excellent company until the third cup", "has signed two treaties without remembering either"],
    credulous: ["believes in omens and in salesmen", "has bought the same holy bone twice"], secretive: ["tells each minister a different plan", "has never admitted to a mistake, or to having a plan"], harsh: ["punishes first and asks when it is too late to help", "is feared by the servants, which is noticed in town"],
    spendthrift: ["builds in marble and pays in promises", "thinks of a treasury as something to be emptied"], forgetful: ["loses letters, promises and once an ambassador", "makes a new promise on top of the old one"], dreamy: ["is planning the next century and has missed this morning", "looks out of the window during wars"]
  };
  const FLAW_KEYS = Object.keys(FLAWS), SKILLS = ["war", "talk", "build", "learn"];
  const NAMES = "Tavi Oren Selka Maro Ishe Bram Ketu Luma Dorrin Vesh Anwe Kolm Sirit Halve Ondra Pelu Rusk Yanne Tobin Marit Eshko Vilda Nauro Jorun Belit Osk Taraw Imra".split(" ");
  const personName = (lang, key, r) => (lang && typeof lang.personName === "function" ? lang.personName(key) : r.pick(NAMES));
  function portrait(r, she, age, par) {
    const p = {}, near = (k, lo, hi) => (par && typeof par[k] === "number" && r.chance(0.7) ? clamp(par[k] + r.range(-0.12, 0.12) * (hi - lo), lo, hi) : r.range(lo, hi)), same = (k, n, keep) => (par && Number.isInteger(par[k]) && r.chance(keep) ? par[k] : r.int(0, n - 1));
    for (const k of ["skin", "face", "jaw", "brow", "nose", "eyeSize", "eyeGap", "mouth", "ears"]) p[k] = +near(k, 0, 1).toFixed(3); // 0..1 sliders, shared with the family
    p.eyeColor = same("eyeColor", 5, 0.6); p.hairColor = same("hairColor", 6, 0.65); p.hair = r.int(0, 7); p.beard = she || age < 19 ? 0 : r.int(0, 5); p.headwear = r.int(0, 7); p.garment = r.int(0, 5); p.hue = same("hue", 12, 0.75);
    p.jewel = r.int(0, 4); p.mark = r.chance(0.35) ? r.int(1, 5) : 0; p.gaze = +r.range(-1, 1).toFixed(2); p.smile = +r.range(-1, 1).toFixed(2); p.grey = +c01((age - 38 + r.range(-6, 6)) / 34).toFixed(2); p.lines = +c01((age - 25) / 50).toFixed(2);
    return p; // mark: 0 none, 1 scar, 2 freckles, 3 mole, 4 eye patch, 5 broken nose
  }
  const pronouns = (she) => ({ he: she ? "she" : "he", him: she ? "her" : "him", his: she ? "her" : "his" });
  function person(o, key, age, lean, budget, avoid) {
    const id = o.seed + ":" + o.civ + ":" + key, r = A.rng("dynasty:" + id), par = o.parent && typeof o.parent === "object" ? o.parent : null, she = r.chance(0.5), sk = {}, taken = avoid || new Set();
    const w = SKILLS.map((k) => 0.35 + r() + (par && par.skills ? num(par.skills[k], 0) * 0.05 : 0) + (k === lean ? 1.5 : 0)), sum = w.reduce((a, b) => a + b, 0);
    SKILLS.forEach((k, i) => (sk[k] = clamp(Math.round((w[i] / sum) * budget + r.range(-0.8, 0.8)), 0, 10)));
    const top = SKILLS.reduce((a, k) => (sk[k] > sk[a] ? k : a), SKILLS[0]), qs = QUIRKS.filter((q) => fits(q[0], o)).filter((q) => !q[1] || q[1] === top).map((q) => q[0]);
    const fresh = (draw) => { let v = draw(0); for (let i = 1; i < 9 && taken.has(v); i++) v = draw(i); taken.add(v); return v; };
    if (par && par.name) taken.add(par.name);
    const fk = fresh(() => r.pick(FLAW_KEYS)), q = fresh(() => r.pick(qs)), nm = fresh((i) => personName(o.lang, "house:" + id + (i ? ":" + i : ""), r));
    return { id: o.civ + ":" + key, name: nm, born: Math.round(num(o.year, 0) - age), age, she, skills: sk, best: top, quirk: fill(q, {}, r).replace(/^./, (c) => c.toLowerCase()), flaw: fill(r.pick(ageFit(FLAWS[fk], o)), pronouns(she), r).replace(/^./, (c) => c.toLowerCase()), flawKey: fk, portrait: portrait(r, she, age, par && par.portrait) };
  }
  // o = {seed, civ, n, lang?, parent?: the previous ruler, year}
  function ruler(o) { const r = A.rng("ruler:" + o.seed + ":" + o.civ + ":" + o.n); return person(o, "r" + num(o.n, 0), r.int(19, 36), r.pick(SKILLS), r.int(17, 23)); }
  const PITCH = {
    war: ["The army would follow {him} into the sea, and has asked to.", "Won a first skirmish at sixteen, on somebody else's horse.", "The border has been very quiet since {he} started riding along it."],
    talk: ["Can leave a room with two enemies in it and come back to one table.", "Foreign envoys ask for {him} by name.", "Talked down a riot last {spring|autumn}, and was given a goose."],
    build: ["The new cisterns were {his} idea, and they work.", "Knows what a bridge costs before the masons do.", "Finished the {east wall|granary|long road} early. Nobody knew that was allowed."],
    learn: ["Reads by night and is usually right by morning.", "The scholars pretend not to be afraid of {his} questions.", "Predicted the last bad harvest, out loud, to general annoyance."]
  };
  const DOUBT = {
    proud: "A foreign court will find the sore spot in one dinner.", greedy: "The merchants have begun hiding things.", suspicious: "Two honest ministers have already asked to retire.", rash: "The first war may start before the feast is cleared away.", timid: "The neighbours will test the border within the year.", vengeful: "Someone will have to explain the old treaties, slowly.",
    vain: "Any trader with a compliment will walk out with the salt.", soft: "The gold will go to whoever cries first.", idle: "Decide now who will really be governing.", stubborn: "Whatever the plan is on the first day, it will be the plan for thirty years.", jealous: "Expect to lose the best general, and to be told it was for his health.", drinks: "Settle anything important before noon.",
    credulous: "The fortune tellers are renting rooms nearby.", secretive: "Nobody at court will know what is happening, some of them on purpose.", harsh: "The poor already lower their voices.", spendthrift: "Hide some of the gold, and forget to mention it.", forgetful: "An ally will be left standing in the rain.", dreamy: "Somebody else will have to notice the harvest."
  };
  const BACKERS = { war: ["the soldiers", "army"], talk: ["the merchants", "craft"], build: ["the villages", "land"], learn: ["the scholars and half the court", "court"] };
  // o = {seed, civ, n: number of the reigning ruler, lang?, parent: the reigning ruler, year}
  function heirs(o) {
    const n = num(o.n, 0), key = o.seed + ":" + o.civ + ":" + n, r = A.rng("heirs:" + key), roll = r(), many = roll < 0.14 ? 1 : roll < 0.5 ? 2 : roll < 0.83 ? 3 : 4, avoid = new Set(), lean = SKILLS.slice(), out = [];
    for (let i = 3; i > 0; i--) { const j = r.int(0, i), t = lean[i]; lean[i] = lean[j]; lean[j] = t; }
    const pa = o.parent && o.parent.born !== undefined ? num(o.year, 0) - o.parent.born : 50; let age = clamp(r.int(18, 30), 8, Math.max(9, pa - 17));
    for (let i = 0; i < many; i++) {
      const h = person(o, "h" + n + "." + i, age, lean[i], r.int(16, 23), avoid), pr = pronouns(h.she);
      h.eldest = i === 0; h.link = i && r.chance(0.2) ? (h.she ? "niece" : "nephew") : h.she ? "daughter" : "son"; h.backers = BACKERS[h.best][0]; h.backClass = BACKERS[h.best][1];
      h.pitch = fill(r.pick(PITCH[h.best]), pr, r); h.doubt = DOUBT[h.flawKey];
      out.push(h); age = Math.max(4, age - r.int(1, 6));
    }
    return out;
  }

  /* ---------------------------------------------------------------- *
   *  Reading a View: raw numbers into worries.
   * ---------------------------------------------------------------- */
  const TEMPER = { warlike: "war", seafaring: "sea", devout: "dev", inventive: "inv", mercantile: "mer" };
  function character(temper, V) {
    const c = { war: 0.4, sea: 0.4, dev: 0.4, inv: 0.4, mer: 0.4 }; temper = temper || V.temper;
    if (typeof temper === "string" && TEMPER[temper]) c[TEMPER[temper]] = 0.85;
    else if (temper && typeof temper === "object") for (const k in TEMPER) c[TEMPER[k]] = c01(num(temper[k], 0.4));
    const f = V.ruler && typeof V.ruler === "object" ? V.ruler.flawKey : null, s = (V.ruler && V.ruler.skills) || {};
    c.flaw = f || ""; c.has = (k) => f === k;
    c.war = c01(c.war + (num(s.war, 5) - 5) * 0.03 + (f === "rash" ? 0.12 : f === "timid" ? -0.2 : 0)); c.mer = c01(c.mer + (num(s.talk, 5) - 5) * 0.02 + (f === "greedy" ? 0.15 : 0));
    return c;
  }
  const treatyKey = (t) => (typeof t === "string" ? t : (t && (t.key || t.treaty)) || "");
  const weigh = (list, year, span) => arr(list).reduce((a, g) => a + num(g.weight, 1) * Math.pow(0.5, Math.max(0, year - num(g.year, year)) / span), 0);
  function read(V, C, r) {
    const S = { V, C, year: num(V.year, 0), turn: turnOf(V) }, people = Math.max(1, num(V.people, 1)), harvest = Math.max(0, num(V.harvest, 0)), grain = Math.max(0, num(V.grain, 0));
    let need = num(V.need, 0) || people; if (!num(V.need, 0) && harvest && (harvest / need > 3 || harvest / need < 0.3)) need = harvest; // unknown unit
    S.need = need; S.people = people; S.fed = harvest ? harvest / need : 1; S.stock = grain / need; // stock 1 = a whole turn of food in store
    S.hunger = c01((1.02 - (S.fed + Math.min(S.stock, 1.5) * 0.7)) * 2.2); S.lean = S.fed < 1 && S.stock < 0.5;
    S.gold = Math.max(0, num(V.gold, 0)); S.U = Math.max(5, num(V.income, 0), S.gold * 0.3, num(V.options && V.options.cost && V.options.cost.granary, 0) * 0.8, num(V.income, 0) ? 0 : people * 0.0008); // U: a sum worth talking about
    S.army = Math.max(0, num(V.army, 0)); S.unrest = c01(num(V.unrest, 20) / 100); S.unity = c01(num(V.unity, 0.7));
    S.jobs = {}; for (const k of JOBS) S.jobs[k] = num(V.jobs && V.jobs[k], k === "farm" ? 6 : 1);
    S.cities = arr(V.cities); S.opt = V.options || {}; { const c = (S.opt.cost && S.opt.cost.found) || 0, gold = typeof c === "object" ? num(c.gold, 0) : num(c, 0); S.found = gold > S.gold || (typeof c === "object" && (people < Math.max(160, num(c.people, 0) * 2.5) || (S.cities.length && grain < num(c.grain, 0) * 1.5))) ? [] : arr(S.opt.found); } S.crowd = c01((S.cities.length && !arr(S.opt.found).length ? 0.4 : 0.1) + (S.fed < 1.05 ? 0.2 : 0) + (num(V.room, 0) > 0 ? clamp((people / V.room - 0.6) * 1.4, 0, 0.4) : 0)); S.landless = !!V.landless || !!V.under; S.schemes = !S.landless && S.gold >= num(S.opt.cost && S.opt.cost.scheme, 0) * 1.5;
    S.power = Math.max(1, S.army) * (0.65 + 0.35 * S.unity);
    const memory = C.has("vengeful") ? 420 : C.has("forgetful") ? 90 : 200, rank = { good: 0, even: 1, poor: 2 }, sup = { short: 0, fair: 1, far: 2 };
    S.near = arr(V.neighbours).map((n) => {
      const treaties = arr(n.treaties).map(treatyKey), sure = c01(num(n.sure, 0.6)), wob = r ? (r() + r() - 1) * (1 - sure) * 0.9 : 0; // the less we know, the worse we guess
      const est = Math.max(1, num(n.army, S.army)) * (1 + wob) * (C.has("rash") ? 0.8 : C.has("timid") ? 1.25 : 1);
      const tg = arr(S.opt.targets).filter((t) => t.civ === n.civ).sort((a, b) => rank[a.odds] * 2 + sup[a.supply] - rank[b.odds] * 2 - sup[b.supply] || a.city - b.city);
      return { n, civ: n.civ, trust: c01(num(n.trust, 45) / 100 - (C.has("suspicious") ? 0.1 : 0)), fear: c01((num(n.fear, 30) / 100) * (C.has("timid") ? 1.3 : 1)), grudge: c01(weigh(n.grievances, S.year, memory) / 6), kind: c01(weigh(n.kindness, S.year, memory) / 6),
        ratio: S.power / est, est, treaties, kin: !!n.kin, war: n.war === undefined ? null : n.war, wars: arr(n.wars).filter((c) => c !== V.civ), target: tg[0] || null, sure, border: !!n.border, ally: treaties.includes("defence"), pact: treaties.includes("nonaggression"), trade: treaties.includes("trade") };
    });
    S.wars = S.near.filter((x) => x.war !== null); S.danger = S.near.reduce((m, x) => Math.max(m, x.ally ? 0 : c01((1 - x.trust) * (x.ratio < 1 ? 1.1 - x.ratio * 0.7 : 0.25) + (x.war !== null ? 0.35 : 0))), 0);
    S.bully = S.near.filter((x) => !x.ally && x.ratio < 0.85 && x.trust < 0.45 && (x.fear > 0.5 || x.grudge > 0.3 || x.wars.length > 1)).sort((a, b) => a.ratio - b.ratio)[0] || null; // big, disliked, and leaning on people
    return S;
  }
  const heaviest = (list) => arr(list).slice().sort((a, b) => num(b.weight, 1) - num(a.weight, 1))[0];
  // A memory is kept as "they marched on us" (or "You marched on us."). Spoken to them it says you; about them it says their name.
  const memoryText = (list, name) => {
    const g = heaviest(list); if (!g || !g.text) return "";
    const nm = name && "the " + name; return String(g.text).replace(/\s+/g, " ").trim().replace(/[.!]*$/, "").replace(/^(they|you)\b/i, nm || "you").replace(/^(their|your)\b/i, nm ? nm + "'s" : "your");
  };
  function agoText(S, list) { const g = heaviest(list), d = g ? S.year - num(g.year, S.year) : 0; return d < 25 ? "that was only yesterday" : d < 70 ? "there are people here who saw it" : "that was about " + count(d) + " years ago"; }

  /* ---------------------------------------------------------------- *
   *  What nations say. {you} {your} is the other side; the told form puts their name there. "you" is always plural.
   * ---------------------------------------------------------------- */
  const LINES = {
    // --- going to war
    "war hunger": ["Our granaries are empty and {your} fields are not. We are sorry, in that order.", "Our children were eating bark, and {your} barns were within two days' walk.", "We asked the sky for rain. Then we looked at {your} harvest.", "Nobody here is angry with {you}. They are hungry, and {you} are close.", "We would rather have bought it. We had nothing left to buy it with."],
    "war grudge": ["We remember this: {memory}. We have been patient, and now we are ready.", "{memory}. {ago}. It is still told to every child here, before supper.", "Our grandparents could not answer this: {memory}. We can.", "There is an old account between us. {memory}. We have come to close it.", "Perhaps {you} have forgotten: {memory}. We have a song about it."],
    "war land": ["Our young people have nowhere left to build, and {your} border is long.", "Every field we have is taken. {your} valley is half asleep.", "Two brothers here share one field. We looked over the hill and saw several.", "We needed land with water. We made a list, and {your} land was the nearest thing on it."],
    "war weak": ["{your} walls were low and {your} soldiers were few. Someone was going to notice.", "We counted {your} soldiers twice. The second time we thought we must have missed some.", "Our Marshal said: now, or never this cheaply again. He is often wrong, but not about this.", "Two old men and a dog were guarding {your} border. The dog was friendly.", "It was not hatred. It was arithmetic, and {you} were on the wrong side of it."],
    "war ambition": ["Our {young captains|soldiers} have trained for years, and {your} border is where the road goes.", "{ruler} wants to be remembered. We advised a statue.", "We believe we can win. We have believed that before, but not with so many horses.", "Our name is growing, and {your} hills are in its way.", "There was a vote. The ones who will have to march were not in the room."],
    "war ally": ["We signed a treaty with {friend}. This is the part where it costs something.", "It was {friend} who were attacked by {you}. We eat at their table.", "Our word to {friend} was good on a quiet day, so it has to be good today.", "A copy of the old treaty came from {friend}, with one line underlined. So {you} have us to deal with too."],
    "war gang": ["Nobody can face {you} alone. So we are not alone.", "Today it is {friend}. We can see where {your} road goes next.", "Three small dogs met and discussed the bear. In this story {you} are the bear.", "We do not even like {friend}. That is how worried we are about {you}."],
    // --- holding back
    "hold strength": ["We counted {your} soldiers twice.", "We looked at {your} army, and then at ours, and went home for supper.", "Our Marshal wants to. We asked him to draw the map again, with {your} soldiers on it.", "We could start a war with {you}. We could not find anyone who knew how it ended.", "{your} garrisons were awake. All of them. We found that discouraging.", "Not this year. There are more spears on {your} side than good arguments on ours."],
    "hold supply": ["{your} cities are too far. An army that eats its boots does not win.", "The road to {you} is long, and the carts would eat the bread on the way.", "We could reach {you} by autumn. Then it would be winter, and we would be there.", "The plan against {you} was good until somebody asked about water."],
    "hold trust": ["We have quarrels enough. The one with {you} can wait.", "There are soldiers here who want {your} land. There are more people here who like {your} cheese.", "It crossed our minds. Then we remembered: {kindness}.", "So far {you} have kept every promise. We are curious how long that can go on."],
    "hold kin": ["Half our court has cousins among {you}. It would be a very awkward war.", "Our ruler's aunt lives in {your} capital. She writes long letters.", "We are related to {you}. We only fight family about inheritance."],
    "hold home": ["Our own streets are not quiet, and {you} were spared for it. A ruler should not march out of a burning house.", "We are angry with {you}. We are angrier with each other just now.", "The soldiers we would have sent to {you} are needed at home, to stand in front of the granary."],
    "hold wars": ["We have a war already. The one with {you} will have to queue.", "Ask us about {you} again when the other war is over, if there is anyone left to ask."],
    // --- treaties broken
    "break grudge": ["We signed that treaty with {you} in better days. Since then: {memory}.", "The treaty calls {you} friends. The last years say something else: {memory}.", "We are returning {your} treaty. {memory}. We have kept the ribbon.", "A promise is a bridge, and {you} have been taking stones out of it. {memory}."],
    "break need": ["We gave {you} our word when we had bread. We are ashamed, and hungry, and the second is louder.", "We will not hide it: we need what {you} have. We would rather break the treaty in daylight.", "This is notice to {you}, in writing. Our grandparents would have wanted us to give notice."],
    "break ambition": ["The treaty with {you} was made for a smaller people than we are now.", "{ruler} read {your} treaty again, and found that it did not mention {ruler}.", "We have outgrown our promise to {you}. We know how that sounds."],
    // --- a war under way
    "press": ["{your} walls are tired. We are staying.", "We have come this far into {your} country, and the soup is still warm.", "One more summer, our Marshal says. He said that last summer too, but this time he had been at {your} walls and touched them.", "The siege goes on. We have started a vegetable garden outside {your} gate."],
    "raid on": ["We cannot take {your} cities, so we will take the cattle.", "Fast horses, short visits. {your} walls are welcome to stay where they are.", "We came for {your} grain and left the door as we found it.", "A siege needs bread. A raid on {you} brings it home."],
    "dig in": ["There are more of {you} than of us. So the meeting will be here, where we know every ditch.", "We will wait behind our own walls. {your} bread has further to travel.", "Let {you} come, then. The hill has never lost.", "We are not beating {you}. We are being very slow to lose."],
    "peace tired": ["Everyone here has buried somebody. We would like to stop, if {you} would.", "We have forgotten which of us wanted this war, {you} or us. Shall it stop?", "The fields need the hands that are holding the spears. We ask {you} for peace.", "The war with {you} has eaten the harvest and begun on the seed. We ask for peace."],
    "peace losing": ["Enough has been won by {you}. Leave us something, and it can end.", "We can lose slowly for years, and it will cost {you}. Or we can talk.", "We are beaten, and we know it. It would be cheaper for everyone if {you} knew it kindly.", "Our Marshal has stopped making jokes. We ask {you} for terms."],
    "peace won": ["We have what we came for. The rest can stay with {you}.", "The point has been made to {you}, and made again. Let us stop.", "Our army wants to leave {your} country while it is still proud."],
    // --- offers
    "offer trade": ["There are things {you} have that we lack, and we have too much {goods}. Shall we be sensible?", "Our merchants already go to {you} at night. Let them go by day, and pay toll.", "A road to {you} costs less than a wall, and brings more visitors who mean well.", "Trade with us. If it goes badly, {you} have only gained some {goods}."],
    "offer grain": ["Our harvest failed. We are asking before we are desperate, so {you} can still name a price.", "We have gold, and we cannot eat it. We have tried soup. Will {you} sell us bread?", "Bread for gold. We will remember if {you} helped, and also if not.", "Our stores will not see the winter out. With {your} help they might."],
    "offer nap": ["We are smaller than {you} are. We would like that to be a comfort.", "Let us each promise not to do the thing that both we and {you} have been thinking about.", "Our border touches {your} border. Let us agree that nothing else will.", "We sleep badly. {your} signature would help."],
    "offer marriage": ["{ruler} has {a niece|a nephew|a daughter|a younger son} who sings. We thought of {your} house, which is large.", "Treaties burn easily. Cousins are harder to get rid of. We propose a wedding to {you}.", "Our house and {your} house have been polite for years. Let us try being related.", "A wedding with {you} is cheaper than a garrison, and the food is better."],
    "offer defence": ["The same eyes are on us and on {you}: {bully}. They cannot look both ways if we stand together.", "Alone we are a good lunch for {bully}. Together with {you} we are indigestion.", "We counted {bully}, then us, then us with {you}. The third sum was the only one we liked.", "If {bully} come, they will come for one of us first, either us or {you}. We propose not to find out which."],
    "offer friend defence": ["We have had good neighbours in {you}. Let us put it in writing before our children forget.", "We would come if {you} called. We thought it better to say so beforehand.", "We trust {you}. We do not say it often, and we would like it stamped."],
    "offer tribute give": ["Gold for {you}, every year, if the soldiers stay at home. It is cheaper for everyone.", "We are not brave this year. We are solvent. Let us pay {you} to be calm.", "We would rather send {you} gold than sons."],
    "offer tribute take": ["We like {you}. We also have twice {your} soldiers.", "There is a cost to being our neighbour. We have written it down for {you}.", "Nobody is threatening {you}. We are only standing here, all of us, with a bill."],
    "offer tech": ["Our scholars know something {your} scholars do not. In fifty years {you} will have it anyway. In gold, it could be today.", "We worked it out, and it cost us four roofs. {you} may have it for less.", "Knowledge should be free. The copying, sadly, is not, even for {you}."],
    "gift fear": ["A small present for {you}. It is not a bribe. It is also not nothing.", "A gift for {you}, and a hope that it is easier to look the other way with full hands.", "We heard that {you} were buying horses. Here is something for the horses."],
    "gift friend": ["{kindness}. We have not forgotten, and here is the proof.", "No occasion. We had a good year, and {you} were on our list.", "Our {trades} had a good year. We thought of {you}."],
    // --- mood
    "drill": ["We have watched {your} army on parade. Since then we have been practising with {arm}.", "Every morning {arm} rehearse for {you}. We hope never to give the performance.", "We are training {arm}. {You} will know why, if {you} think about what {you} bring to a battle.", "Our Marshal has drawn {your} soldiers on a barn door, and {arm} have been told what to do about it."],
    "home study": ["Our scholars have been asked to look into {idea}. They were already doing it, secretly.", "We are studying {idea}. So far it has cost one shed.", "The question of the moment here is {idea}. Even the cooks have a theory.", "We have put our cleverest people on {idea}, and the second cleverest on keeping them fed."],
    "warm": ["{kindness}. That buys {you} a great deal of patience here.", "Our markets are full of {your} people, and nobody has hit anybody in years.", "We have decided to like {you}. It was a short meeting.", "It has been easy to live next to {you}. That is rarer than gold."],
    "cool": ["We have not quarrelled with {you}. We have simply stopped sending figs.", "{memory}. Until that is mended, {you} will find us polite and brief.", "We are watching {you}. Nobody should take it personally, and it could all stop tomorrow.", "Our envoys to {you} will stay standing for now."],
    "rival": ["{memory}. We do not want an apology. We want {you} to worry.", "There is room here for one people like that, and it is not {you}.", "We teach our children two things about {you}, and neither is a song.", "Every road we build toward {you} is now wide enough for an army. That is not an accident."],
    "forgive": ["{memory}. {ago}. We are tired of carrying it, and {you} may put down your half.", "We went to look at our old quarrel with {you}, and it had moss on it. Let us begin again, carefully.", "Nobody under sixty here hates {you} any more. It seems a waste to teach them.", "We have not forgotten what {you} did. We have only put it on a higher shelf."],
    "spy": ["We know too little about {you}. Someone is on the way to buy a lot of onions and ask questions.", "It was too quiet over there with {you}. We have sent a man who sells brushes.", "We like to know who we are being polite to. So we are finding out about {you}."],
    "rumour": ["We cannot match {your} army, so we have been talking to {your} barbers.", "A story about {your} ruler has started in the market towns. We heard it was us.", "A quarrel inside {your} walls is worth a thousand soldiers outside them."],
    "sabotage": ["{your} granary stood too near the road. So did we, for one evening.", "Wheels come off carts. Mostly {your} carts, this year."],
    // --- at home
    "home farm": ["More people to the fields. An empty barn makes every other plan silly.", "We are planting. Everything else can wait until it is up.", "The harvest will not see us through, so the {weavers|clerks|singers} have been handed hoes."],
    "home army": ["Our neighbours are sharpening things. So are we.", "More spears. Not to use. That is what everyone says, and we also mean it.", "The Marshal asked for men, and this time nobody laughed."],
    "home mind": ["The border is quiet, so we can afford to sit and think.", "More pupils. A people that only digs will only have holes.", "The full barns have made room for a few people who stare at the sky."],
    "home craft": ["The barns are full, so we are making things to sell.", "Fewer ploughs, more looms. Gold keeps longer than barley.", "Our treasury echoes. The workshops will see to it."],
    "home faith": ["People are uneasy, and the temples are where they say so quietly.", "More priests, for a while. Somebody has to listen to everyone."],
    "home found": ["We are sending families out to start again somewhere greener.", "The city is full. Those with the loudest children have been offered land.", "There was a good spot, and nobody in it. We could not leave it alone."],
    "home build": ["We are building {what} at {city}. It will be late, and it will be there for ever.", "{city} is to have {what}. The masons have stopped smiling, so it must be a proper job.", "Gold is only stone that has not been put anywhere yet. {city} gets {what}."],
    "home law": ["A new law: {law}. Half of us are pleased, and the other half are writing letters.", "We have tried it the old way. Now: {law}.", "{ruler} has proclaimed it ({law}) and gone to bed early."],
    "home unlaw": ["We have ended this law: {law}. It helped, until it did not.", "An old law is gone: {law}. The people who will miss it are not the ones who were shouting."]
  };
  const lacks = (l, mem, kd, bully) => (!mem && /\{memory\}|\{ago\}/.test(l)) || (!kd && l.indexOf("{kindness}") >= 0) || (bully === "" && l.indexOf("{bully}") >= 0); // never point at a memory that is not there
  function speak(S, kind, x, extra) { // -> {text, told}
    const n = x && x.n, nm = n ? bareName(n.name) : "", key = kind + ":" + S.V.civ + ":" + (n ? n.civ : ""), mem = n ? memoryText(n.grievances) : "", kd = n ? memoryText(n.kindness) : "", list = ageFit(LINES[kind].filter((l) => !lacks(l, mem, kd)), S.V), H = A.hash("g" + S.V.civ);
    const base = Object.assign({ memory: mem, ago: n ? agoText(S, n.grievances) : "", kindness: kd, ruler: nameOf(S.V.ruler) || "our ruler", goods: ["salt", "wool", "timber", "fish", "pottery", "cheese", "copper"][H % 7], trades: ["potters", "weavers", "brewers", "shepherds"][H % 4] }, extra || {});
    const line = pickLine(list.length ? list : LINES["hold strength"], key, S.turn), as = (v) => fill(line, Object.assign({}, base, v), A.rng("say:" + key + S.turn));
    return { text: as({ you: "you", your: "your", You: "You" }), told: n ? as({ You: "The " + nm, you: "the " + nm, your: "the " + nm + "'s", memory: memoryText(n.grievances, nm), kindness: memoryText(n.kindness, nm) }).replace("may put down your half", "may put down their half") : as({}) };
  }

  /* ---------------------------------------------------------------- *
   *  Bargaining
   * ---------------------------------------------------------------- */
  const WHY = {
    yes: {
      hunger: ["Bread. Yes. Before you change your minds.", "We will not pretend to think it over. Our stores are nearly bare.", "{ruler} had read as far as the word grain, and said yes."],
      gold: ["The price is fair, and we have counted it.", "Our treasurer smiled. We had to ask what the matter was.", "Gold spends the same whoever sends it. Agreed.", "Done. We expected you to start lower."],
      trust: ["You have never cheated us. Agreed.", "We would have taken less from you, but do not tell our merchants.", "Yes. You make this easy, and we have noticed.", "Our envoys did not even unpack. Yes."],
      kindness: ["{kindness}. So yes.", "We owed you one. {kindness}.", "There was an objection. Then someone old stood up and said: {kindness}."],
      fear: ["We have seen your army. We find your terms very reasonable.", "Yes. We would like it noted that we were smiling.", "You ask politely, with a great many soldiers behind you. We accept."],
      danger: ["With {bully} on our border, we cannot be choosy about friends. Agreed.", "We need somebody at our back, and you are the right size.", "Two of us will be harder to swallow. Yes."],
      kin: ["For family, yes. Your cousin here has already baked something.", "We are related. It would be rude to refuse, and expensive."],
      match: ["A wedding, then. We ask only that nobody makes a speech.", "Good. Our young ones have been writing to each other anyway.", "Yes. Let the grandchildren sort out whose hills they are."],
      trade: ["Open the road. Our merchants have been leaning on the gate all morning.", "Yes. Send the honest merchants first, so that we get used to it.", "Agreed, on one condition: somebody has to teach us that thing with the pickled fish.", "Trade, then. Our grandmothers were already doing it, behind the hill.", "Agreed. We have {goods}, and an unreasonable wish for whatever you have.", "Yes to the carts. We will argue about the tolls later, as friends do."],
      quiet: ["We would both sleep better. Agreed.", "Yes. We had no plans to attack you, and now we have it in writing.", "Signed. We have moved the watchtower chairs so that they face the sunset instead.", "Yes. It is a relief to cross one neighbour off the list.", "Agreed. We will both pretend that we were never worried.", "Peace on that border suits us. There are other borders.", "Agreed. The border guards can take up fishing."],
      weary: ["Yes. Stop now, today, before someone thinks of a reason.", "We accept. The bells are already ringing, and we did not order it.", "Peace. We have more widows than flags."],
      learn: ["Our scholars are standing behind us, breathing. Yes.", "We would have worked it out ourselves. Eventually. Agreed."],
      gift: ["Thank you. We will put it where your envoys can see it.", "A kind thought. We are not sure what we did, but we will try to do it again.", "Accepted. We checked underneath, and there was nothing written there."]
    },
    no: {
      grudge: ["{memory}. Come back when that is mended.", "You ask as if it had not happened: {memory}.", "We could, but our dead would hear of it. {memory}.", "Not from you. Not after this: {memory}.", "You know why. If you do not, that is worse."],
      price: ["It is a good offer, for you.", "We turned it over and could not find our half.", "You are asking for a cow and offering the bell.", "Too dear. We would be paying you to be polite to us."],
      city: ["People live there. We are not in the habit of posting them to foreigners.", "A city is not a coin. Ask for something with fewer people in it.", "Our grandparents are buried there. The answer is no, and it will be no tomorrow."],
      capital: ["You are asking for the chair we are sitting on.", "You may have it when there is nobody left in it to object."],
      tribute: ["We are not so frightened, and you are not so tall.", "We pay tolls, debts and the baker. We do not pay tribute.", "Come and collect it. Bring a warm coat."],
      hostage: ["Our children stay with us. You may have a portrait.", "No. We have met your cooks."],
      trust: ["We do not know you well enough for that. Start with something small.", "It may be honest. We would have to be braver to find out.", "You may mean it. Give us a quiet generation, and ask again.", "Your envoy is charming. We have been charmed before."],
      secret: ["First you would have it, and then you would have it and an army.", "Our scholars say yes. That is why we do not let them answer letters.", "Not that. It is the only thing we know that you do not."],
      already: ["We agreed that already. It is working. Leave it alone.", "Look in your archive, under last time.", "We have that. Two of them would only argue."],
      theirwar: ["You have a war on. We would be marrying the war as well.", "We like you. We do not like your enemies enough to meet them.", "Ask us when you are not on fire."],
      winning: ["Stop now? Our army has only just found the kitchen.", "You may have peace when you have less of everything else.", "We hear you are tired. We are not, yet."],
      atwar: ["We are at war with you. Send peace first, then the rest of the list.", "This came with your arrows. One or the other, please."],
      hungry: ["We have no bread to sell. We have hardly any to look at.", "Sell our grain? Our own people are queueing for it."],
      poor: ["We have not got it. You may come and look in the chest. Bring a candle.", "Our treasury could not buy your envoy's lunch."],
      plans: ["We would rather not promise that. We are being honest, which should worry you.", "A promise not to attack? We would like to keep that drawer open."],
      pride: ["{ruler} read it aloud in your accent, and then burned it.", "We are not in the mood to be done a favour.", "It is the tone. The terms are fine. It is the tone."],
      suspicious: ["Nothing wanted in return? Then what is wrong with it?", "A gift with no string. We looked for the string all night, and we are sending it back."]
    },
    but: {
      gold: ["Bring it to {sum} gold, and we will forget how you opened.", "Nearly. For {sum} gold we stop complaining.", "Our treasurer says no. For {sum} gold our treasurer says very little."],
      grain: ["Pay us in bread. {sum} of grain with it, and it is done.", "Gold is pretty. With {sum} of grain it would be prettier, this year."],
      less: ["We will do most of it. Take out {item}, and we have a treaty.", "Everything but {item}. That stays with us.", "Without {item}, yes. With it, there is nothing to talk about."],
      half: ["Half, and we shake hands today.", "Ask for half of that. We will act as if it hurts.", "We can stretch to half. Our arms are not longer than that."],
      small: ["Too much, too soon. Let us trade first and see who cheats.", "We are not ready for that. A trade road, though, we could manage."]
    }
  };
  const termName = (t) => (t.kind === "treaty" ? { trade: "the trade road", passage: "the right of passage", defence: "the defence pact", nonaggression: "the promise of peace" }[t.treaty] : { city: "the city", tech: "the secret", marriage: "the wedding" }[t.kind]) || "the " + t.kind;
  const terms = (list) => arr(list).filter((t) => t && t.kind), MUTUAL = new Set(["treaty", "peace", "marriage"]);

  // What one term is worth to us, counted in sums worth talking about. sign +1: we receive it, -1: we give it.
  function worth(S, x, t, sign) {
    const C = S.C, V = S.V, near = x.trust, am = Math.max(0, num(t.amount, 0));
    switch (t.kind) {
      case "gold": return sign < 0 && am > S.gold ? [-99, "poor"] : [sign * (am / S.U) * (C.has("greedy") ? 1.25 : 1), sign > 0 ? "gold" : "price"];
      case "grain": { const a = am / S.need, left = S.stock - a, tight = left < 0.25 || S.fed < 1; if (sign < 0) return [-a * (2.2 + (tight ? 9 : 0)) - (left < 0 ? 99 : 0), tight ? "hungry" : "price"]; return [a * (2 + 8 * S.hunger + (S.lean ? 2 : 0)), S.hunger > 0.15 || S.lean ? "hunger" : "gold"]; }
      case "tribute": { const v = (am / S.U) * Math.min(3, num(t.years, 90) / 30) * 0.8; return sign > 0 ? [v, "gold"] : am > S.gold && am > num(V.income, S.U) ? [-99, "poor"] : [-v - 0.55 - (C.has("proud") ? 0.9 : 0) - C.war * 0.4 + (x.ratio < 0.7 ? x.fear * 1.2 : 0), "tribute"]; }
      case "treaty": {
        if (x.treaties.includes(t.treaty)) return [-0.4, "already"];
        if (t.treaty === "trade") return [0.3 + C.mer * 0.6 + (near - 0.4) * 1.3 - x.grudge * 0.5, near < 0.3 ? "trust" : "trade"];
        if (t.treaty === "passage") return [(sign > 0 ? 0.25 : -0.35) + (near - 0.5) * 1.1 - (sign < 0 ? x.fear * 0.5 : 0), "trust"];
        if (t.treaty === "defence") { const w = x.wars.length; return [S.danger * 1.3 - 0.45 + (near - 0.5) * 2 - w * 0.75 + (S.bully && S.bully !== x ? 0.4 : 0) - x.grudge * 0.6, w && near > 0.4 ? "theirwar" : S.danger > 0.45 && near > 0.35 ? "danger" : "trust"]; }
        const want = x.war === null ? desire(S, x) : 0; // a promise not to attack costs something to those who mean to
        return [S.danger * 0.6 + (x.ratio < 1 ? 0.35 : 0.05) + (near - 0.4) * 1.1 - Math.max(0, want - 0.15) * 3, want > 0.35 ? "plans" : near < 0.25 ? "trust" : "quiet"];
      }
      case "marriage": return x.kin ? [-0.1 + (near - 0.5) * 0.6, near > 0.6 ? "kin" : "already"] : [0.15 + (near - 0.42) * 2.2 - x.grudge * 0.7 - (C.has("proud") && x.ratio > 1.6 ? 0.5 : 0) + (x.ratio < 0.8 ? 0.25 : 0), near < 0.42 ? "trust" : "match"];
      case "city": { if (sign > 0) return [3.2, "gold"]; const cap = S.cities.length < 2 || S.cities[0].id === t.city; return [cap ? -30 : -6.5 + (x.war !== null && x.ratio < 0.5 ? 4.2 : 0), cap ? "capital" : "city"]; }
      case "peace": { if (x.war === null) return [0, "quiet"]; const w = weary(S, x); return [w * 2.4 - 0.75, w > 0.32 ? "weary" : "winning"]; }
      case "hostage": return sign > 0 ? [0.5, "quiet"] : [-0.9 - (C.has("proud") ? 0.6 : 0) + x.fear * 0.7, "hostage"];
      case "tech": return sign > 0 ? [0.9 + C.inv * 0.8, "learn"] : [-0.8 - C.inv * 0.5 - (C.has("jealous") || C.has("secretive") ? 0.6 : 0) + (near - 0.5) * 0.8 - (x.ratio < 1.2 ? 0.2 : 0), "secret"];
    }
    return [0, "price"];
  }
  function weary(S, x) { // 0 eager .. 1 desperate to stop
    const long = typeof x.n.warSince === "number" ? clamp((S.turn - x.n.warSince) * 0.12, 0, 0.36) : 0.12;
    return c01((x.ratio < 1 ? (1 - x.ratio) * 0.9 : -(Math.min(2, x.ratio) - 1) * 0.35) + S.hunger * 0.45 + S.unrest * 0.45 + (0.75 - S.unity) * 0.5 + long + (S.wars.length > 1 ? 0.2 : 0) - S.C.war * 0.2 - x.grudge * 0.15 + 0.12);
  }
  // A nation keeps one mood for a whole turn, so nobody can win by asking twice.
  function judge(S, x, give, want) {
    const parts = [], C = S.C; let sum = 0; if (want.reduce((a, t) => a + (t.kind === "gold" ? num(t.amount, 0) : 0), 0) > S.gold) { parts.push([-99, "poor", null]); sum -= 99; }
    for (const t of give) { const [v, k] = worth(S, x, t, 1); parts.push([v, k, t]); sum += v; }
    for (const t of want) { if (MUTUAL.has(t.kind) && give.some((g) => g.kind === t.kind && g.treaty === t.treaty)) continue; let [v, k] = worth(S, x, t, -1); if (!MUTUAL.has(t.kind)) v *= 1.12; parts.push([v, k, t]); sum += v; }
    const asks = want.some((t) => !MUTUAL.has(t.kind)), noise = ((A.hash("mood:" + S.V.civ + ":" + x.civ + ":" + S.turn) % 1000) / 1000 - 0.5) * 0.24;
    const add = (v, k, floor) => { sum += v; if (Math.abs(v) > (floor || 0.05)) parts.push([v, k, null]); };
    add(Math.max(0, x.trust - 0.5) * 0.5, "trust", 0.12); add(-Math.max(0, 0.5 - x.trust) * 0.5, "trust"); add(-x.grudge * 0.55, "grudge", 0.12); add(x.kind * 0.4, "kindness"); if (asks && x.ratio < 0.8) add(x.fear * 0.7, "fear"); if (C.has("proud") && asks) add(-0.25, "pride");
    return { sum: sum + noise + (C.has("soft") ? 0.15 : 0), parts };
  }
  function answer(V, offer, temper) {
    const C = character(temper, V), S = read(V, C, A.rng("look:" + V.civ + ":" + turnOf(V))), from = offer && offer.from, x = S.near.find((n) => n.civ === from), give = terms(offer && offer.give), want = terms(offer && offer.want);
    const mem = x ? memoryText(x.n.grievances) : "", kd = x ? memoryText(x.n.kindness) : "", bully = S.bully && S.bully !== x ? "the " + bareName(S.bully.n.name) : "", base = { memory: mem, kindness: kd, bully, ruler: nameOf(V.ruler) || "our ruler", goods: ["salt", "wool", "timber", "fish", "cheese"][A.hash("g" + V.civ) % 5] };
    const words = (group, key, extra) => say(ageFit(WHY[group][key].filter((l) => !lacks(l, mem, kd, bully)), V), "answer:" + group + key + V.civ + ":" + from, S.turn, Object.assign({}, base, extra));
    const reply = (accept, key) => { const g = accept ? "yes" : "no", alt = { trade: "trust", quiet: "trust", match: "trust", danger: "trust", learn: "secret", gold: "price", weary: "winning", kin: "already", gift: "price", kindness: "trust", hunger: "price", fear: "price" }; let k = WHY[g][key] ? key : accept ? "trust" : alt[key] || "price"; if (k === "kindness" && !kd) k = "trust"; return { accept, reason: words(g, k), because: k }; };
    if (!x) return { accept: false, reason: "We do not know you. Send someone we can look at.", because: "trust" };
    if (!give.length && !want.length) return { accept: false, reason: "Your envoy bowed, and had nothing to say. We liked him.", because: "price" };
    const hasPeace = give.concat(want).some((t) => t.kind === "peace"), last = (list) => list.slice().sort((a, b) => b[0] - a[0])[0];
    if (x.war !== null && !hasPeace) return reply(false, "atwar");
    if (!want.length && give.every((t) => !MUTUAL.has(t.kind))) return C.has("suspicious") && x.trust < 0.3 ? reply(false, "suspicious") : reply(true, give.some((t) => t.kind === "grain") && (S.hunger > 0.1 || S.lean) ? "hunger" : "gift");
    const J = judge(S, x, give, want); if (J.sum >= 0) return reply(true, x.war !== null && !give.some((t) => t.kind === "city") ? "weary" : last(J.parts)[1]);
    const worst = J.parts.slice().sort((a, b) => a[0] - b[0])[0], out = reply(false, worst[1]), key = out.because, ok = (g, w) => (g.length || w.length) && judge(S, x, g, w).sum >= 0.02;
    if (x.trust < 0.12 || (x.grudge > 0.75 && !hasPeace)) return out; // some things are not haggled over
    let c = null; const gap = -J.sum + 0.05, item = worst[2], bread = 2 + 8 * S.hunger + (S.lean ? 2 : 0);
    if (gap < 1.6 && !["trust", "grudge", "city", "capital", "plans", "already", "theirwar", "poor", "hungry"].includes(key)) {
      if ((S.hunger > 0.2 || S.lean) && gap / bread < 0.5) { const am = nice((gap / bread) * S.need * 1.15), g = give.concat({ kind: "grain", amount: am }); if (ok(g, want)) c = { g, w: want, k: "grain", v: { sum: count(am) } }; }
      if (!c && !want.some((t) => t.kind === "gold")) { const am = nice(Math.max(gap * 1.15, 0.3) * S.U + give.reduce((a, t) => a + (t.kind === "gold" ? num(t.amount, 0) : 0), 0)), g = give.filter((t) => t.kind !== "gold").concat({ kind: "gold", amount: am }); if (ok(g, want)) c = { g, w: want, k: "gold", v: { sum: count(am) } }; }
    }
    if (!c && item && want.length > 1 && want.includes(item)) { const w = want.filter((t) => t !== item); if (ok(give, w)) c = { g: give, w, k: "less", v: { item: termName(item) } }; }
    if (!c && want.some((t) => t.amount > 1)) { const w = want.map((t) => (t.amount > 1 ? Object.assign({}, t, { amount: Math.max(1, Math.round(t.amount / 2)) }) : t)); if (ok(give, w)) c = { g: give, w, k: "half", v: {} }; }
    if (!c && (key === "trust" || key === "theirwar") && !x.trade && x.war === null && !want.concat(give).some((t) => t.treaty === "trade")) { const g = [{ kind: "treaty", treaty: "trade" }]; if (ok(g, [])) c = { g, w: [], k: "small", v: {} }; }
    if (c) { out.counter = { give: c.w, want: c.g }; out.reason = words("but", c.k, c.v); out.because = "counter " + c.k; } // seen from our side: we give what you wanted
    return out;
  }

  /* ---------------------------------------------------------------- *
   *  Deciding
   * ---------------------------------------------------------------- */
  function desire(S, x) { // how much we want to attack them, before chance
    const C = S.C, sup = x.target ? { short: 0, fair: 0.1, far: 0.32 }[x.target.supply] || 0 : 0.2, odds = x.target ? { good: 0.12, even: 0, poor: -0.3 }[x.target.odds] || 0 : -0.25;
    const help = S.near.filter((y) => y !== x && y.wars.includes(x.civ) && y.trust > 0.25).reduce((a, y) => a + y.est * 0.7, 0), ratio = (S.power + help) / x.est; x.help = help; x.eff = ratio;
    return 0.25 + C.war * 0.38 + S.crowd * 0.3 + S.hunger * 0.8 + x.grudge * 0.55 + (C.has("greedy") ? 0.08 : 0) + (ratio > 1.7 ? 0.2 : 0) + (x === S.bully && help ? 0.25 : 0) + odds
      - x.trust * 0.85 - x.kind * 0.3 - (x.kin ? 0.18 : 0) - x.fear * 0.3 - (ratio < 1.15 ? (1.15 - ratio) * 0.9 : 0) - sup - S.unrest * 0.45 - (1 - S.unity) * 0.15 - (S.wars.length ? 0.45 : 0) - x.treaties.length * 0.09 - C.mer * (x.trade ? 0.2 : 0.05) - (S.cities.length < 2 ? 0.12 : 0) - (x.border ? 0 : 0.12);
  }
  // Split the people into tenths: food first, then whatever this people cares about. Farmers change slowly.
  function jobsFor(S, w, spare) {
    const f = Math.max(1, S.jobs.farm), per = (S.fed || 1) / f, target = spare + (S.stock < 0.3 ? 0.12 : S.stock > 1.2 ? -0.12 : 0) + (num(S.V.climate && S.V.climate.trend, 0) < -0.06 ? 0.05 : 0);
    let farm = Math.ceil(target / per - 0.15); if (S.hunger > 0.4) farm = Math.max(farm, f + 2); farm = clamp(clamp(farm, f - 1, f + 3), 2, 8);
    const rest = 10 - farm, keys = JOBS.slice(1), tot = keys.reduce((a, k) => a + w[k], 0) || 1, raw = keys.map((k) => (w[k] / tot) * rest), o = { farm }; let left = rest;
    keys.forEach((k, i) => { o[k] = Math.floor(raw[i]); left -= o[k]; });
    keys.map((k, i) => [raw[i] - o[k] + (S.jobs[k] > o[k] ? 0.35 : 0), k]).sort((a, b) => b[0] - a[0]).forEach((p) => { if (left > 0) { o[p[1]]++; left--; } });
    return o;
  }
  const moved = (a, b) => JOBS.reduce((s, k) => s + Math.abs(a[k] - b[k]), 0) / 2;
  const WHATS = { walls: "walls", granary: "a granary", harbour: "a harbour", temple: "a temple", school: "a school", market: "a market", wonder: "something enormous" };
  const cityName = (S, id) => (S.cities.find((c) => c.id === id) || {}).name || "the capital";
  function chooseBuild(S, like) { // like: wishes in order
    const can = arr(S.opt.build), costs = S.opt.cost || {}, work = arr(S.V.building), busy = new Set(work.map((b) => (b && b.what) || b)); if (!S.cities.length || work.length >= S.cities.length) return null;
    for (const w of like) { if (!can.includes(w) || busy.has(w) || num(costs[w], 0) > S.gold) continue; const c = S.cities.find((c) => !arr(c.built).includes(w) && !(w === "harbour" && c.port === false) && !work.some((b) => b && b.city === c.id)); if (c) return { do: "build", city: c.id, what: w }; }
    return null;
  }
  function chooseLaw(S) { if (S.landless) return null; // one change at a time, for a reason in the numbers
    const can = arr(S.opt.laws), on = arr(S.V.laws), cl = S.V.classes || {}, poor = num(cl.poor && cl.poor.mood, 0), court = num(cl.court && cl.court.mood, 0), C = S.C;
    const T = (law, v) => (v ? !on.includes(law) && can.includes(law) : on.includes(law)) ? { do: "law", law, on: v } : null;
    if (S.unrest > 0.5 && poor < -0.2) return T("land reform", true) || T("levy", false) || T("temple tithe", false);
    if (S.danger > 0.65 && S.unrest < 0.45) return T("levy", true); if (S.danger < 0.3 && S.unrest > 0.3 && on.includes("levy")) return T("levy", false);
    if (court < -0.4 && poor > 0.1) return T("old privileges", true); if (S.lean) return T("open gates", false);
    return (C.inv > 0.6 && S.gold > S.U * 2 && T("schools for all", true)) || (C.mer > 0.6 && S.unrest < 0.4 && T("free guilds", true)) || (C.dev > 0.6 && S.unrest < 0.35 && T("temple tithe", true)) || (S.fed > 1.25 && S.unrest < 0.35 && T("open gates", true)) || null;
  }
  const TREATY = (t) => ({ kind: "treaty", treaty: t }), GOLD = (n) => ({ kind: "gold", amount: nice(n) }), PAY = (S, n) => ({ kind: "gold", amount: Math.max(1, Math.min(nice(n), Math.floor(S.gold))) }); // never promise more than the chest holds
  const rngFor = (V, tag) => A.rng(tag + ":" + V.civ + ":" + turnOf(V) + ":" + V.name);
  const forMe = (V) => arr(V.offers).filter((o) => o && o.from !== V.civ && (o.to === undefined || o.to === V.civ));
  const MAX = 11;

  function decide(V, temper, r) {
    r = r && r.chance ? r : rngFor(V, "decide"); const C = character(temper, V), S = read(V, C, r), orders = [], reasons = [], near = S.near, the = (x) => "the " + bareName(x.n.name);
    const because = (kind, x, extra, i) => { const s = speak(S, kind, x, extra); reasons.push({ about: x ? x.civ : kind.replace(/^home /, ""), kind, text: s.text, told: s.told, order: i === undefined ? null : i }); if (i !== undefined && x) { orders[i].told = s.told; if (orders[i].do === "offer" || orders[i].terms) orders[i].text = s.text; } return s; };
    let purse = num(V.gold, 0); const bill = (o) => (o.do === "build" ? num(S.opt.cost && S.opt.cost[o.what], 0) : o.do === "gift" ? o.gold : o.do === "scheme" ? num(S.opt.cost && S.opt.cost.scheme, 0) : 0) + arr(o.give).concat(arr(o.terms && o.terms.give)).reduce((a, t) => a + (t.kind === "gold" ? num(t.amount, 0) : 0), 0);
    const add = (o, kind, x, extra) => { const b = bill(o); if (b > purse) return null; purse -= b; orders.push(o); return kind ? because(kind, x, extra, orders.length - 1) : null; };

    // 1. Letters on the table
    for (const o of forMe(V).slice(0, 4)) { const a = answer(V, o, temper), nm = bareName((near.find((x) => x.civ === o.from) || { n: {} }).n.name), i = orders.length; orders.push({ do: "answer", offer: o.id, accept: a.accept, told: a.reason }); reasons.push({ about: o.from, kind: "answer", text: a.reason, told: "To the " + nm + ": “" + a.reason + "”", order: i }); if (a.counter && i < 4) orders.push({ do: "offer", to: o.from, give: a.counter.give, want: a.counter.want, text: a.reason }); }

    // 2. Wars we are in
    for (const x of S.wars) {
      const w = weary(S, x) + r.range(-0.12, 0.12), can = x.target && x.target.odds !== "poor" && x.target.supply !== "far" && S.stock > 0.15 && S.hunger < 0.5; x.busy = true;
      if (w > 0.42) { const losing = x.ratio < 0.75; add({ do: "stance", war: x.war, stance: "peace", terms: { give: losing && S.gold > S.U ? [PAY(S, S.U * (1.5 - x.ratio))] : [], want: x.ratio > 1.5 && r.chance(0.5) ? [GOLD(S.U * 0.6)] : [] } }, losing ? "peace losing" : x.ratio > 1.4 ? "peace won" : "peace tired", x); }
      else if (x.ratio > 1.2 && can) add({ do: "stance", war: x.war, stance: "siege" }, "press", x);
      else if (x.ratio > 0.8 || S.hunger > 0.4) add({ do: "stance", war: x.war, stance: "raid" }, "raid on", x);
      else add({ do: "stance", war: x.war, stance: "hold" }, "dig in", x);
      if (S.schemes && w > 0.2 && w <= 0.42 && x.ratio < 0.9 && r.chance(0.2)) add({ do: "scheme", to: x.civ, kind: "sabotage" }, "sabotage", x);
    }

    // 3. A friend is under attack
    for (const f of near) if (f.ally && f.war === null) for (const e of f.wars) {
      const x = near.find((y) => y.civ === e); if (!x || x.war !== null || x.ally || x.busy || !x.target) continue;
      const will = f.trust * 0.8 + C.dev * 0.15 + C.war * 0.2 - x.fear * 0.4 - x.trust * 0.4 - (S.wars.length ? 0.4 : 0) - S.hunger * 0.3 - (C.has("forgetful") ? 0.2 : 0) + r.range(-0.12, 0.12);
      if (will > 0.28 && (S.power + f.est) / x.est > 0.55) { const siege = x.ratio > 1.1 && !!x.target; x.busy = true; const old = x.treaties.find((t) => t === "nonaggression"); add(old ? { do: "break", to: x.civ, treaty: old } : Object.assign({ do: "war", to: x.civ, stance: siege ? "siege" : "raid" }, siege ? { city: x.target.city } : {}), "war ally", x, { friend: the(f) }); S.wars.push(x); }
    }

    // 4. A war of our own?
    const bold = 0.05 + C.war * 0.14 + (["rash", "proud", "greedy", "vain", "harsh"].includes(C.flaw) ? 0.1 : 0) - (["timid", "soft", "idle", "dreamy"].includes(C.flaw) ? 0.08 : 0), restless = !S.wars.length && S.cities.length > 1 && S.unrest < 0.45 && S.hunger < 0.3 && r.chance(bold); // now and then a ruler simply wants to be remembered
    let best = null; for (const x of near) if (!x.busy && x.war === null) { x.want = desire(S, x) + r.range(-0.13, 0.13) + (restless && !x.ally && x.eff > 1.2 ? 0.34 : 0); if (!best || x.want > best.want) best = x; }
    if (best && best.want > 0.36 && best.target) {
      const x = best, sore = x.grudge > 0.25 && memoryText(x.n.grievances), friend = near.find((y) => y !== x && y.wars.includes(x.civ)), cause = x === S.bully && friend ? "gang" : S.hunger > 0.3 ? "hunger" : sore ? "grudge" : x.eff > 2 ? "weak" : S.crowd > 0.4 ? "land" : "ambition";
      const bound = x.treaties.find((t) => t === "nonaggression" || t === "defence") || (x.trade && x.trust > 0.35 ? "trade" : null); x.busy = true;
      if (bound) add({ do: "break", to: x.civ, treaty: bound }, cause === "hunger" ? "break need" : sore ? "break grudge" : "break ambition", x); // fair warning: the war itself needs another turn
      else add({ do: "war", to: x.civ, city: x.target.city, stance: x.eff > 1.35 && x.target.supply !== "far" && x.target.odds !== "poor" && S.stock > 0.2 ? "siege" : "raid" }, "war " + cause, x, friend ? { friend: the(friend) } : null);
    } else if (best && best.want > -0.22 && C.war + S.hunger + best.grudge > 0.42 && (S.turn + best.civ) % 2 === 0) { // tempted, and thought better of it: say why
      const x = best, p = [[(1.15 - x.ratio) * 1.1, "hold strength"], [x.target && x.target.supply === "far" ? 0.4 : 0, "hold supply"], [x.trust * 0.6 + x.kind * 0.3, "hold trust"], [x.kin ? 0.45 : 0, "hold kin"], [S.unrest * 0.7, "hold home"], [S.wars.length ? 0.6 : 0, "hold wars"]].sort((a, b) => b[0] - a[0])[0];
      if (p[0] > 0.12) because(p[1], x);
    }

    // 5. Envoys: at most two, and not to the same court every turn
    let letters = 0; const mail = (x, give, want, kind, extra) => { if (letters >= 2 || x.busy) return false; letters++; x.busy = true; const o = { do: "offer", to: x.civ, give, want }; return !!add(o, kind, x, extra); };
    const due = (x, k) => (S.turn + A.hash(V.civ + "/" + x.civ + k)) % 3 === 0, open = near.filter((x) => !x.busy && !arr(V.offers).some((o) => o && (o.from === x.civ || o.to === x.civ))), warm = open.slice().sort((a, b) => b.trust - a.trust || a.civ - b.civ);
    if (S.hunger > 0.18 || S.lean) for (const x of warm) if (x.trust > 0.25 && S.gold > S.U * 0.5 && mail(x, [PAY(S, Math.min(S.gold * 0.6, S.U * (0.7 + S.hunger)))], [{ kind: "grain", amount: nice(S.need * (0.15 + 0.3 * S.hunger)) }], "offer grain")) break;
    if (S.bully) for (const x of warm) if (x !== S.bully && !x.ally && x.trust > 0.33 && (due(x, "d") || x.wars.includes(S.bully.civ)) && mail(x, [TREATY("defence")], [], "offer defence", { bully: the(S.bully) })) break;
    for (const x of open) {
      if (x.busy) continue;
      if (x.ratio < 0.45 && x.trust < 0.3 && x.fear > 0.55 && S.gold > S.U && due(x, "t") && !C.has("proud")) mail(x, [{ kind: "tribute", amount: nice(S.U * 0.35), years: 90 }, TREATY("nonaggression")], [], "offer tribute give");
      else if (x.ratio > 2 && x.trust < 0.6 && !x.ally && !x.kin && C.war + C.mer > 0.95 && !S.wars.length && due(x, "x")) mail(x, [TREATY("nonaggression")], [{ kind: "tribute", amount: nice(S.U * 0.4), years: 90 }], "offer tribute take");
      else if (x.ratio < 0.8 && !x.pact && !x.ally && x.border && x.fear > 0.42 && x.trust > 0.15 && due(x, "n")) mail(x, [TREATY("nonaggression")], [], "offer nap");
      else if (!x.trade && x.trust > 0.36 - C.mer * 0.1 && due(x, "r")) mail(x, [TREATY("trade")], [], "offer trade");
      else if (!x.kin && x.trust > 0.62 && due(x, "m")) mail(x, [{ kind: "marriage" }], [], "offer marriage");
      else if (!x.ally && x.trust > 0.78 && x.kin && due(x, "f")) mail(x, [TREATY("defence")], [], "offer friend defence");
      else if (C.inv > 0.6 && num(x.n.tech, 99) < num(V.tech, 0) && x.trust > 0.55 && x.trade && S.gold < S.U * 2 && (S.turn + A.hash(V.civ + "/" + x.civ)) % 7 === 0) mail(x, [{ kind: "tech" }], [GOLD(S.U * 1.1)], "offer tech");
    }

    // 6. Home comes before gossip
    home(S, r, add);

    // 7. Small politics
    for (const x of near) {
      if (x.war !== null) continue; const old = arr(x.n.grievances).length && arr(x.n.grievances).every((g) => S.year - num(g.year, S.year) > 150), p = x.trust - x.grudge * 0.3 + x.kind * 0.2 - (x === S.bully ? 0.1 : 0) - (x.want > 0.3 ? 0.15 : 0) - (x.border && !x.ally && !x.kin ? S.crowd * 0.22 : 0), st = p > 0.62 ? "friendly" : p > 0.34 || (old && p > 0.22) ? "neutral" : p > 0.17 ? "cold" : "rival";
      if (x.n.policy === st || (x.n.policy === undefined && st === "neutral")) continue; const news = !reasons.some((q) => q.about === x.civ), up = { rival: 0, cold: 1 }[x.n.policy] !== undefined;
      add({ do: "policy", to: x.civ, stance: st }, !news ? null : st === "friendly" ? "warm" : st === "neutral" ? (old && up ? "forgive" : null) : st === "cold" ? "cool" : "rival", x);
    }
    const feared = near.find((x) => !x.busy && x.fear > 0.6 && x.ratio < 0.6 && x.war === null), dear = near.find((x) => !x.busy && x.kind > 0.2 && x.trust > 0.6 && x.war === null);
    if (feared && S.gold > S.U * 1.5 && r.chance(0.3) && !C.has("proud")) add({ do: "gift", to: feared.civ, gold: nice(S.gold * 0.2) }, "gift fear", feared); else if (dear && S.gold > S.U * 2.2 && r.chance(0.2)) add({ do: "gift", to: dear.civ, gold: nice(S.gold * 0.12) }, "gift friend", dear);
    const dark = near.find((x) => !x.ally && x.sure < 0.5 && x.trust < 0.5 && x.fear > 0.3), foe = near.find((x) => x.trust < 0.2 && x.war === null && x.ratio < 1);
    if (!S.schemes) { /* no money for secrets */ } else if (dark && r.chance(0.3)) add({ do: "scheme", to: dark.civ, kind: "spy" }, "spy", dark); else if (foe && (C.mer > 0.6 || C.has("secretive")) && r.chance(0.25)) add({ do: "scheme", to: foe.civ, kind: "rumour" }, "rumour", foe);
    return { orders: orders.slice(0, MAX), reasons: reasons.filter((q) => q.order === null || q.order < MAX) };
  }
  // What to study: every invention says what it changes; a nation wants what it lacks, and what its nature likes.
  function chooseStudy(S) {
    const C = S.C, list = arr(S.opt.study).filter((q) => q && q.key); if (!list.length) return null; const fear = S.danger + (S.wars.length ? 0.5 : 0), dry = num(S.V.climate && S.V.climate.trend, 0) < -0.06 ? 0.4 : 0, poor = S.gold < S.U ? 0.6 : 0;
    const W = { harvest: 0.7 + S.hunger * 3 + dry, store: 0.4 + S.hunger * 1.5 + dry * 2, craft: 0.5 + C.mer * 0.7 + poor, trade: 0.4 + C.mer + poor, army: 0.2 + C.war * 0.7 + fear, siege: C.war * 0.8 + (S.wars.length ? 0.5 : 0), wall: 0.2 + fear * 1.2, sea: 0.2 + C.sea, move: 0.3 + C.sea * 0.4 + C.war * 0.3, supply: 0.2 + C.war * 0.4 + fear * 0.4, learning: 0.5 + C.inv * 1.2, unity: 0.3 + C.dev * 0.5 + (1 - S.unity) * 0.6, health: 0.6 + num(S.V.sick, 0) * 2, faith: 0.2 + C.dev * 0.8, crowd: 0.3 + S.crowd, pay: -0.5, unrest: -(0.03 + S.unrest * 0.08), forest: 0.02, smoke: -0.02 };
    const score = (q) => { let v = 0; for (const k in q.gives || {}) v += (W[k] || 0) * num(q.gives[k], 0) * (k === "unrest" || k === "forest" || k === "smoke" ? 1 : 10); return v - 0.12 * num(q.cost, 0) / Math.max(1, num(list[0].cost, 1)) + (q.key === S.V.study ? 0.5 : 0); }, best = list.slice().sort((a, b) => score(b) - score(a) || (a.key < b.key ? -1 : 1))[0]; // finishing things counts for something
    return best.key === S.V.study ? null : { do: "study", key: best.key };
  }
  // How to drill: look at what the most worrying neighbour fields, and practise what beats it.
  function armOf(key) {
    const u = arr(A.Ages && A.Ages.UNITS).find((x) => x.key === key), k = String(key || "").toLowerCase(), at = u && (u.at || u.arm || (u.land ? "land" : u.sea ? "sea" : u.air ? "air" : ""));
    if (at === "sea" || /ship|galley|fleet|frigate|sail|submarine|boat|carrier/.test(k)) return "sea"; if (at === "air" || at === "orbit" || /plane|air|bomber|drone|orbit|satellite/.test(k)) return "air";
    return /horse|rider|cavalry|chariot|lancer|knight|hussar|camel|tank/.test(k) ? "horse" : /ram|catapult|trebuchet|cannon|artillery|siege|engine|mortar|gun(?!ner)/.test(k) ? "engine" : /bow|archer|sling|musket|rifle|shot|arbalest|gunner/.test(k) ? "shot" : "foot";
  }
  const BEATS = { horse: "foot", foot: "shot", shot: "horse", engine: "horse", sea: "sea", air: "air" }; // pikes stop riders, arrows thin out a line, riders catch archers and guns
  function chooseDrill(S) {
    if (!arr(S.V.force).length || !S.army) return null; const mine = new Set(S.V.force.filter((f) => num(f.share, 0) > 0.03).map((f) => armOf(f.unit))), worry = S.near.filter((x) => arr(x.n.force).length && !x.ally && (x.war !== null || (1 - x.trust) * (1.3 - x.ratio * 0.5) > 0.4)).sort((a, b) => (b.war !== null) - (a.war !== null) || (1 - b.trust) / b.ratio - (1 - a.trust) / a.ratio || a.civ - b.civ)[0]; let arm = null, x = null;
    if (worry) { const sum = {}; for (const f of worry.n.force) { const k = armOf(f.unit); sum[k] = (sum[k] || 0) + num(f.share, 0) * (k === "foot" ? 0.6 : 1); } const top = Object.keys(sum).sort((a, b) => sum[b] - sum[a] || (a < b ? -1 : 1))[0]; if (mine.has(BEATS[top])) { arm = BEATS[top]; x = worry; } else if (worry.war !== null && worry.ratio > 1.3 && mine.has("engine")) { arm = "engine"; x = worry; } }
    if (!arm) arm = S.C.sea > 0.6 && mine.has("sea") ? "sea" : S.C.war > 0.6 && mine.has("horse") ? "horse" : null; if (!arm || arm === S.V.drill) return null;
    const o = { do: "drill", arm }; Object.defineProperty(o, "_foe", { value: x, enumerable: false }); return o;
  }
  function home(S, r, add) {
    const C = S.C, idle = C.has("idle") && r.chance(0.4), w = { craft: 1 + C.mer * 1.6 + (S.gold < S.U ? 0.7 : 0), army: 0.5 + C.war * 1.2 + S.danger * 2.2 + (S.wars.length ? 1.2 : 0), mind: 0.4 + C.inv * 1.8 * (1 - S.danger * 0.6), faith: 0.3 + C.dev * 1.5 + S.unrest * 1.2 + Math.max(0, 0.5 - S.unity) * 3 };
    const j = jobsFor(S, w, 1.06); if (moved(j, S.jobs) >= 1 && !idle) { let top = "farm"; for (const k of JOBS) if (j[k] - S.jobs[k] > j[top] - S.jobs[top]) top = k; add({ do: "jobs", jobs: j }, "home " + top); }
    if (S.found.length && S.hunger < 0.35 && S.unrest < 0.6 && !idle && r.chance(S.unity < 0.35 ? 0.15 : 0.7)) add({ do: "found", cell: S.found[0] }, "home found");
    const like = [S.lean ? "granary" : null, S.danger > 0.5 ? "walls" : null, C.mer > 0.6 ? "market" : null, C.sea > 0.6 ? "harbour" : null, C.dev > 0.6 || S.unrest > 0.5 ? "temple" : null, C.inv > 0.6 ? "school" : null, "granary", "walls", "market", "harbour", "school", "temple", S.gold > S.U * 4 || C.has("vain") ? "wonder" : null].filter(Boolean), b = S.gold > S.U * 0.8 && !idle ? chooseBuild(S, like) : null;
    if (b) add(b, "home build", null, { what: WHATS[b.what], city: cityName(S, b.city) });
    const l = !idle && r.chance(0.6) ? chooseLaw(S) : null; if (l) add(l, l.on ? "home law" : "home unlaw", null, { law: l.law });
    const h = heirPick(S.V, C); if (h) add(h); const st = idle ? null : chooseStudy(S), dr = chooseDrill(S);
    if (st) { const q = arr(S.opt.study).find((z) => z.key === st.key); add(st, "home study", null, { idea: String(q.name || q.key).toLowerCase() }); } if (dr) { if (dr._foe) add(dr, "drill", dr._foe, { arm: ARM[dr.arm] }); else add(dr); }
  }
  const ARM = { foot: "the long pikes", horse: "the riders", shot: "the archers and shooters", engine: "the siege engines", sea: "the crews", air: "the pilots" };
  function heirPick(V, C) { const hs = arr(V.heirs), age = V.ruler && V.ruler.born !== undefined ? V.year - V.ruler.born : 0; if (hs.length < 2 || age < 45) return null; const v = (h) => { const s = h.skills || {}; return num(s.war, 0) * (0.5 + C.war) + num(s.talk, 0) * (0.5 + C.mer) + num(s.build, 0) * 0.8 + num(s.learn, 0) * (0.5 + C.inv) + (h.eldest ? 4 : 0); }; const h = hs.slice().sort((a, b) => v(b) - v(a))[0]; return h.id === V.heir ? null : { do: "heir", id: h.id }; }

  /* ---------------------------------------------------------------- *
   *  The regent, and bots that play the player's side in balance tests
   * ---------------------------------------------------------------- */
  const SAFE = new Set(["policy", "build", "found", "gift", "heir", "law", "offer", "study", "drill"]), bigTerm = (t) => ["city", "tribute", "hostage", "tech", "marriage"].includes(t.kind) || t.treaty === "defence";
  function answerAll(V, temper, orders, careful) { // a careful regent leaves big questions on the desk
    for (const o of forMe(V)) { const a = answer(V, o, temper), big = arr(o.want).some(bigTerm) || arr(o.give).some((t) => t.kind === "marriage" || t.treaty === "defence"); if (careful && big && a.accept) continue; orders.push({ do: "answer", offer: o.id, accept: a.accept }); }
  }
  // standing = {jobs?, policy?: {civ: stance}, orders?: [Order]}
  function regent(V, standing) {
    standing = Array.isArray(standing) ? { orders: standing } : standing || {}; const C = character(V.temper, V), S = read(V, C, null), orders = [], given = arr(standing.orders).filter(Boolean), known = new Set(S.near.map((x) => x.civ)); answerAll(V, V.temper, orders, true);
    for (const x of S.wars) orders.push(weary(S, x) > 0.4 ? { do: "stance", war: x.war, stance: "peace", terms: { give: S.gold > S.U && x.ratio < 0.8 ? [PAY(S, Math.min(S.gold * 0.5, S.U))] : [], want: [] } } : { do: "stance", war: x.war, stance: "hold" });
    const fits = (o) => (o.to === undefined || known.has(o.to)) && (o.do !== "found" || S.found.includes(o.cell)) && (o.do !== "build" || (S.cities.some((c) => c.id === o.city) && arr(S.opt.build).includes(o.what))) && (o.do !== "study" || o.key === null || arr(S.opt.study).some((q) => q.key === o.key)) && (o.do !== "heir" || arr(V.heirs).some((h) => h.id === o.id)); // old wishes may be out of date
    for (const o of given) if (SAFE.has(o.do) && fits(o) && !(o.do === "offer" && arr(o.give).some(bigTerm)) && !(o.do === "policy" && o.stance === "rival") && !(o.do === "gift" && o.gold > S.gold * 0.25)) orders.push(o);
    if (standing.policy) for (const x of S.near) { const st = standing.policy[x.civ]; if (st && st !== "rival" && st !== x.n.policy) orders.push({ do: "policy", to: x.civ, stance: st }); }
    // At home the regent keeps things going: food first, then gold, then everything else. Your own division of work is kept as far as that allows.
    const want = standing.jobs || (given.find((o) => o.do === "jobs") || {}).jobs, broke = S.gold < S.U * 0.6 && num(V.income, 1) < S.U * 0.5, w = { craft: 1.1 + (broke ? 1.2 : 0) + C.mer * 0.5, army: 0.7 + S.danger * 1.6 + (S.wars.length ? 1 : 0), mind: 0.8 + C.inv * 0.5, faith: 0.5 + C.dev * 0.4 + S.unrest * 1.2 + Math.max(0, 0.65 - S.unity) * 4 };
    let j = {}; for (const k of JOBS) j[k] = num((want || S.jobs)[k], 0); if (JOBS.reduce((a, k) => a + j[k], 0) !== 10 || JOBS.some((k) => j[k] < 0)) j = null; if (!want || !j) { j = jobsFor(S, w, 1.12); if (moved(j, S.jobs) < 2 && j.craft <= S.jobs.craft && j.faith <= S.jobs.faith && S.hunger < 0.05 && !S.lean) j = Object.assign({}, S.jobs); } // no fidgeting
    const take = (to) => { const from = ["mind", "faith", "army", "craft", "farm"].filter((k) => k !== to && j[k] > ({ craft: 1, army: S.danger > 0.5 ? 1 : 0, farm: 5 }[k] || 0)).sort((a, b) => (a === "farm") - (b === "farm") || j[b] - j[a])[0]; if (from) { j[from]--; j[to]++; } };
    if (want) { if (S.hunger > 0.05 || S.lean) take("farm"); if (S.hunger > 0.3) take("farm"); if (broke && S.hunger < 0.3) take("craft"); }
    if (j.craft < 1) take("craft"); if ((S.wars.length || S.danger > 0.7) && j.army < 2) take("army"); if (moved(j, S.jobs) >= 1) orders.push({ do: "jobs", jobs: j });
    if (!given.some((o) => o.do === "found") && S.found.length && S.hunger < 0.15 && S.stock > 0.25 && S.unrest < 0.4 && S.unity > 0.4 && (S.cities.length < 2 || S.turn % 2 === 0)) orders.push({ do: "found", cell: S.found[0] });
    if (!given.some((o) => o.do === "build")) { const b = chooseBuild(S, (S.lean || S.stock < 0.4 ? ["granary"] : S.danger > 0.5 ? ["walls"] : []).concat(S.unrest > 0.45 ? ["temple"] : [], ["granary", "market", "harbour", "school", "temple", "walls"])), price = b ? num(S.opt.cost && S.opt.cost[b.what], S.U) : 0; if (b && S.gold >= price * 1.25) orders.push(b); }
    if (!given.some((o) => o.do === "offer")) { const x = by(S, (y) => y.war === null && !y.trade && y.trust > 0.35 && !forMe(V).some((o) => o.from === y.civ), (y) => y.trust); if (x && S.turn % 2 === 0) orders.push({ do: "offer", to: x.civ, give: [TREATY("trade")], want: [] }); } // roads, never alliances
    const st = chooseStudy(S), dr = chooseDrill(S); if (st && !given.some((o) => o.do === "study")) orders.push(st); if (dr && !given.some((o) => o.do === "drill")) orders.push(dr);
    return { orders: orders.slice(0, MAX) };
  }
  function style(temper, w, spare, like, extra) {
    return function (V, r) {
      r = r && r.chance ? r : rngFor(V, "bot"); const C = character(temper, V), S = read(V, C, r), orders = [], fierce = temper === "warlike"; answerAll(V, temper, orders, false);
      for (const x of S.wars) { const siege = x.ratio > 1.2 && x.target && x.target.odds !== "poor" && x.target.supply !== "far" && S.stock > 0.15; orders.push(weary(S, x) > (fierce ? 0.5 : 0.3) ? { do: "stance", war: x.war, stance: "peace", terms: { give: x.ratio < 0.7 && S.gold > S.U ? [PAY(S, S.U)] : [], want: [] } } : { do: "stance", war: x.war, stance: fierce && siege ? "siege" : fierce && x.ratio > 0.8 ? "raid" : "hold" }); }
      const ww = Object.assign({}, w); ww.army += S.danger * 2 + (S.wars.length ? 1.5 : 0); ww.faith += S.unrest * 1.5 + Math.max(0, 0.5 - S.unity) * 3; const j = jobsFor(S, ww, spare); if (moved(j, S.jobs) >= 1) orders.push({ do: "jobs", jobs: j });
      if (S.found.length && S.hunger < 0.4 && S.unrest < 0.65 && (S.cities.length < 3 || (S.unity > 0.4 && S.turn % 2 === 0))) orders.push({ do: "found", cell: S.found[0] });
      const b = S.gold > S.U * 0.6 ? chooseBuild(S, (S.lean ? ["granary"] : S.danger > 0.55 ? ["walls"] : []).concat(like)) : null; if (b) orders.push(b);
      if (extra) extra(S, orders); const st = chooseStudy(S), dr = chooseDrill(S); if (st) orders.push(st); if (dr) orders.push(dr); const l = S.turn % 3 === 0 ? chooseLaw(S) : null; if (l) orders.push(l); const h = heirPick(V, C); if (h) orders.push(h);
      return { orders: orders.slice(0, MAX) };
    };
  }
  const courtesy = (many) => (S, orders) => {
    const free = S.near.filter((x) => x.war === null && !forMe(S.V).some((o) => o.from === x.civ)).sort((a, b) => b.trust - a.trust || a.civ - b.civ); let k = 0;
    if (S.hunger > 0.15 && S.gold > S.U * 0.5 && free[0]) { orders.push({ do: "offer", to: free[0].civ, give: [PAY(S, Math.min(S.gold * 0.5, S.U))], want: [{ kind: "grain", amount: nice(S.need * 0.25) }] }); return; }
    for (const x of free) { if (k >= many) break; const t = !x.trade ? "trade" : !x.pact && x.trust > 0.4 ? "nonaggression" : !x.ally && x.trust > 0.7 ? "defence" : null, give = t ? TREATY(t) : !x.kin && x.trust > 0.6 ? { kind: "marriage" } : null; if (give) { orders.push({ do: "offer", to: x.civ, give: [give], want: [] }); k++; } }
  };
  const styles = {
    farmer: style("devout", { craft: 1.2, army: 1, mind: 0.7, faith: 0.8 }, 1.15, ["granary", "walls", "market", "temple"], courtesy(1)),
    trader: style("mercantile", { craft: 2.6, army: 0.9, mind: 0.8, faith: 0.4 }, 1.05, ["market", "harbour", "granary", "walls", "school"], (S, orders) => { courtesy(2)(S, orders); const x = S.near.filter((y) => y.war === null && y.trust < 0.6 && y.fear > 0.3).sort((a, b) => b.fear - a.fear)[0]; if (x && S.gold > S.U * 2) orders.push({ do: "gift", to: x.civ, gold: nice(S.gold * 0.15) }); }),
    conqueror: style("warlike", { craft: 1.2, army: 2.6, mind: 0.4, faith: 0.4 }, 1.08, ["walls", "granary", "market"], (S, orders) => { if (S.wars.length || S.hunger > 0.5 || S.unrest > 0.5 || S.unity < 0.32) return; const x = S.near.filter((y) => y.target && y.target.odds !== "poor" && y.ratio > 1.15).sort((a, b) => b.ratio - a.ratio)[0]; if (!x) return; const t = x.treaties.find((k) => k === "nonaggression" || k === "defence"); orders.push(t ? { do: "break", to: x.civ, treaty: t } : { do: "war", to: x.civ, city: x.target.city, stance: x.ratio > 1.35 && x.target.supply !== "far" ? "siege" : "raid" }); }),
    scholar: style("inventive", { craft: 1.2, army: 0.9, mind: 2.6, faith: 0.4 }, 1.06, ["school", "granary", "walls", "market"], courtesy(1)),
    zealot: style("devout", { craft: 0.8, army: 1.4, mind: 0.4, faith: 2.6 }, 1.06, ["temple", "walls", "granary", "wonder"], (S, orders) => { const x = S.near.find((y) => y.war === null && y.trust < 0.3 && y.target && y.target.odds !== "poor" && y.ratio > 1.5 && !y.treaties.length); if (x && !S.wars.length && S.hunger < 0.2 && S.unrest < 0.4) orders.push({ do: "war", to: x.civ, city: x.target.city, stance: "raid" }); else courtesy(1)(S, orders); }),
    passive: function (V) { const C = character("devout", V), S = read(V, C, null), orders = []; answerAll(V, "devout", orders, false); orders.push({ do: "jobs", jobs: jobsFor(S, { craft: 1, army: 1, mind: 1, faith: 1 }, 1.03) }); for (const x of S.wars) orders.push({ do: "stance", war: x.war, stance: "hold" }); return { orders }; }
  };

  /* ---------------------------------------------------------------- *
   *  Counsel. Five people in one room:
   *  Steward: counts everything, sleeps badly, dislikes surprises.   Marshal: short sentences, sore knee, honest.
   *  Chancellor: silk and gossip, never says a thing straight.       Priest: gentle voice, awkward questions.
   *  Scholar: excited, wanders off, comes back with the point.
   *  A topic = [key, urge(S) 0..1, orders(S) or null, lines, vars(S)?, what it argues for (others may object)]
   * ---------------------------------------------------------------- */
  const shift = (S, to, k, from) => { // move k tenths to one kind of work, from the least missed
    const j = Object.assign({}, S.jobs); if (JOBS.reduce((a, q) => a + j[q], 0) !== 10) return null; let did = 0;
    for (let i = 0; i < k; i++) { const order = (from ? [from] : ["craft", "mind", "faith", "army", "farm"]).filter((q) => q !== to && j[q] > (q === "farm" ? 3 : 0)).sort((a, b) => (a === "farm" ? 0 : j[b]) - (b === "farm" ? 0 : j[a]) || 0), q = order.sort((a, b) => (a === "farm") - (b === "farm") || j[b] - j[a])[0]; if (!q) break; j[q]--; j[to]++; did++; }
    return did ? [{ do: "jobs", jobs: j }] : null;
  };
  const one = (o) => (o ? [o] : null), by = (S, f, g) => S.near.filter(f).sort((a, b) => g(b) - g(a) || a.civ - b.civ)[0] || null;
  const ore = (S) => (arr(S.V.resources).find((q) => q && q.used === false && ["copper", "iron", "coal"].includes(q.key)) || {}).key || "";
  const hint = {
    threat: (S) => by(S, (x) => !x.ally && x.war === null && x.ratio < 1.1, (x) => (1 - x.trust) * (1.4 - x.ratio)), prey: (S) => by(S, (x) => x.war === null && x.target && x.target.odds !== "poor" && x.ratio > 1.35 && x.trust < 0.65 && !x.ally && !x.kin, (x) => x.ratio - x.trust * 2),
    foe: (S) => S.wars.slice().sort((a, b) => a.ratio - b.ratio)[0] || null, friend: (S) => by(S, (x) => x.war === null && x.trust > 0.4, (x) => x.trust), sore: (S) => by(S, (x) => x.war === null && x.grudge > 0.15 && x.trust < 0.5 && memoryText(x.n.grievances), (x) => x.grudge),
    chill: (S) => by(S, (x) => x.war === null && !x.ally && (x.n.theirPolicy === "cold" || x.n.theirPolicy === "rival"), (x) => x.fear),
    trade: (S) => by(S, (x) => x.war === null && !x.trade && x.trust > 0.28, (x) => x.trust), wed: (S) => by(S, (x) => x.war === null && !x.kin && x.trust > 0.55, (x) => x.trust), pact: (S) => by(S, (x) => x.war === null && !x.ally && x !== S.bully && x.trust > 0.4 && !!S.bully, (x) => x.trust),
    nap: (S) => by(S, (x) => x.war === null && !x.pact && !x.ally && x.ratio < 1 && x.trust > 0.2, (x) => x.fear), dark: (S) => by(S, (x) => S.schemes && x.war === null && !x.ally && (x.sure < 0.5 || x.n.theirPolicy === "cold" || x.n.theirPolicy === "rival"), (x) => x.fear - x.trust), attacked: (S) => { for (const f of S.near) if (f.ally) for (const e of f.wars) { const x = S.near.find((y) => y.civ === e); if (x && x.war === null && !x.ally && x.target) return { f, x }; } return null; }
  };
  const vs = (x) => (x ? { n: "the " + bareName(x.n.name), N: bareName(x.n.name), r: nameOf(x.n.ruler) || "their ruler", memory: memoryText(x.n.grievances, bareName(x.n.name)), size: x.ratio < 0.4 ? "three times our army, or near it" : x.ratio < 0.7 ? "half as many soldiers again as we have, at least" : x.ratio < 1.1 ? "about as many soldiers as we have" : "fewer soldiers than we have" } : {});
  const cls = (S, k) => num(S.V.classes && S.V.classes[k] && S.V.classes[k].mood, 0), age = (S) => (S.V.ruler && S.V.ruler.born !== undefined ? S.year - S.V.ruler.born : 0), build = (S, what) => { const b = chooseBuild(S, [].concat(what)); return b ? [b] : null; }, law = (S, l, v) => (v ? !arr(S.V.laws).includes(l) && arr(S.opt.laws).includes(l) : arr(S.V.laws).includes(l)) ? [{ do: "law", law: l, on: v }] : null;
  const heirBy = (S, ks) => { const v = (h) => ks.reduce((a, k) => a + num(h.skills && h.skills[k], 0), 0); return arr(S.V.heirs).slice().sort((a, b) => v(b) - v(a) || (a.id < b.id ? -1 : 1))[0]; }, heirTime = (S) => (arr(S.V.heirs).length > 1 && age(S) > 42 && (age(S) > 62 || S.turn % 2 === 0) ? 0.44 + Math.min(0.25, (age(S) - 42) * 0.01) : 0), heirVars = (ks) => (S) => { const h = heirBy(S, ks), p = pronouns(h.she); return Object.assign({ h: h.name, flaw: h.flaw || "has no faults that I have been told of" }, p); };
  const newRuler = (S) => (S.report && S.report.rulerDied ? 1 : 0), offerOf = (S) => { const o = forMe(S.V)[0]; if (!o) return null; const x = S.near.find((y) => y.civ === o.from); return x ? { o, x, a: answer(S.V, o, S.V.temper) } : null; };
  const lost = (S) => arr(S.report && S.report.lost).length;
  const TOPICS = {
    Steward: [
      ["famine", (S) => (S.hunger > 0.2 ? 0.7 + S.hunger * 0.3 : 0), (S) => shift(S, "farm", S.hunger > 0.4 ? 2 : 1), ["I have counted the jars three times. They do not improve with counting. We need more people in the fields.", "The bakers have started selling half loaves at the price of whole ones. By spring they will sell the smell.", "Whatever else is discussed today, please discuss it after bread.", "There are mice leaving the granary. I am told that this is bad. I am also told the mice looked thin.", "Somebody will go hungry this winter. I would like us to have decided it was nobody, and planted accordingly.", "I have written the word enough at the bottom of the page and I cannot make the column reach it."], null, "farm"],
      ["thin stores", (S) => (S.hunger <= 0.2 && S.stock < 0.35 ? 0.5 : 0), (S) => (S.gold > S.U ? build(S, "granary") : null) || shift(S, "farm", 1), ["We eat what we grow and keep nothing. One wet summer, and I will be standing here with a different face.", "The harvest was fair. The store is not. I would sleep better over a full cellar, and I do sleep over it.", "Nothing is wrong yet. That is exactly when I like to mention it.", "We are one bad year from interesting times. Please, let us be dull.", "The bottom of the big grain pit can be seen from the door. I went down and swept it, for something to do.", "My grandmother kept a sealed jar for the year nobody expected. This kingdom has not got a jar."], null, "farm"],
      ["full barns", (S) => (S.stock > 0.95 && S.fed > 1.08 && !S.found.length ? 0.4 : 0), (S) => shift(S, "craft", 1, "farm"), ["The barns are full, and I have run out of things to worry about. Let some farmers make something we can sell.", "We have grain to spare. Grain does not keep. Gold does, if I am the one keeping it.", "There is barley in the chapel. There is barley under my desk. Some of these farmers could be potters.", "I never thought I would say this, but that is enough onions.", "A tenth of the field hands are now guarding food from other field hands. Give them a trade.", "We could feed a second city. As we have not got one, may I suggest looms?"], null, "craft"],
      ["empty chest", (S) => (S.gold < S.U * 0.45 || num(S.V.income, 1) < 0 ? 0.62 : 0), (S) => shift(S, "craft", 1, S.jobs.army > 1 && S.danger < 0.5 ? "army" : S.jobs.faith > 1 ? "faith" : undefined), ["The treasury has an echo. I sang in it, briefly, and stopped.", "We are paying the guards on Thursday. I have not yet said which Thursday.", "I have pawned the second-best candlesticks. The best ones are next, and you eat beside those.", "More goes out than comes in. I have drawn it as a bucket, for the council, with a hole.", "The moneylender has begun to call me by my first name.", "We need workshops, not wishes. A few more hands at the forges would do it."], null, "craft"],
      ["full chest", (S) => (S.gold > S.U * 2.6 ? 0.42 : 0), (S) => build(S, S.stock < 0.6 ? ["granary", "market", "harbour"] : ["market", "harbour", "granary", "school", "temple", "walls"]), ["There is gold in the chest and dust on the gold. Let me turn some of it into a roof.", "Money at rest attracts cousins. I suggest we build {what} before they arrive.", "The masons are idle and cheap this year. Next year they will be neither.", "I have a sum here that is doing nothing at all. It reminds me of my nephew. Build {what} with it.", "We can afford {what}. I have checked twice and enjoyed it both times.", "If we do not spend it on stone, somebody will suggest spending it on glory."], (S) => { const b = build(S, S.stock < 0.6 ? ["granary", "market", "harbour"] : ["market", "harbour", "granary", "school", "temple", "walls"]); return { what: b ? WHATS[b[0].what] : "something useful" }; }, "build"],
      ["new town", (S) => (S.found.length && S.hunger < 0.2 && S.fed > 1 ? 0.52 : 0), (S) => (num(S.opt.cost && S.opt.cost.found, 0) <= S.gold ? [{ do: "found", cell: S.found[0] }] : null), ["We are three to a bed in the lower streets. There is good empty land, and I have found volunteers, and spoken to their mothers.", "A second town would cost us seed, tools and forty goats. I have found the goats.", "The surveyors came back muddy and pleased. They say there is a place, and that nobody is standing on it.", "Every family wants its own door. Let some of them go and build one.", "Young people are measuring the cattle sheds and sighing. Give them land, or give them my office.", "If we do not settle that valley, somebody else will, and then it will be the Marshal's business.", "A family in the tanners' street has moved into the bell tower. They say the rent is good and the hours are loud. We need another town.", "I have two hundred people who want to leave and take their goats with them. I would not stand between a goat and a valley.", "I walked home yesterday and could not see the street for washing. Let us found something."], null, "found"]
    ],
    Marshal: [
      ["losing", (S) => { const x = hint.foe(S); return x && x.ratio < 0.75 ? 0.85 : 0; }, (S) => [{ do: "stance", war: hint.foe(S).war, stance: "hold" }], ["We are outnumbered. Fight them here, on our hill, near our bread. Not out there.", "I have lost {good men|my best sergeant|a horse I liked}. I can hold. I cannot win. Do not ask me to charge.", "{n} have {size}. Pull back to the walls. Walls do not get tired.", "My knee says rain, and mud favours whoever is standing still. Let that be us.", "Bravery is for people with reserves. We hold.", "If anyone at this table says the word counterattack, I will hand them my helmet."], (S) => vs(hint.foe(S)), "hold"],
      ["winning", (S) => { const x = hint.foe(S); return x && x.ratio > 1.2 && x.target && x.target.odds !== "poor" && x.target.supply !== "far" && S.stock > 0.15 ? 0.7 : 0; }, (S) => [{ do: "stance", war: hint.foe(S).war, stance: "siege" }], ["{n} are walking backwards. Give me the summer and the bread carts, and I will give you a city.", "Their gate is old. I had a good look. Siege, now, before the rains.", "We can finish this. I do not say that often. Ask anyone I have disappointed.", "They have stopped singing on the walls. That is when you bring the ladders.", "Raiding annoys them. A siege ends it.", "I have picked the place to camp. Dry, good water, and a fine view of them being worried."], (S) => vs(hint.foe(S)), "war"],
      ["stuck war", (S) => { const x = hint.foe(S); return x && x.ratio >= 0.75 && !(x.ratio > 1.2 && x.target && x.target.odds !== "poor" && x.target.supply !== "far" && S.stock > 0.15) ? 0.6 : 0; }, (S) => [{ do: "stance", war: hint.foe(S).war, stance: S.stock < 0.2 || hint.foe(S).ratio > 0.95 ? "raid" : "hold" }], ["Even fight. I dislike even fights. Keep it small and keep moving.", "Neither side can take a wall. Both can take cows. I suggest cows.", "It is a long way to their cities, and my men eat like men. Quick strikes only.", "We trade a hill with {n} twice a year. The hill does not care.", "No grand plans. Feed the men, bother the enemy, wait for a mistake. Preferably theirs."], (S) => vs(hint.foe(S)), "hold"],
      ["ally calls", (S) => (hint.attacked(S) ? 0.72 : 0), (S) => { const x = hint.attacked(S).x; return [x.pact ? { do: "break", to: x.civ, treaty: "nonaggression" } : { do: "war", to: x.civ, stance: "raid" }]; }, ["{f} are under attack, and we signed something. I do not read much, but I read that.", "If we leave {f} standing there alone, nobody will ever stand next to us.", "{f} would come for us. I have drunk with them. They would be late, but they would come.", "A treaty is a rope. Somebody just fell. Hold on or let go, but choose it."], (S) => { const a = hint.attacked(S); return Object.assign(vs(a.x), { f: "the " + bareName(a.f.n.name) }); }, "war"],
      ["threat", (S) => { const x = hint.threat(S); return x && S.danger > 0.45 && !S.wars.length ? 0.45 + S.danger * 0.4 : 0; }, (S) => (S.jobs.army < 3 ? shift(S, "army", 1) : build(S, "walls")) || build(S, "walls"), ["{n} have {size}. They also have maps of our road. Give me more people.", "I walked our border. It took a morning, and nobody stopped me. That is the problem.", "They are not our enemies. They are merely armed, close and looking.", "{n} are drilling at dawn. Nobody gets up that early to be friendly.", "I can defend the bridge or the town. Say which. Or give me soldiers and stop asking me to choose.", "Peace is lovely. I would like it to have a fence."], (S) => vs(hint.threat(S)), "army"],
      ["easy war", (S) => { const x = hint.prey(S); return x && !S.wars.length && S.hunger < 0.35 && S.unrest < 0.55 ? 0.4 + (S.C.war - 0.4) * 0.5 + (x.target.odds === "good" ? 0.1 : 0) : 0; }, (S) => { const x = hint.prey(S), t = x.treaties.find((k) => k === "nonaggression" || k === "defence"); return [t ? { do: "break", to: x.civ, treaty: t } : { do: "war", to: x.civ, city: x.target.city, stance: x.target.supply === "far" || x.ratio < 1.5 ? "raid" : "siege" }]; }, ["{n} are weak this year. I am not saying it is right. I am saying it is this year.", "I counted their garrison while buying cheese. It did not take long. We could be through that gate by harvest.", "You asked me to tell you when there was an opening. There is one, about as wide as a gate.", "We are ready. {N} soldiers are not. Those two things seldom happen in the same summer.", "If it must ever come to blows with {n}, let it be now, while they still use their shields as tables.", "My captains are bored. Bored captains find a war or start one here. I know which I would rather feed."], (S) => vs(hint.prey(S)), "war"],
      ["too many spears", (S) => (S.jobs.army >= 3 && S.danger < 0.3 && !S.wars.length ? 0.42 : 0), (S) => shift(S, "craft", 1, "army"), ["I never thought I would say it. We have too many soldiers. They have started a choir.", "Nobody is coming. Send some of my men home before they teach each other cards.", "An army with nothing to do costs the same as one that is winning. Trim it.", "I inspected the guard. They were guarding each other. Take a tenth, and give them ploughs."], null, "disarm"],
      ["drill", (S) => { const d = chooseDrill(S); return d && d._foe ? 0.5 : 0; }, (S) => one(chooseDrill(S)), ["I have seen what {n} bring to a fight. Let me drill {arm}. Every day, until they hate me.", "{n} fight the same way each time. So does a door. Give me {arm} and a dry field.", "No new soldiers. Better ones. I want {arm} out there at dawn, thinking about {n}."], (S) => { const d = chooseDrill(S); return Object.assign(vs(d._foe), { arm: ARM[d.arm] }); }, "none"],
      ["thin walls", (S) => (S.danger > 0.35 && S.gold > S.U && !S.wars.length ? 0.4 : 0), (S) => build(S, "walls"), ["Our wall is a suggestion. I would like it to be a wall.", "A child climbed in over the north side yesterday. He wanted his ball. The next one may want more.", "Soldiers get old and leave. Stone stays. Build the wall.", "I leaned on the east wall. I have apologised to the people it fell on. No one was hurt."], null, "build"],
      ["heir", (S) => heirTime(S) * 0.92, (S) => [{ do: "heir", id: heirBy(S, ["war"]).id }], ["You are not going to live for ever. I checked. Name {h}. The men already salute without being told.", "{h}. That is my advice, all of it. When the border is on fire, you want {him} on a horse.", "The others are clever. {h} is awake. I vote for awake.", "Yes, {h} {flaw}. I have served under worse. I have served under you, before breakfast."], heirVars(["war"]), "heir"]
    ],
    Chancellor: [
      ["letter", (S) => (offerOf(S) ? 0.66 : 0), (S) => [{ do: "answer", offer: offerOf(S).o.id, accept: offerOf(S).a.accept }], ["{n} have written. The paper is good, so they want something. On balance I would {say}.", "The {N} envoy has been in my waiting room since Tuesday, being charming to the curtains. I should {say}, and soon.", "I read their letter twice, once for the words. My advice is to {say}.", "{r} offers us terms. A generous person would call them generous. I would {say}.", "An answer is owed to {n}. Silence is also an answer, but it is the one they will repeat at parties. I would {say}."], (S) => { const o = offerOf(S); return Object.assign(vs(o.x), { say: o.a.accept ? "{accept|say yes|take it}" : "{decline|say no, warmly|refuse, and send fruit}" }); }, "letter"],
      ["end war", (S) => { const x = hint.foe(S); return x && weary(S, x) > 0.25 ? 0.6 + weary(S, x) * 0.25 : 0; }, (S) => { const x = hint.foe(S); return [{ do: "stance", war: x.war, stance: "peace", terms: { give: x.ratio < 0.75 && S.gold > S.U ? [PAY(S, S.U)] : [], want: [] } }]; }, ["I happen to know that {r} is also tired. We could spare each other a winter, and both call it a victory.", "Wars end at a table. The only question is how many chairs are empty when we sit down.", "Nobody at the {N} court can remember what this war was for. I took care not to remind them. Shall I write?", "I could have a truce by the new moon. It would cost some pride. I keep a little aside for such occasions.", "Let me send an old man with a white flag and a very good wine. It has never failed, except twice."], (S) => vs(hint.foe(S)), "peace"],
      ["encircle", (S) => (hint.pact(S) ? 0.6 : 0), (S) => [{ do: "offer", to: hint.pact(S).civ, give: [TREATY("defence")], want: [] }], ["{b} trouble us. They also trouble {n}. It would be careless not to introduce one worry to the other.", "One does not fight {b}. One arranges for {b} to be outnumbered. {n} are already nervous, which is a start.", "Two frightened neighbours make one brave one. I would write to {n} tonight.", "I would never call it an alliance against {b}. I would call it a dinner with {n}, every year, armed."], (S) => Object.assign(vs(hint.pact(S)), { b: "the " + bareName(S.bully.n.name) }), "pact"],
      ["calm the big one", (S) => { const x = hint.nap(S); return x && x.fear > 0.35 ? 0.5 + x.fear * 0.15 : 0; }, (S) => [{ do: "offer", to: hint.nap(S).civ, give: [TREATY("nonaggression")], want: [] }], ["{n} could swallow us. They have not thought of it yet. Let us get a signature before they do.", "I propose a promise of peace with {n}. It is only paper, but {r} is known to be sentimental about paper.", "The strong like to be asked nicely. It costs us a letter and a small bow. I have a bad back, so you would have to bow.", "Marshals count spears. I count signatures. Let us have one from {n}."], (S) => vs(hint.nap(S)), "pact"],
      ["mend", (S) => (hint.chill(S) && S.gold > S.U * 0.8 ? 0.47 : 0), (S) => [{ do: "gift", to: hint.chill(S).civ, gold: nice(Math.min(S.gold * 0.2, S.U * 0.5)) }], ["There is a chill from {n}. I have worn my good coat and smiled at everyone, and it has not helped. Gold is warm, I find.", "I met an old man at the {N} court who would not shake my hand. I would like to send him something better than a hand.", "{r} has stopped answering my letters. I choose to blame the roads. A small gift would tell us whether I am right.", "An insult keeps for three generations, and an apology for about one. We may not even know what we did to {n}. Let us send the apology anyway."], (S) => vs(hint.chill(S)), "gift"],
      ["old score", (S) => (hint.sore(S) && (hint.sore(S).n.policy === "cold" || hint.sore(S).n.policy === "rival") ? 0.42 : 0), (S) => [{ do: "policy", to: hint.sore(S).civ, stance: "neutral" }], ["Our people still tell it at supper: {memory}. I ask only whether the story is still feeding anybody.", "Nobody would blame us for hating {n}. {memory}. But it is a costly hobby, and we have others.", "We are very stiff with {n}, and I know why. {memory}. We might unbend by an inch, and see who notices."], (S) => vs(hint.sore(S)), "gift"],
      ["open a road", (S) => (hint.trade(S) ? 0.44 : 0), (S) => [{ do: "offer", to: hint.trade(S).civ, give: [TREATY("trade")], want: [] }], ["{n} have things we want, and boredom, which is almost as good as money. Let us offer them a trade road.", "Merchants are cheaper than spies and notice more. I suggest a road to {n}.", "It is very hard to burn a town that owes you money. Shall we begin trading with {n}?", "Our people already smuggle to {n}. We might at least take a toll.", "I dined with the {N} envoy. He praised our cups for an hour. I believe that was an opening bid."], (S) => vs(hint.trade(S)), "trade"],
      ["wedding", (S) => (hint.wed(S) && arr(S.V.heirs).length ? 0.43 : 0), (S) => [{ do: "offer", to: hint.wed(S).civ, give: [{ kind: "marriage" }], want: [] }], ["{r} has unmarried relations, some of them tolerable. A wedding with {n} would be cheaper than a fortress.", "There is a cousin at the {N} court who asked twice about our weather. That is practically a proposal.", "I have been comparing family trees. Ours and that of {n} could touch, with a little gardening.", "Marry somebody to {n} while they like us. Affection between nations has a short season, like asparagus."], (S) => vs(hint.wed(S)), "wedding"],
      ["listen", (S) => (hint.dark(S) ? 0.41 : 0), (S) => [{ do: "scheme", to: hint.dark(S).civ, kind: "spy" }], ["{n} have gone quiet. In my experience quiet is a thing people do on purpose. I know a man who sells brushes.", "I have no idea what {r} is thinking, and I resent it. Let me send someone to be a gardener there.", "What we know about {n} would fit on a biscuit. I would like at least a plate.", "They smile at our envoys and count our horses. Somebody of ours should be counting theirs."], (S) => vs(hint.dark(S)), "spy"],
      ["heir", (S) => heirTime(S) * 0.95, (S) => [{ do: "heir", id: heirBy(S, ["talk"]).id }], ["On the delicate matter of what comes after you: {h} can make an enemy feel like a guest. I would settle it now, while you are in good health and can enjoy the argument.", "I would never presume to suggest {h}. I merely note that three foreign courts already have.", "{h} {flaw}, it is true. But I have seen {him} apologise in four languages, and it was not {his} fault in any of them.", "Name {h}, and I can promise you quiet borders. Name somebody else, and I can promise you interesting ones."], heirVars(["talk"]), "heir"]
    ],
    Priest: [
      ["riot", (S) => (S.unrest > 0.5 ? 0.6 + S.unrest * 0.35 : 0), (S) => (cls(S, "poor") < -0.15 ? law(S, "land reform", true) : null) || law(S, "levy", false) || law(S, "temple tithe", false) || shift(S, "faith", 1), ["I buried six people this week who died of nothing but this city. The others came to the funeral, and stayed, and talked.", "They no longer ask me to pray for you. They ask me whether it is a sin not to.", "When people stop complaining, look out of the window. They have stopped complaining.", "There was a stone through the temple door last night. It had a list of names tied to it. We are on it. I am second.", "You could send soldiers to the square. Most of them have mothers in it.", "Give them something they can hold. A field, a loaf, a law. They have had enough of speeches, and I include mine."], null, "mercy"],
      ["poor", (S) => (S.unrest <= 0.5 && cls(S, "poor") < -0.3 ? 0.54 : 0), (S) => law(S, "land reform", true) || shift(S, "farm", 1) || shift(S, "faith", 1), ["A widow asked me what the new roof on the palace is for. I said rain. She has rain too.", "I counted the shoes at the evening service. There were fewer shoes than people.", "The poor are being patient. It is not a thing one should live on for long.", "Nobody steals bread for the pleasure of running. I would look at who owns the fields.", "The rich give to the temple and ask to be mentioned. The poor give, and ask whether there is any soup."], null, "mercy"],
      ["war dead", (S) => (S.wars.length && (S.unrest > 0.25 || num(S.V.unity, 1) < 0.7) ? 0.56 : 0), (S) => [{ do: "stance", war: hint.foe(S).war, stance: "peace", terms: { give: [], want: [] } }], ["I have run out of ways to tell a mother that it was quick.", "There is a boy in the infirmary who talks about {n} as if they were wolves. The {N} boy in the next bed says the same of us. They share the grapes.", "Whoever is winning, it is not the people I visit. Please, ask {n} for peace.", "We rang the bell for each of ours until the rope broke. I have not had it mended. I was hoping you would make it unnecessary."], (S) => vs(hint.foe(S)), "peace"],
      ["mourning", (S) => (newRuler(S) && S.turn % 2 ? 0.46 : 0), (S) => law(S, "open gates", true) || shift(S, "faith", 1), ["You are new, so they are looking at you kindly. It lasts about a year. Do the difficult generous thing now.", "They wept for the old ruler, some of them really. Begin with mercy, and they will let you be strict later.", "People will forgive a new ruler almost anything, except starting where the last one stopped.", "Before you sit in the chair, walk through the lower town. I will lend you the shoes."], null, "mercy"],
      ["faith fades", (S) => (S.unrest > 0.28 && S.jobs.faith < 2 && S.turn % 2 === 0 ? 0.42 : 0), (S) => (S.gold > S.U ? build(S, "temple") : null) || shift(S, "faith", 1), ["The temples are quiet, and not in the good way. People take their troubles to the taverns now, where they come back larger.", "I do not need gold leaf. I need six more people who can sit beside a bed.", "A city needs a place where one may be sad without buying a drink.", "We have one priest for {many} souls. He is very good, but he does need to sleep."], (S) => ({ many: count(Math.max(300, S.people / Math.max(1, S.jobs.faith * 40))) }), "faith"],
      ["tithe hurts", (S) => (arr(S.V.laws).includes("temple tithe") && S.unrest > 0.35 ? 0.45 : 0), (S) => law(S, "temple tithe", false), ["This will surprise you, coming from me. End the tithe. God can wait, and the rent cannot.", "We take a tenth from people who have nine tenths of nothing. I can no longer do that sum with a straight face.", "My own collectors brought me a child's coat as payment. I have returned it. Please return the rest."], null, "mercy"],
      ["strangers", (S) => (S.fed > 1.12 && S.unrest < 0.4 && !arr(S.V.laws).includes("open gates") && S.turn % 3 === 0 ? 0.4 : 0), (S) => law(S, "open gates", true), ["There are families camped outside the gate. They are polite, and cold. We have bread.", "A people is measured at its doors. Ours are shut, and rather well oiled.", "Let them in. In thirty years nobody will be able to tell which grandmothers walked here.", "The man at the gate asked me what we are afraid of. I said I would ask."], null, "mercy"],
      ["contented", (S) => (S.unrest < 0.15 && S.hunger === 0 && S.turn % 5 === 2 ? 0.36 : 0), () => null, ["For once I have no complaint. I sat in the square and listened to people grumble about the weather. It was beautiful.", "The confessions this month were mostly about pie. I thought you should know. You have earned a good night.", "Nobody has asked me for a miracle since spring. That is how one can tell."], null, "none"]
    ],
    Scholar: [
      ["breakthrough", (S) => (num(S.V.learning, 0) > 0.55 && S.V.nextDiscovery ? 0.46 + (S.V.learning - 0.55) * 0.4 : 0), (S) => shift(S, "mind", 1), ["We are so close to {d}! I can almost, no, I dropped it. But with a few more people I could pick it up.", "Two things. First, your beard, or your lack of one, is not relevant. Second, {d} is nearly solved. Give me hands.", "Last night one of the pupils asked a question about {d}, and nobody could answer, and nobody went home. Feed that!", "I believe that {d} is one good afternoon away. I have believed it for eleven years, but this time I have a drawing.", "The new idea is about {d}. It keeps falling over, but it falls over in the right direction."], (S) => ({ d: String(nameOf(S.V.nextDiscovery) || S.V.nextDiscovery.key || S.V.nextDiscovery) }), "mind"],
      ["direction", (S) => (chooseStudy(S) ? 0.43 : 0), (S) => one(chooseStudy(S)), ["Everyone at the school is talking about {idea}. I would like to be allowed to talk about it louder, with money.", "Could we look into {idea}? I have a feeling about it. My last feeling was the pump, so you may rely on this one a little.", "I wrote down ten things we do not understand. Nine of them become easier if we begin with {idea}.", "A pupil has built something out of string, and I think that it is {idea}. Or it is string. Let us find out!"], (S) => ({ idea: String((arr(S.opt.study).find((q) => q.key === chooseStudy(S).key) || {}).name || "it").toLowerCase() }), "mind"],
      ["climate", (S) => (num(S.V.climate && S.V.climate.trend, 0) < -0.06 ? 0.5 : 0), (S) => (S.gold > S.U * 0.7 ? build(S, "granary") : null) || shift(S, "farm", 1), ["The storks came late again, and the old vine at the school has died. I put the two together, and I did not like the shape. Store food.", "I have measured the river every spring for nineteen years. It is {drift}, and it is not doing it for fun. Build a store.", "My teacher marked the first frost on the wall every year. The marks are walking. I would walk too, toward a granary.", "People say that the weather is odd. It is not odd. It is going somewhere. We should be fed when it arrives.", "The rings in the oak we felled tell the same story as my notebook. Worse summers are coming. The oak was more certain than I am."], (S) => ({ drift: num(S.V.climate.now, 1) < 0.9 ? "a little lower again" : "lower every time" }), "farm"],
      ["buried ore", (S) => (S.hunger < 0.2 && ore(S) && S.turn % 4 === 1 ? 0.42 : 0), (S) => shift(S, "mind", 1), ["There is {res} in our own hills, and nobody has the faintest idea what to do with it. I do not find that sad. I find it irresistible.", "The children throw lumps of {res} at the geese. One day we will be very embarrassed about that. Give me people to find out why.", "I have a piece of {res} on my desk. I have heated it, hit it and shouted at it. With two helpers I could do all three at once.", "Somebody, somewhere, will work out what {res} is for. I would like it to be us, and I would like it to be before lunch."], (S) => ({ res: ore(S) }), "mind"],
      ["no pupils", (S) => (S.jobs.mind < 1 && S.hunger < 0.2 ? 0.44 : 0), (S) => shift(S, "mind", 1), ["The entire learning of this nation is currently me, and I have a cough.", "Nobody is paid to wonder. I do it for nothing, in the evenings, and I am running out of candle.", "If I fall down the library stairs, we lose three sciences and a recipe. Give me a pupil.", "The neighbours have people who only think. I met one. She was insufferable, and she knew when the eclipse was."], null, "mind"],
      ["behind", (S) => (S.gold > S.U * 0.6 && S.near.some((x) => num(x.n.tech, -1) > num(S.V.tech, 0)) ? 0.45 : 0), (S) => { const x = by(S, (y) => y.war === null && num(y.n.tech, -1) > num(S.V.tech, 0), (y) => y.trust); return x ? [{ do: "offer", to: x.civ, give: [PAY(S, Math.min(S.gold, S.U * 1.2))], want: [{ kind: "tech" }] }] : shift(S, "mind", 1); }, ["{n} can do something that we cannot. I have taken their toy apart, and now it is two toys, neither of which works. Let us buy the secret.", "I hate to say this, and I shall say it quickly: {n} are ahead of us.", "They showed me a thing at the {N} court and I pretended to have seen one before. Please, pay whatever it costs.", "We could work out what {n} know by ourselves. I estimate forty years, two fires and my retirement. Or we could buy it."], (S) => vs(by(S, (y) => num(y.n.tech, -1) > num(S.V.tech, 0), (y) => y.trust)), "mind"],
      ["school", (S) => (S.gold > S.U * 1.3 && S.hunger < 0.15 && S.turn % 2 === 1 ? 0.41 : 0), (S) => build(S, "school"), ["We teach in a barn. The cows are doing quite well, actually. A school would be better for everyone.", "Give me one dry room with a door, and in thirty years you will have people who can argue with me. I long for it.", "There is a girl in the fish market who does sums faster than the Steward. I have nowhere to put her. Build a school.", "A school is a very slow machine. You put in noise, and after twenty years a bridge comes out."], null, "build"],
      ["schools for all", (S) => (num(S.V.tech, 0) >= 3 && S.unrest < 0.45 && S.turn % 3 === 2 ? 0.4 : 0), (S) => law(S, "schools for all", true), ["What if everyone could read? I know. I also had to sit down.", "Half the clever people in this country are minding geese. I cannot tell you which half. That is my whole point.", "They say farmers do not need letters. The farmers I asked said they would like to check the contract."], null, "mind"],
      ["heir", (S) => heirTime(S) * 0.88, (S) => [{ do: "heir", id: heirBy(S, ["learn", "build"]).id }], ["I taught all of them. {h} is the only one who asked what happens if the answer is wrong. Choose {h}.", "{h} rebuilt the school pump out of two broken ones. The others wrote me charming excuses.", "Statistically, most rulers are a disappointment. {h} would be an interesting one. I have a chart.", "{h} {flaw}. I noticed. But {he} reads to the end, and you would not believe how rare that is."], heirVars(["learn", "build"]), "heir"]
    ]
  };
  // Who minds, when somebody argues for something: [role, lines, orders]
  const OBJECT = {
    war: [["Priest", ["The Marshal says that it would be quick. The Marshal says that at every funeral, too.", "I would ask one thing before we march. Learn the name of one person who lives there.", "I have blessed armies. They all look the same going out.", "Somebody in this room has already chosen the songs. I would like somebody to choose the widows.", "If it is such a good war, it will still be a good war after breakfast. Sleep on it."], () => null], ["Steward", ["The Marshal wants a war. The Marshal has never once asked what it eats.", "A campaign costs four harvests, and we have grown none of them yet. I have the figures. I have them with me.", "I looked up the last war. We gained a hill and lost the price of a harbour.", "I have here a list of what an army leaves behind. It is mostly bills.", "May I ask who will bring in the barley while everyone is being heroic?"], (S) => (S.stock < 1.2 ? shift(S, "farm", 1) : null)], ["Chancellor", ["The Marshal sees an open gate. I see three other courts watching to find out what sort of neighbour we are.", "We could take it. Then we would own it, and everyone who ever loved it.", "War is what happens when I am not allowed to finish my lunch with somebody.", "By all means, march. I will begin drafting the apology, so that it is ready in time for our grandchildren."], () => null]],
    army: [["Steward", ["Every new spear is one farmer fewer. The Marshal gets the spear, and I get the empty field.", "Soldiers eat twice and plough nothing. I say this with great respect, and from behind this table.", "The Marshal wants more. In eleven years I have not once heard the Marshal want fewer.", "I can feed an army or a winter. I would need to know by Friday."], (S) => (S.fed < 1.1 ? shift(S, "farm", 1) : null)], ["Priest", ["The Marshal asks for more soldiers in order to feel safe. The people see more soldiers and feel something else.", "A boy asked me whether he would be taken. I said I did not know. He had already packed.", "You could also be safe by being loved. It takes longer, and there is no parade.", "Every wall has two sides. I only ask that we remember which one we live on."], () => null]],
    hold: [["Chancellor", ["The Marshal would like to hold. One can also hold a conversation. Let me write to them.", "A wall buys time. I could tell you what to buy with the time.", "The Marshal is brave enough to do nothing. I am cowardly enough to write. Together we may survive this.", "They must be cold out there, and bored. I have made treaties out of less."], (S) => { const x = hint.foe(S); return x ? [{ do: "stance", war: x.war, stance: "peace", terms: { give: [], want: [] } }] : null; }]],
    peace: [["Marshal", ["Peace, says the table. The table has not seen what I saw. One more season, and they will ask us.", "Ask for terms while we look tired, and we will get tired terms.", "I want to go home as well. I would like to be sure that it is still ours when I get there.", "The Priest has never seen a truce broken at night. I have. I was asleep.", "Fine. Peace. But let me be standing on that hill when we sign it."], (S) => { const x = hint.foe(S); return x ? [{ do: "stance", war: x.war, stance: x.ratio > 1.2 ? "siege" : "hold" }] : null; }]],
    letter: [["Marshal", ["Nice letter. I have seen the other side of nice letters. It has a cavalry on it.", "Before you sign, let me count the people who carried it here. Six envoys, and four of them walk like sergeants.", "The Chancellor likes the handwriting. I would like to know what the hand did last year.", "A promise is good. A promise and a ditch is better.", "I do not trust it. I do not distrust it either. I only sleep in my boots."], () => null]],
    found: [["Marshal", ["A new town is one more thing to defend. I am not against it. I am only one man, with one knee.", "They will build it where the view is good. The view is always good from where the enemy comes.", "Two towns, one army. I can be in one place, and I am told it is usually the wrong one.", "Send settlers, fine. Send them with shovels, and let the first thing they dig be a ditch."], (S) => shift(S, "army", 1)]],
    mind: [["Marshal", ["The scholars want more scholars. So do rabbits.", "Clever people are useful. I like them best inside a wall that someone else is standing on.", "Last year they gave me a machine for throwing stones. It threw one. It was very exact, and it hit the kitchen.", "Ideas do not stop arrows. Shields do. I would like a few of those, and people to hold them."], (S) => (S.danger > 0.4 ? shift(S, "army", 1) : null)], ["Steward", ["The Scholar has asked for more pupils. The last ones ate a great deal and discovered smoke.", "I asked the Scholar what the new idea will earn. The Scholar said wonder. There is no column for that.", "A thinker eats exactly as much as a digger. I mention it because one of them digs.", "It may change the world. It will certainly change my budget."], () => null]],
    build: [["Priest", ["Stone again. I have nothing against stone. I only notice that nobody ever has to ask it to wait.", "It will be a fine building. The people carrying it up the hill were wondering if there would be lunch.", "We already have a building nobody can afford to heat. It is called the palace.", "Before the first stone is laid, I would ask who has to move out of the way of it."], (S) => law(S, "land reform", true)]],
    gift: [["Steward", ["The Chancellor would like to send away gold in order to be liked. I would like to keep it, and be tolerated.", "Every coin of that was once an onion that somebody dug up.", "If we must send a gift, may I suggest cheese? We have so much cheese.", "The Chancellor calls it an investment. I asked for a receipt. The Chancellor laughed for some time."], () => null], ["Marshal", ["Send them gold, and they will buy horses. I have met the horses one gets for gold.", "You do not feed a wolf so that it will think well of you.", "Send it. But let me carry it, slowly, and look at their walls.", "My father was given a gift like that once. He had to give back a valley."], () => null]],
    disarm: [["Chancellor", ["The Marshal is being modest. Those soldiers do nothing all day, and three foreign courts watch them do it. That is what they are for.", "An empty barracks is a letter to our neighbours, and I did not write it.", "I have told four ambassadors that our army is twice its size. Please do not make me say three times.", "Must we? A bored army is such a persuasive thing to have standing behind one."], () => null]],
    mercy: [["Steward", ["The Priest is right, and it is expensive. I would like both of those facts written down.", "Mercy is a fine thing. It comes out of the same jar as everything else.", "I agree with the Priest until the end of the month. After that I would need more month.", "The landowners have asked for a word with me. They brought chairs.", "Kindness, yes. But could it be a kindness with a date on which it stops?"], () => null], ["Marshal", ["Give in once, and there will be a queue. I like the Priest. I would not let the Priest hold the gate.", "The Priest hears their troubles. I hear what they say after the third beer. Double the watch as well.", "My men are poor too. Nobody ever writes a law for them. I only mention it.", "Be kind. Then be ready. In that order, if you insist."], () => null]],
    farm: [["Scholar", ["More farmers, says the Steward, every single time. A better plough would do the work of nine of them, and I have half a drawing of one!", "We could rest a third of the fields each year. It sounds mad. I have a very small garden that says it is not.", "The Steward counts jars. I would like to count what the soil has left, which nobody has asked it.", "If everyone is digging, who will notice that we are digging in the wrong place?"], (S) => (S.hunger < 0.25 ? shift(S, "mind", 1) : null)]],
    pact: [["Marshal", ["Friends are good. I would still like to see how fast they run, and in which direction.", "An ally is somebody who arrives after the battle with fresh horses. Still, sign.", "If they fall into a war, we fall in after them. That is what the rope is for. I only want it said aloud.", "I have fought beside treaties. They are thin, and they do not carry water."], () => null]],
    trade: [["Priest", ["The road will bring silk, and coughs, and ideas. I can only treat two of those.", "I hope that what comes down the road is as honest as the people who will be asked to pay for it.", "The weavers in the lower town make cloth too. Slower, and dearer. Someone should warn them.", "I welcome every stranger on that road. I would like us to ask how the carts are pulled."], () => null]],
    craft: [["Priest", ["More gold, then. I wonder who it is for. I am not being clever. I would like to know.", "The workshops are hot and the children in them are small. I went to look. Will you?", "We are becoming very good at making things that the people who make them cannot buy.", "Gold is quiet company. I have sat with rich men at the end, and they asked for soup."], () => null]],
    faith: [["Scholar", ["The Priest needs more priests to answer the questions my pupils ask. I find that rather flattering.", "I have nothing against prayer. I have tried it on the pump.", "For the price of one temple bell we could have nine lenses. I am only saying nine.", "The Priest comforts people about the fever. I would like to know where the fever comes from."], () => null]],
    wedding: [["Priest", ["Has anybody asked the two people who would be marrying? I will wait.", "I have married treaties before. They weep at the altar like anybody else.", "I will bless it. I will also have a word with the child first, alone.", "The Chancellor speaks of gardening. I would remind the Chancellor that these are people, and one of them is seventeen."], () => null]],
    spy: [["Priest", ["If they caught a brush seller of theirs in our kitchen, what would we call it?", "Whoever we send will have to lie to somebody kind, every day, for years. I will be the one who hears about it afterwards.", "You could ask them. It is a strange method, and I admit it has been neglected.", "Secrets come home in the end, and they bring friends."], () => null]]
  };
  const ROLES = ["Steward", "Marshal", "Chancellor", "Priest", "Scholar"];
  function label(o, V) { // what the button says
    const n = o.to !== undefined ? "the " + bareName((arr(V.neighbours).find((x) => x.civ === o.to) || {}).name || "neighbours") : "", w = o.war !== undefined ? "the " + bareName((arr(V.neighbours).find((x) => x.war === o.war) || {}).name || "enemy") : "", t = (l) => arr(l).map((q) => (q.kind === "treaty" ? { trade: "a trade road", passage: "free passage", defence: "a defence pact", nonaggression: "a promise of peace" }[q.treaty] : q.amount ? Number(q.amount).toLocaleString("en-US") + " " + (q.kind === "tribute" ? "gold in tribute" : q.kind) : { marriage: "a marriage", tech: "a discovery", peace: "peace", hostage: "a hostage", city: "a city" }[q.kind])).join(" and ");
    switch (o.do) {
      case "jobs": { const J = V.jobs || {}, nm = { farm: "farmers", craft: "crafters", army: "soldiers", mind: "scholars", faith: "priests" }, up = JOBS.filter((k) => o.jobs[k] > num(J[k], 0)), dn = JOBS.filter((k) => o.jobs[k] < num(J[k], 0)); return up.length ? "More " + up.map((k) => nm[k]).join(" and ") + ", fewer " + dn.map((k) => nm[k]).join(" and ") : "Keep everyone at work as now"; }
      case "war": return o.stance === "siege" ? "Go to war with " + n + " and besiege a city" : o.stance === "raid" ? "Raid " + n : "Declare war on " + n + " and hold the border";
      case "stance": return o.stance === "peace" ? "Ask " + w + " for peace" : o.stance === "siege" ? "Press the siege against " + w : o.stance === "raid" ? "Raid " + w : "Hold the line against " + w;
      case "offer": return arr(o.give).length && !arr(o.want).length ? "Offer " + n + " " + t(o.give) : "Offer " + n + " " + t(o.give) + " for " + t(o.want);
      case "answer": return o.accept ? "Accept the offer" : "Decline the offer"; case "found": return "Send settlers"; case "build": return "Build " + WHATS[o.what] + " in " + (cityName({ cities: arr(V.cities) }, o.city)); case "law": return (o.on ? "Proclaim: " : "Repeal: ") + o.law;
      case "heir": return "Name " + ((arr(V.heirs).find((h) => h.id === o.id) || {}).name || "the heir") + " as heir"; case "gift": return "Send " + n + " " + Number(o.gold).toLocaleString("en-US") + " gold"; case "scheme": return { spy: "Send a spy to ", rumour: "Spread rumours among ", "back heir": "Back a rival heir among ", sabotage: "Send saboteurs to " }[o.kind] + n; case "break": return "End the treaty with " + n; case "study": return "Study " + String((arr(V.options && V.options.study).find((q) => q.key === o.key) || {}).name || o.key).toLowerCase(); case "drill": return "Drill " + (ARM[o.arm] || "everyone alike"); case "policy": return "Be " + (o.stance === "rival" ? "a rival" : o.stance) + " toward " + n;
    }
    return "Do it";
  }
  function counsel(V, report, o) {
    const C = character(V.temper, V), S = read(V, C, null), T = S.turn, lang = (o && o.lang) || V.lang, picks = []; S.report = report || null;
    const who = (role) => { const i = ROLES.indexOf(role), term = Math.floor((T + i * 7) / 2), key = "court:" + V.civ + ":" + role + ":" + term; return personName(lang, key, A.rng(key)); }; // each serves about sixty years, and not all leave at once
    const speakAs = (role, key, lines, vars, orders, urge, topic) => { const v = vars || {}, usable = ageFit(lines, V).filter((l) => !(l.indexOf("{memory}") >= 0 && !v.memory)), list = orders && orders.length ? orders : undefined, line = say(usable.length ? usable : lines, "counsel:" + role + key + V.civ, T, v), e = { role, name: who(role), text: line, urge: +c01(urge).toFixed(2), topic: key }; if (list) { e.orders = list; e.label = label(list[0], V); } picks.push(e); return e; };
    const plan = [];
    for (const role of ROLES) {
      let best = null; for (const t of TOPICS[role]) { let u = t[1](S); if (!u) continue; u += ((A.hash("urge:" + V.civ + role + t[0] + T) % 100) / 100 - 0.5) * 0.16 - ((T + A.hash(t[0])) % 2 ? 0 : u < 0.6 ? 0.07 : 0); if (!best || u > best.u) best = { role, t, u }; } // small worries take turns
      if (best && best.u > 0.34) plan.push(best);
    }
    plan.sort((a, b) => b.u - a.u); const used = new Set();
    const chosen = [], backed = new Set(), names = new Set(plan.filter((p) => p.t[0] === "heir").map((p) => p.t[2](S)[0].id)), settled = names.size === 1 && names.has(V.heir); let calm = 0; // no word on the heir when all agree with what is already decided
    for (const p of plan) {
      if (p.t[0] === "heir" && settled) continue;
      if (p.t[0] === "heir") { const id = p.t[2](S)[0].id; if (backed.has(id) || backed.size > 1) continue; backed.add(id); }
      else if (p.u < 0.66 && ++calm > 3 - (backed.size > 1 ? 1 : 0)) continue;
      chosen.push(p);
    }
    // the loudest proposals get an answer from someone who sees it differently
    const objections = []; for (const p of chosen.slice(0, 2)) { const cand = arr(OBJECT[p.t[5]]).filter((c) => c[0] !== p.role && !used.has(c[0]) && p.t[2](S) !== null).filter((c) => { const own = chosen.find((q) => q.role === c[0]); return !own || (own.u < 0.52 && chosen.indexOf(own) > chosen.indexOf(p) && own.t[0] !== "heir"); }); if (!cand.length || objections.length || p.u < 0.42) continue; const c = cand[(T + A.hash(p.t[0])) % cand.length]; used.add(c[0]); objections.push({ role: c[0], c, to: p }); }
    for (const p of chosen) if (!used.has(p.role)) { const ord = p.t[2](S); speakAs(p.role, p.t[0], p.t[3], p.t[4] ? p.t[4](S) : null, ord, p.u, p.t[0]); }
    for (const q of objections) { const e = speakAs(q.role, "against " + q.to.t[5], q.c[1], null, q.c[2](S), q.to.u * 0.92); e.against = q.to.role; }
    if (backed.size > 1) for (const e of picks) if (e.topic === "heir") { const other = picks.find((q) => q !== e && q.topic === "heir" && q.orders && e.orders && q.orders[0].id !== e.orders[0].id); if (other) e.against = other.role; }
    return picks.sort((a, b) => b.urge - a.urge);
  }

  /* ---------------------------------------------------------------- *
   *  Lines that fit any age. Before writing, envoys come on foot with gifts, tokens and messages learned by heart.
   * ---------------------------------------------------------------- */
  const more = (to, from) => { for (const k in from) to[k].push(...from[k]); };
  more(LINES, {
    "war land": ["We have more children than fields. {You} have more fields than children."],
    "war ally": ["We cut a stick in two with {friend}. Today they sent us their half.", "Someone from {friend} arrived without shoes and asked us to come. So we are coming."],
    "hold kin": ["Our ruler's aunt lives in {your} capital. She sends us jam, and opinions."],
    "break grudge": ["We ate from one bowl with {you}. Since then: {memory}. We have broken the bowl.", "We gave {you} our word, and we are taking it home. {memory}."],
    "break need": ["Our promise to {you} was made on a full stomach. We are sorry. We are also hungry."],
    "break ambition": ["We promised {you} peace for as long as the oak stood. {ruler} has been looking at the oak."],
    "offer nap": ["We have brought a stick, to be broken in two. One half for {you}, one half for us, and nobody has to fight."],
    "offer friend defence": ["If somebody hits {you}, we will come. If somebody hits us, please do the same. Shall we shake hands on it?"],
    "offer tribute take": ["We walked past {you} yesterday with our whole army, only to stretch our legs. A small gift would be polite.", "{You} have a great deal, and a low fence. We could be the fence, for a share."],
    "offer tech": ["One of ours can do a thing that none of {you} can. Send us something shiny, and we will send {you} our teacher."],
    "gift friend": ["This is only a basket with something in it. {You} looked as if {you} could use a basket."],
    "home farm": ["Everyone who can hold a hoe is holding one. Some are holding it the wrong way round."],
    "home law": ["There is a new rule here: {law}. It was shouted in the square until everyone had stopped arguing."]
  });
  more(WHY.yes, {
    hunger: ["Yes. The children were listening behind the door, and they have already told everyone."], match: ["Good. Those two have been meeting at the ford for a year, and thought that nobody knew."], trade: ["Come to the ford at the new moon. Bring what you have too much of, and so will we."],
    quiet: ["We have eaten your envoy's bread, and he has eaten ours. That settles it."], weary: ["Yes. Let everyone go home and see who is left."], gift: ["We passed it around the fire. Everybody wanted to hold it. Thank you."]
  });
  more(WHY.no, {
    city: ["People live there. We asked them, and they would rather go on living there as ours."], tribute: ["We give gifts. We do not give them on demand."], secret: ["It took us a very long time to find that out. You may start now."],
    already: ["We shook hands on that already. Yours was cold."], atwar: ["You are throwing spears at us with one hand. Come back when that hand is empty.", "First peace. Then presents."], pride: ["{ruler} listened to your envoy to the end, and then asked for him to be shown the longest way home."]
  });
  more(WHY.but, { gold: ["Put {sum} of gold on top, and we will stop looking at it like that."] });
  const T_ = (role, key) => TOPICS[role].find((t) => t[0] === key)[3], say_ = (role, key, lines) => T_(role, key).push(...lines);
  say_("Steward", "empty chest", ["I keep the gold in a pot now. A small pot. There is room in it for the spoon.", "We make too little that anybody else would want. Put more hands to clay and wool, and I may smile by autumn.", "Everyone here can grow a turnip. Nobody has ever crossed a river to buy our turnips. We need makers."]);
  say_("Steward", "famine", ["I have started cutting the bread myself. Nobody likes me now, but the slices are equal."]);
  say_("Marshal", "ally calls", ["{f} are under attack, and we gave them our hand. I would like to keep the hand.", "A boy ran here from {f}. Two days, no shoes. I told him that we would think about it. I did not enjoy that."]);
  say_("Marshal", "too many spears", ["We have more guards than things to guard. Yesterday two of them guarded a duck."]);
  say_("Chancellor", "letter", ["{n} have sent somebody. He has learned his message by heart, and I made him say it twice, to see whether it changed. I would {say}.", "An envoy from {n} has walked here with a gift under his arm. The gift is better than his shoes, so they want something. I would {say}.", "{n} have sent an old woman to speak for them. That is either an insult or a very good sign. I liked her. All the same, my advice is to {say}.", "The one from {n} has been sitting by our fire for three days. He praises the soup. Nobody praises the soup. I should {say}, before he moves in."]);
  say_("Chancellor", "end war", ["Let me go to {n} with empty hands and a full basket. The hands are for them to look at."]);
  say_("Chancellor", "encircle", ["{n} have been putting out more watchmen on the side that faces {b}. I would take them a ham and mention that we have noticed."]);
  say_("Chancellor", "calm the big one", ["{n} could swallow us. They have not thought of it yet. Let us shake hands with them before they do.", "The strong like to be asked nicely. It costs us a gift and a small bow. I have a bad back, so you would have to bow.", "The Marshal counts spears. I count people who have eaten at our table. Let us invite {n}.", "I propose that we promise {n} peace, loudly and in front of their grandmothers. {r} would never dare to break a promise in front of those.", "{n} are large, and they sleep lightly. I would like us to be the neighbour they do not wake up thinking about."]);
  say_("Chancellor", "mend", ["Our last envoy to {n} was given the seat by the door, in the draught. Let us send another one, with something heavy and yellow in his hands."]);
  say_("Chancellor", "wedding", ["{n} like us this year. Marry somebody to them now. Affection between nations has a short season, like strawberries."]);
  say_("Priest", "war dead", ["I say the names of our dead every evening. It used to be done before the soup was hot."]);
  say_("Priest", "tithe hurts", ["This will surprise you, coming from me. End the tithe. God can wait, and the children cannot."]);
  say_("Scholar", "direction", ["Two of my pupils are not speaking to each other because of {idea}. That is how one knows that it is important!", "I dreamed about {idea}, and woke up with my hands moving. Let me have some people and some mud, and I will show you.", "Everybody laughs at the woman who keeps trying {idea}. I laughed as well. Then I went back the next day, and so should you."]);
  say_("Scholar", "climate", ["The old people say that the river used to reach the split rock. I went and stood on the split rock. It was a long way down. Store food."]);
  say_("Scholar", "no pupils", ["If I am eaten by something, everything we know about the stars goes with me. Give me one pupil. A slow one would do."]);
  say_("Scholar", "school", ["I teach under the big tree. When it rains I teach nobody, and it rains a good deal. Build me a roof."]);
  say_("Scholar", "schools for all", ["The clever children come to me because they live next door. What about the clever ones who live over the hill?", "Let everyone learn, I say. The worst that can happen is that they will argue with us, and they do that already."]);
  say_("Scholar", "heir", ["{h} asked me why the moon follows people home. The others asked me when lunch was. I would choose {h}.", "I showed all of them a trick with a stick and a shadow. {h} stayed until dark to find out how it worked.", "{h} {flaw}, yes. But {he} listens, and then {he} changes {his} mind, and I have not seen that in this house before."]);
  const say2 = (kind, role, lines) => OBJECT[kind].find((c) => c[0] === role)[1].push(...lines);
  say2("war", "Steward", ["A war costs four harvests, and we have grown none of them yet.", "We won the last one. I have the hill we won. It grows thistles.", "An army leaves nothing behind it except children and unpaid bakers."]);
  say2("hold", "Chancellor", ["The Marshal would like to hold. One can also hold a conversation. Let me go to them, unarmed and slightly drunk.", "While the Marshal holds the hill, I might hold somebody's hand on the other side of it."]);
  say2("letter", "Marshal", ["Six envoys, and four of them walk like fighters. Count them again when they leave.", "He bows well, their man. I would like to know who taught him to look at our walls while he does it."]);
  say2("mind", "Steward", ["The Scholar says that it may change the world. I say that it will certainly change supper.", "I asked the Scholar what the new idea is good for. The Scholar said wonder. I cannot store wonder."]);
  say2("gift", "Steward", ["Somebody dug for that gold with his hands. I would ask him before I gave it away.", "The Chancellor gives a gift the way other people throw a stone. I only notice that it is always our stone."]);
  say2("faith", "Scholar", ["The Priest asks the sky for rain. I have only asked it questions. So far neither of us has had an answer.", "I have nothing against prayer. I have tried it on a goat."]);

  A.Minds = { decide, answer, regent, styles, ruler, heirs, counsel, label, _read: read, _character: character, _lines: LINES, _why: WHY, _needs: (l) => needs(l).map((t) => t[0]), _fits: fits, _quirks: QUIRKS, _flaws: FLAWS, _pitch: PITCH, _doubt: DOUBT, _topics: TOPICS, _object: OBJECT };
})(typeof window !== "undefined" ? window : globalThis);
