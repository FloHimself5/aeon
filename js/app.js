// The interface: opening, growing, watching, reading, ending. Owns all state.
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const $ = (id) => document.getElementById(id);
  const YEARS = 10000, DEFAULT = "Ember", FORMING = 9000;
  const MOOD = { dawn: "#dfbd90", growth: "#b9bf87", golden: "#e4c06c", strife: "#dd9172", dark: "#aca598", industrial: "#cca181", stellar: "#cfd3bb" };
  const SPEEDS = [{ n: "Patient", v: 3, w: 1 }, { n: "Steady", v: 8, w: 1 }, { n: "Brisk", v: 30, w: 2 }, { n: "Swift", v: 120, w: 4 }, { n: "Rushing", v: 450, w: 5 }];
  const TIERS = ["camp", "village", "town", "city", "great city", "metropolis"];
  const TRAITS = { warlike: "Warlike", seafaring: "Seafaring", devout: "Devout", inventive: "Inventive", mercantile: "Mercantile" };
  const WORDS = ["water", "sun", "mountain", "home", "star", "death", "bread", "friend"];
  const still = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  // ---------- small helpers ----------
  function el(tag, cls, ...kids) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (tag === "button") e.type = "button";
    for (const k of kids) if (k != null && k !== false && k !== "") e.append(k); // strings become text nodes
    return e;
  }
  const svg = (tag, at) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
  const num = (x) => Math.floor(x).toLocaleString("en-US");
  function people(x) {
    x = Math.max(0, x || 0);
    if (x >= 1e9) return (x / 1e9).toFixed(x < 1e10 ? 1 : 0) + " billion";
    if (x >= 1e6) return (x / 1e6).toFixed(x < 1e7 ? 1 : 0) + " million";
    if (x >= 1e4) return num(Math.round(x / 1e3) * 1e3);
    if (x >= 1000) return num(Math.round(x / 100) * 100);
    return num(Math.round(x));
  }
  const tick = () => new Promise((r) => { // lets the browser paint, and still resolves in a hidden tab
    let done = false; const go = () => { if (!done) { done = true; r(); } };
    requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120);
  });
  const attempt = (what, f, fallback) => { try { const v = f(); return v === undefined ? fallback : v; } catch (e) { console.warn("Aeon: " + what, e); return fallback; } };
  const clean = (s) => String(s || "").normalize("NFC").replace(/\s+/g, " ").trim().slice(0, 40);
  const key = (name) => clean(name).toLowerCase();

  // ---------- colour: the interface takes its tint from the planet ----------
  const rgb = (hex) => { const v = parseInt(String(hex).slice(1), 16) || 0; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
  const hexOf = (c) => "#" + c.map((x) => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return hexOf(a.map((x, i) => x + (b[i] - x) * t)); };
  const lum = (hex) => { const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const x = lum(a) + 0.05, y = lum(b) + 0.05; return x > y ? x / y : y / x; };
  const lift = (c, on, want) => { for (let i = 0; i < 24 && contrast(c, on) < want; i++) c = mix(c, "#fff8ea", 0.1); return c; };
  const sink = (c, max) => { for (let i = 0; i < 40 && lum(c) > max; i++) c = mix(c, "#000000", 0.12); return c; };
  const light = (hex, t) => mix(hex, "#f6ecd6", t);
  const OWN = { ocean: "#2a3a36", land: "#7d7a45", atmosphere: "#d9c8a4", accent: "#d3ae6a", sky: "#120d09" };
  let C = {};
  function tint(p) { // warm neutrals first, leaning towards whatever this planet is made of
    const q = {}; for (const k in OWN) q[k] = p && /^#[0-9a-f]{6}$/i.test(p[k]) ? mix(OWN[k], p[k], k === "accent" ? 0.45 : 0.3) : OWN[k];
    const deep = sink(mix(q.sky, "#120c07", 0.5), 0.0045), sea = sink(mix(q.ocean, "#1f160d", 0.72), 0.011);
    C = {
      deep, sea, shelf: sink(mix(q.ocean, "#33261a", 0.6), 0.03), rule: mix(sea, "#c9ad7c", 0.26), edge: lift(mix(q.atmosphere, "#4a3a26", 0.42), sea, 3.6),
      foam: mix("#f5ecda", q.atmosphere, 0.1), mist: lift(mix("#c9bca4", q.atmosphere, 0.25), sea, 7.5), sand: lift(q.accent, sea, 7.6),
    };
    for (const k in C) document.documentElement.style.setProperty("--" + k, C[k]);
    const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = C.deep;
  }
  // Peoples are painted in natural pigments. The colour is also written to civ.color before the globe is
  // built, so borders, realms, sigils, names and the river always agree.
  const PIGMENTS = ["#b4503c", "#d3a044", "#7f9150", "#5e8494", "#8a5f3c", "#e0c892", "#87506a", "#5f9a86", "#d17f50", "#55658c", "#cf9c88", "#a8a878", "#73403a", "#a9b7b4", "#b98a2e", "#8f7f9c"];
  function toLab(hex) {
    const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
    return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
  }
  function paintPeoples(w, kept) {
    const r = A.rng(w.seed + ":pigments"), labs = PIGMENTS.map(toLab), used = new Map(), given = new Map(), gap = (a, b) => Math.hypot(labs[a][0] - labs[b][0], (labs[a][1] - labs[b][1]) * 1.6, (labs[a][2] - labs[b][2]) * 1.6);
    const until = (c) => (c.died == null ? YEARS : c.died), size = (id) => Math.max(...w.pops.get(id));
    w.tone = new Map();
    const paint = (id, k) => { given.set(id, k); used.set(k, (used.get(k) || 0) + 1); w.tone.set(id, PIGMENTS[k]); w.civ.get(id).color = PIGMENTS[k]; };
    if (kept) for (const c of w.history.civs) { const o = kept.civ.get(c.id), k = o && o.name === c.name && o.born === c.born && c.born <= kept.until ? PIGMENTS.indexOf(kept.tone.get(c.id)) : -1; if (k >= 0) paint(c.id, k); } // a nudge must not repaint the living
    for (const id of w.order.slice().sort((a, b) => size(b) - size(a))) {
      if (given.has(id)) continue; // the largest choose first
      const c = w.civ.get(id), at = w.order.indexOf(id); let best = 0, score = -1e9;
      PIGMENTS.forEach((_, k) => {
        let v = r() * 0.05 - 0.09 * (used.get(k) || 0), near = 1;
        given.forEach((g, o) => { const d = w.civ.get(o); if (d.born < until(c) && c.born < until(d)) { const q = gap(k, g); near = Math.min(near, Math.abs(w.order.indexOf(o) - at) < 4 ? q : q * 1.5); } });
        v += Math.min(near, 0.35) * 1.6; if (v > score) { score = v; best = k; }
      });
      paint(id, best);
    }
  }
  const tone = (id) => (W && W.tone.get(id)) || C.mist;

  // ---------- state ----------
  const S = { phase: "intro", name: DEFAULT, year: 0, playing: false, speed: 1, cinema: false, mode: "living", sel: null, panel: null, filterCiv: null, turningOnly: false, rank: true, follow: null, war: null, asks: [] };
  let W = null; // everything belonging to the current world
  let growing = 0, last = 0, clock = 0, music = null, musicOn = false, bare = false, endingShut = false, forming = 0;

  // ---------- growing a world ----------
  const STAGES = ["Raising land from the sea", "Letting ten thousand years happen", "Painting the river of peoples", "Lighting the globe"];
  function stage(i, frac) {
    [...$("stages").children].forEach((li, j) => {
      li.className = j < i ? "done" : j === i ? "doing" : "";
      li.textContent = STAGES[j] + (j === i && frac != null ? ", " + Math.round(frac * 100) + "%" : "");
    });
    if (frac == null && STAGES[i]) $("grow-status").textContent = STAGES[i];
  }

  // Everything the interface needs to know about a history. Runs again after each nudge.
  async function prepare(w, history, my) {
    const kept = w.tone && w.keepUntil != null ? { tone: w.tone, civ: w.civ, until: w.keepUntil } : null;
    w.history = history; w.civ = new Map(); w.city = new Map(); w.own = null;
    history.civs.forEach((c) => w.civ.set(c.id, c));
    history.cities.forEach((c) => w.city.set(c.id, c));
    w.events = history.events;
    w.turns = w.events.filter((e) => e.weight >= 5);
    if (w.turns.length < 8) w.turns = w.events.filter((e) => e.weight >= 4);
    const lastEvent = w.events[w.events.length - 1]; // the closing event is told by the ending card
    if (lastEvent && lastEvent.year >= YEARS) w.turns = w.turns.filter((e) => e !== lastEvent);
    w.turnSet = new Set(w.turns);
    // sample every people every 50 years: this feeds the timeline
    const N = (w.samples = 201), pops = (w.pops = new Map()); let t0 = performance.now();
    for (let k = 0; k < history.civs.length; k++) {
      const c = history.civs[k], a = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const y = i * 50;
        if (y < c.born - 50 || (c.died != null && y > c.died)) continue;
        a[i] = Math.max(0, history.civStats(c.id, y).pop || 0);
      }
      pops.set(c.id, a);
      if (performance.now() - t0 > 40) { stage(2, k / history.civs.length); await tick(); if (my !== growing) return false; t0 = performance.now(); }
    }
    w.total = new Float32Array(N);
    pops.forEach((a) => a.forEach((v, i) => (w.total[i] += v)));
    w.maxPop = Math.max(1, ...w.total);
    riverShape(w);
    // the parts worth slowing down for: wars that matter, and cities coming of age
    w.wars = history.wars || []; w.warOf = new Map(w.wars.map((q) => [q.id, q])); w.eventOf = new Map(history.events.map((e) => [e.id, e]));
    for (const q of w.wars) { const i = clamp(Math.round(q.start / 50), 0, N - 1), pa = (pops.get(q.a) || [])[i] || 0, pb = (pops.get(q.b) || [])[i] || 0; q.share = (pa + pb) / Math.max(1, w.total[i]); q.cast = q.share * (0.5 + (q.battles || []).length / 6) * (0.4 + Math.min(1, (2 * Math.min(pa, pb)) / Math.max(1, Math.max(pa, pb)))); }
    if (!(await risingCities(w, my))) return false;
    castScenes(w);
    // order bands so that successor states flow beside the people they came from
    w.order = [];
    const kids = (id) => history.civs.filter((c) => (c.parent == null ? null : c.parent) === id).sort((a, b) => a.born - b.born);
    const walk = (c) => { const k = kids(c.id); k.slice(0, k.length >> 1).forEach(walk); w.order.push(c.id); k.slice(k.length >> 1).forEach(walk); };
    kids(null).forEach(walk);
    history.civs.forEach((c) => { if (!w.order.includes(c.id)) w.order.push(c.id); });
    paintPeoples(w, kept);
    w.big = w.wars.slice().sort((a, b) => b.cast - a.cast).slice(0, Math.max(12, Math.round(w.wars.length * 0.3)));
    w.castMid = w.big.length ? w.big[w.big.length - 1].cast : 0;
    w.firstCity = history.cities.reduce((m, c) => (!m || c.founded < m.founded ? c : m), null);
    w.firstBorn = Math.max(0, w.firstCity ? w.firstCity.founded : Math.min(...history.civs.map((c) => c.born)));
    // eras as runs of equal name
    w.eras = []; w.told = w.told || new Set();
    for (let y = 0; y <= YEARS; y += 25) { const e = history.era(y), l = w.eras[w.eras.length - 1]; if (l && l.name === e.name && l.mood === e.mood) l.to = y; else w.eras.push({ name: e.name, mood: e.mood, from: y, to: y }); }
    return true;
  }

  const flat = (asks) => asks.flatMap((q) => q.nudges);
  async function grow(name, quiet, asks, before) {
    const my = ++growing, seed = key(name);
    const step = async (i) => { stage(i); if (quiet) $("seed-note").textContent = STAGES[i] + "…"; await tick(); return my === growing; };
    for (const m of ["World", "Culture", "History"]) if (!A[m]) throw new Error("part");
    if (!(await step(0))) return null;
    const world = A.World.create(seed);
    if (!(await step(1))) return null;
    const history = A.History.create(world, seed, flat(asks || []));
    if (!(await step(2))) return null;
    const w = { name, seed, world, history, civ: new Map(), city: new Map(), own: null, labels: new Map(), asks: asks || [] };
    if (!(await prepare(w, history, my))) return null;
    if (!(await step(3))) return null;
    w.canvas = document.createElement("canvas");
    w.canvas.setAttribute("role", "img");
    w.canvas.setAttribute("aria-label", "The globe of " + name);
    w.canvas.className = "coming";
    $("globe").append(w.canvas);
    w.view = A.Render ? attempt("globe", () => A.Render.create(w.canvas, world, history), null) : null;
    $("globe-note").hidden = !!w.view;
    if (!w.view) { w.canvas.remove(); $("globe-note").textContent = "The globe could not be drawn in this browser. The timeline, chronicle and peoples still work."; }
    await tick();
    if (my !== growing) { attempt("dispose", () => w.view && w.view.dispose()); w.canvas.remove(); return null; }
    if (before) { await before(); if (my !== growing) { attempt("dispose", () => w.view && w.view.dispose()); w.canvas.remove(); return null; } }
    retire(W, !!before); W = w; clearSim();
    tint(w.view && w.view.palette);
    wire(w);
    stage(4);
    S.sel = null; S.filterCiv = null; feedKey = ""; endingShut = false;
    newMusic(w); // still behind the growing screen, so the first start() cannot hitch a camera move
    return w;
  }

  function retire(old, swift) { // the old planet dissolves into the new one's dust, then is let go
    $("labels").replaceChildren();
    if (!old) return;
    if (!swift) old.canvas.classList.add("going"); old.canvas.style.pointerEvents = "none";
    setTimeout(() => { attempt("dispose", () => old.view && old.view.dispose()); old.canvas.remove(); }, still.matches ? 0 : swift ? 950 : 1700);
  }
  const reveal = (w) => { void w.canvas.offsetWidth; w.canvas.classList.remove("coming"); };

  async function risingCities(w, my) { // the year each city first reaches each higher tier
    w.rises = []; if (typeof w.history.cityState !== "function") return true;
    let t0 = performance.now();
    for (const c of w.history.cities) {
      let best = 2; const end = c.died == null ? YEARS : c.died;
      for (let y = c.founded; y < end; y += 40) { const q = w.history.cityState(c.id, y); if (q && q.tier > best) { best = q.tier; w.rises.push({ year: y, city: c.id, tier: best }); } }
      if (performance.now() - t0 > 40) { await tick(); if (my !== growing) return false; t0 = performance.now(); }
    }
    w.rises.sort((a, b) => a.year - b.year); return true;
  }
  function castScenes(w) { // what cinematic mode shows: wars and growing cities first, the other turning points between them
    const all = [], room = (y, d) => all.every((q) => Math.abs(q.year - y) > d);
    for (const e of w.turns) if (e.weight >= 5 || e.year < 1200) if (room(e.year, 30)) all.push({ year: e.year, e });
    for (const q of w.wars.slice().sort((a, b) => b.cast - a.cast).slice(0, 60)) { if (all.filter((x) => x.war).length < 26 && all.every((x) => q.start > (x.war ? x.war.end : x.year) + 15 || (x.war ? q.end : q.start) < x.year - 15)) all.push({ year: q.start, war: q }); }
    const firsts = new Set();
    for (const u of w.rises.filter((u) => { const f = u.tier >= 4 || !firsts.has(u.tier); firsts.add(u.tier); return f; }).sort((a, b) => b.tier - a.tier)) if (all.filter((x) => x.rise).length < 16 && all.every((x) => u.year > (x.war ? x.war.end : x.year) + 20 || u.year < x.year - 30)) all.push({ year: u.year, rise: u });
    for (const e of w.turns) if (all.every((x) => e.year > (x.war ? x.war.end : x.year) + 25 || e.year < x.year - 25)) all.push({ year: e.year, e });
    w.scenes = all.sort((a, b) => a.year - b.year);
  }

  function wire(w) {
    const v = w.view; if (!v) return;
    attempt("mode", () => v.setMode(S.mode));
    v.on("pick", (p) => {
      if (S.phase !== "main" || !p || forming) return;
      if (p.city != null) select({ type: "city", id: p.city });
      else if (p.civ != null && p.civ >= 0 && S.mode === "peoples") select({ type: "civ", id: p.civ });
      else if (p.cell != null && p.cell >= 0) select({ type: "cell", id: p.cell });
    });
    v.on("hover", (p, x, y) => {
      const t = $("tip");
      if (S.phase !== "main" || !p || bare || forming || S.cinema) { t.hidden = true; return; }
      const b = A.World.BIOMES[w.world.biome[p.cell]], city = w.city.get(p.city), civ = w.civ.get(p.civ);
      const say = city ? city.name + (civ ? ", " + civ.name : "") : cap(b && b.name) + (civ ? ", held by the " + civ.name : "");
      const r = w.canvas.getBoundingClientRect();
      t.textContent = say; t.hidden = !say;
      t.style.transform = "translate(" + clamp(r.left + x + 16, 8, innerWidth - t.offsetWidth - 8) + "px," + clamp(r.top + y + 18, 8, innerHeight - t.offsetHeight - 8) + "px)";
    });
    w.canvas.addEventListener("pointerdown", () => { $("tip").hidden = true; closeMenu(); });
  }

  // ---------- phases ----------
  function phase(p) {
    S.phase = p; document.body.dataset.phase = p;
    $("growing").hidden = p !== "growing";
    $("ui").hidden = p !== "main";
    if (p !== "main") { $("tip").hidden = true; setBare(false); }
  }
  const seen = { // which worlds have already had their first, cinematic, showing
    list: attempt("storage", () => JSON.parse(localStorage.getItem("aeon:seen") || "[]"), []),
    has(k) { return Array.isArray(this.list) && this.list.includes(k); },
    add(k) { if (this.has(k)) return; this.list = (Array.isArray(this.list) ? this.list : []).concat(k).slice(-60); try { localStorage.setItem("aeon:seen", JSON.stringify(this.list)); } catch (e) { /* private mode */ } },
  };

  async function begin(name, resume) {
    name = clean(name);
    if (!name) { $("seed-note").textContent = "Type any word first."; $("seed").focus(); return; }
    S.name = name;
    $("grow-word").textContent = name;
    // the old planet melts back to dust while the new one is worked out; the new one starts from that very picture
    if (S.phase === "main") introYear = S.year;
    const melt = !resume && W && W.view && typeof W.view.outro === "function" && !still.matches ? attempt("outro", () => W.view.outro(2600), null) : null;
    let from = null; const melted = async () => { if (!melt || !W || !W.view) return; await Promise.race([melt, new Promise((q) => setTimeout(q, 5000))]); from = attempt("handoff", () => W.view.handoff(), null); };
    const asks = resume && Array.isArray(resume.asks) ? resume.asks : [];
    stopAsking(); quietReply(); closeRenew();
    if (!(W && W.seed === key(name) && !W.asks.length && !asks.length)) {
      S.playing = false; showEnding(false); clearBeat(); if (S.panel) closePanel();
      $("grow-error").hidden = true; $("stages").hidden = false;
      phase("growing");
      let w = null;
      try { w = await grow(name, false, asks, melted); } catch (e) { return growFailed(e); }
      if (!w) return;
    } else if (melt) {
      const my = ++growing; $("grow-error").hidden = true; $("stages").hidden = true; phase("growing"); await melted(); if (my !== growing) return;
    }
    S.asks = W.asks = asks.slice(); countNudges();
    W.name = name; $("world-name").textContent = name;
    S.year = resume ? clamp(+resume.year || 0, 0, YEARS) : 0;
    S.panel = null; S.sel = null; S.filterCiv = null; feedKey = ""; endingShut = false; clearBeat();
    phase("main");
    renderPanel(); setMode(S.mode); T.w = 0; sizeTimeline(); setPlaying(false);
    if (from) W.canvas.classList.add("swift");
    reveal(W);
    if (resume) {
      setCinema(!!resume.cinema);
      if (resume.follow != null && W.city.has(resume.follow)) followCity(resume.follow);
      if (resume.war != null && W.warOf.has(resume.war)) watchWar(resume.war);
      if (resume.sel) select(resume.sel, true);
      setPlaying(!!resume.playing); paint(true); return;
    }
    setCinema(!seen.has(W.seed)); seen.add(W.seed);
    paint(true);
    // the planet forms first, alone; the interface arrives as it ends
    const me = W, can = me.view && typeof me.view.intro === "function" && !still.matches;
    say({ when: "Before the first year", title: me.name, line: LAND[me.world.archetype] || "A small planet, and no one on it yet." });
    if (can) {
      forming = clock + FORMING; document.body.classList.add("forming"); rate = 0;

      attempt("intro", () => me.view.intro(FORMING, from ? { from } : undefined));
    } else formed();
  }
  function formed() {
    forming = 0; document.body.classList.remove("forming");
    if (S.phase !== "main" || !W) return;
    setTimeout(() => { if (!beat && !forming) hush(); }, 1800);
    if (W.firstCity && W.view && !still.matches) attempt("fly", () => W.view.flyTo(W.firstCity.cell, { ms: 5000, distance: 1.5 })); // down to where the first fires will be lit
    setPlaying(!still.matches);
    $("play").focus({ preventScroll: true, focusVisible: false });
  }

  function growFailed(e) {
    console.error(e);
    phase("growing");
    $("stages").hidden = true; $("grow-error").hidden = false;
    $("grow-error").firstElementChild.textContent = e && e.message === "part" ? "A part of Aeon did not load, so no world can grow yet. Reload the page to try again." : "This world came apart while it was growing. Another word should do better.";
    $("grow-back").focus();
  }

  function toIntro() {
    stopAsking(); quietReply(); closeRenew();
    growing++; forming = 0; document.body.classList.remove("forming");
    S.panel = null; S.sel = null; if (W && W.view) attempt("select", () => W.view.select(null));
    renderPanel(); closeMenu(); setPlaying(false); clearBeat(); showEnding(false);
    hush(); if (S.war != null) watchWar(null); S.follow = null;
    phase("intro"); introYear = S.year >= YEARS ? 0 : S.year;
    $("seed").value = ""; $("seed-note").textContent = "";
    $("seed").focus({ preventScroll: true });
  }

  // ---------- time ----------
  function setPlaying(on) {
    if (on && S.year >= YEARS) { S.year = 0; endingShut = false; feedKey = ""; }
    S.playing = on; document.body.classList.toggle("playing", on);
    $("play").setAttribute("aria-label", on ? "Pause" : "Play");
  }
  function setYear(y, from) {
    S.year = clamp(y, 0, YEARS); feedKey = ""; clearBeat();
    if (S.year < YEARS) endingShut = false;
    if (from !== "drag") paint(true);
  }
  function setSpeed(i) {
    S.speed = clamp(i, 0, SPEEDS.length - 1);
    const s = SPEEDS[S.speed];
    $("speed").textContent = s.n; $("speed").setAttribute("aria-label", "Speed: " + s.n.toLowerCase() + ", about " + s.v + " years a second. Change speed");
    [...$("speeds").children].forEach((b, j) => b.setAttribute("aria-pressed", j === S.speed));
    feedKey = "";
  }
  // Pace. The chosen speed is what a war or an eventful decade runs at; quiet centuries pass faster,
  // and the great moments slower. The two fastest speeds are left alone.
  let asking = null, rate = 0, rateSent = -1, slowUntil = 0, dull = false, dullAt = -1;
  function pace() {
    const base = SPEEDS[S.speed].v, y = S.year;
    if (asking) return 0;
    if (beat) return Math.min(base, beat.war ? 1.6 : 0.5);
    if (S.speed >= 3) return base;
    const first = W.firstBorn;
    if (y < first - 12) return Math.max(base, Math.min((first - y) * 0.7 + 4, Math.max(8, first / 5))); // empty millennia hurry by, then ease into the first fires
    if (y < first + 40) return Math.min(base, 5);
    const q = watched(); if (q && y <= q.end) return clamp((q.end - q.start) / 24, 0.6, Math.max(base, 3));
    if (clock < slowUntil) return base * 0.4;
    if (Math.abs(y - dullAt) > 1) { dullAt = y; dull = quiet(y); }
    return dull ? base * (S.follow != null ? 2 : 5) : base;
  }
  function quiet(y) { // nothing large under way, and nothing about to begin
    for (const q of W.big) if (q.start < y + 14 && q.end > y) return false;
    for (const e of W.turns) if (e.year > y - 6 && e.year < y + 14) return false;
    if (S.follow != null) for (const u of W.rises) if (u.city === S.follow && Math.abs(u.year - y) < 12) return false;
    return true;
  }
  function sendRate(r) { if (W.view && typeof W.view.setTimeRate === "function" && (r = Math.max(r, 0.05)) && Math.abs(r - rateSent) > 0.02 * Math.max(rateSent, 0.2)) { rateSent = r; attempt("rate", () => W.view.setTimeRate(r)); } }
  function jump(dir) {
    if (!W) return;
    const t = W.turns, y = S.year;
    const e = dir > 0 ? t.find((e) => e.year > y + 0.5) : t.slice().reverse().find((e) => e.year < y - (S.playing ? 60 : 0.5));
    if (!e) { setYear(dir > 0 ? YEARS : 0); return; }
    setYear(e.year); announce(e); slowUntil = clock + 4000;
    if (S.cinema) startBeat({ year: e.year, e }); else face(e, true);
  }
  const cellOf = (e) => {
    if (e.cell != null && e.cell >= 0) return e.cell;
    const c = W.city.get(e.city); if (c) return c.cell;
    const v = W.civ.get(e.civ); return v ? v.capital : null;
  };
  const far = (d) => { const b = $("stage"); return d * Math.max(1, (0.98 * b.offsetHeight) / Math.max(1, b.offsetWidth)); }; // same share of a narrow screen as of a wide one
  function face(e, pulse, ms, distance) {
    const cell = cellOf(e); if (cell == null || !W.view) return;
    attempt("fly", () => W.view.flyTo(cell, { ms: still.matches ? 0 : ms || 1600, distance: far(distance || 2.9) }));
    if (pulse) attempt("pulse", () => W.view.pulse(cell, e.type));
  }
  const announce = (e) => { $("live").textContent = "Year " + num(e.year) + ". " + e.title; };
  function indexAt(y) { // number of events with year <= y
    let a = 0, b = W.events.length;
    while (a < b) { const m = (a + b) >> 1; if (W.events[m].year <= y) a = m + 1; else b = m; }
    return a;
  }

  // ---------- cinematic mode ----------
  // A beat: the camera drifts to a turning point, time nearly stops, a title appears and clears.
  let beat = null, beatEnd = -1e9;
  const LAND = {
    supercontinent: "All its land in one piece, and the sea around it.", twins: "Two great lands, and a sea between them.", archipelago: "Islands, and the water that joins them.",
    innersea: "Lands gathered around a sea of their own.", scattered: "Its lands lie scattered, each out of sight of the next.", spine: "One long land, with mountains down its back.", shattered: "A broken coast, and a hundred ways to sail it.",
  };
  const firstLine = (t) => { const m = /^.+?[.!?](?=\s|$)/.exec(t || ""); return m ? m[0] : t || ""; };
  function say(m) {
    const box = $("moment");
    box.replaceChildren(el("p", "when", m.when), el("p", m.title.length > 34 ? "what long" : "what", m.title), el("p", "line", m.line));
    box.classList.add("on"); document.body.classList.add("beating");
  }
  function hush() { $("moment").classList.remove("on"); document.body.classList.remove("beating"); }
  function startBeat(q) { // q is a scene: {year, e} or {year, war} or {year, rise}
    clearBeat();
    const e = q.e || (q.war && W.eventOf.get(q.war.eventId)), delay = still.matches ? 0 : 1300;
    beat = { year: q.year, when: "Year " + num(q.year), show: clock + delay, hide: clock + (q.rise ? 6200 : 7000), on: false, war: q.war, cell: null, type: e ? e.type : "city" };
    if (q.war) {
      Object.assign(beat, { title: q.war.name || (e && e.title) || "War", line: e ? firstLine(e.text) : pair(q.war) });
      watchWar(q.war.id, true);
    } else if (q.rise) {
      const c = W.city.get(q.rise.city), f = W.civ.get((W.history.cityState(c.id, q.year) || {}).owner);
      Object.assign(beat, { title: c.name, line: (q.rise.tier >= 5 ? "It has outgrown every word for city. " : "It is " + a(TIERS[q.rise.tier]) + " now. ") + people(W.history.cityPop(c.id, q.year)) + " people" + (f ? ", under the " + f.name : "") + ".", cell: c.cell });
      if (W.view && !still.matches) attempt("fly", () => W.view.flyTo(c.cell, { ms: 3200, distance: 1.4 }));
    } else {
      Object.assign(beat, { title: e.title, line: firstLine(e.text), cell: cellOf(e) });
      if (!still.matches) face(e, false, 3000, e.weight >= 5 ? 2.9 : 3.15); // close enough to see, far enough to keep the limb
    }
  }
  function runBeat() {
    if (!beat) return;
    if (!beat.on && clock >= beat.show) { beat.on = true; say(beat); if (W.view && beat.cell != null) attempt("pulse", () => W.view.pulse(beat.cell, beat.type)); }
    if (clock >= beat.hide) { beatEnd = clock; clearBeat(); }
  }
  function clearBeat() { if (beat && beat.on) hush(); beat = null; if (S.phase === "main" && !forming) hush(); }
  function setCinema(on) {
    S.cinema = on; document.body.classList.toggle("cinema", on);
    $("cinema").setAttribute("aria-checked", on);
    if (on && S.panel) closePanel();
    if (!on) { clearBeat(); if (warAuto) watchWar(null); }
    feedKey = "";
  }
  function handBack(ev) { // the viewer has taken hold: no more steering
    if (!S.cinema || S.phase !== "main" || forming) return;
    const t = ev.target, keep = t && t.closest && t.closest("#cinema,#play,#speed,#sound-group,#ask,#reply,#open-nudges,#renew,#new-world,#menu,#help,#help-open,#ending,#next,#prev,#speeds,#rank-close,#unhide,#hide");
    if (keep) return;
    
    setCinema(false);
  }

  let cueAt = 0, introYear = 0;
  function crossed(from, to) { // what happened during this frame
    let pulses = 0;
    for (let i = indexAt(from), n = indexAt(to); i < n; i++) {
      const e = W.events[i], turn = W.turnSet.has(e);
      if (W.view && pulses < 4 && (e.weight >= 2 || S.speed <= 1)) { const c = cellOf(e); if (c != null) { attempt("pulse", () => W.view.pulse(c, e.type)); pulses++; } }
      if (musicOn && (turn || (e.weight >= 3 && clock > cueAt))) { cueAt = clock + 1600; attempt("cue", () => music.cue(e.type, e.weight)); }
      if (turn) { announce(e); slowUntil = clock + 5000; }
      if (e.nudge != null && !W.told.has(e.nudge)) { W.told.add(e.nudge); slowUntil = clock + 7000; if (!asking) reply(num(e.year) + ". " + e.title + ". " + firstLine(e.text), nudgeActions(), 9000); }
    }
    if (S.cinema && !asking && S.speed < 4) for (const q of W.scenes) {
      if (q.year <= from || q.year > to) continue;
      if (clock - beatEnd < 2500 && !(q.e && q.e.weight >= 5)) continue;
      const on = watched(); if (on && S.year < on.end && !(q.e && q.e.weight >= 5)) continue; // let the war finish
      startBeat(q); return q.year; // stop the clock on the moment itself
    }
    return to;
  }

  let slowTick = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; clock = now;
    if (!W) return;
    if (S.phase === "intro" || S.phase === "growing") { // the world behind the opening lives too, from its own beginning
      if (forming) { if (clock >= forming) forming = 0; }
      else if (still.matches) introYear = 6400;
      else introYear = (introYear + dt * 24) % YEARS;
      if (W.view) { attempt("year", () => W.view.setYear(introYear)); sendRate(24); }
      return;
    }
    if (S.phase !== "main") return;
    if (forming) { if (clock >= forming) formed(); return; }
    if (S.playing && !drag) {
      const want = pace();
      rate += (want - rate) * Math.min(1, dt * (want < rate ? 5 : 1.1));
      const y = Math.min(YEARS, S.year + dt * rate); // always a fraction, never a step
      S.year = beat && !beat.war ? Math.min(y, beat.year + 9.9) : beat ? y : crossed(S.year, y);
      sendRate(rate);
      if (S.year >= YEARS && !beat) setPlaying(false);
    }
    runBeat(); if (T.old) drawTimeline();
    paint(false);
  }

  let shownYear = null, sentYear = null;
  function paint(all) {
    if (!W) return;
    if (W.view && (all || sentYear !== S.year)) { attempt("year", () => W.view.setYear(S.year)); sentYear = S.year; }
    const y = Math.floor(S.year);
    if (all || y !== shownYear) { shownYear = y; drawYear(y); drawTimeline(); }
    if (all || clock > slowTick) { slowTick = clock + 220; steady(); }
    placeLabels();
  }
  function drawYear(y) {
    const s = num(y), box = $("year-digits");
    while (box.children.length < s.length) box.prepend(el("b"));
    while (box.children.length > s.length) box.firstChild.remove();
    for (let i = 0; i < s.length; i++) { const b = box.children[i]; if (b.textContent !== s[i]) { b.textContent = s[i]; b.className = s[i] === "," ? "c" : ""; } }
  }
  function steady() { // things that need not change every frame
    const h = W.history, y = S.year, era = h.era(y), pop = h.worldPop(y);
    $("era").textContent = era.name;
    document.documentElement.style.setProperty("--mood", MOOD[era.mood] || MOOD.dawn);
    let alive = 0; h.civs.forEach((c) => { if (c.born <= y && (c.died == null || c.died > y)) alive++; });
    $("count").textContent = pop < 1 ? "No one here" : people(pop) + " people, " + (alive ? alive + (alive === 1 ? " nation" : " nations") : "no nations");
    const t = $("timeline"); t.setAttribute("aria-valuenow", Math.floor(y)); t.setAttribute("aria-valuetext", "Year " + num(y) + ", " + era.name);
    W.own = h.ownerAt(y, W.own || undefined);
    chooseLabels(); drawFeed(); drawSide(); keepClear();
    if (refresh) attempt("panel", refresh);
    if (musicOn) attempt("music", () => { music.setState(moodAt(W, y)); leadVoice(); });
    const end = y >= YEARS && !endingShut && !drag && !beat && !forming;
    if (end !== !$("ending").hidden) showEnding(end);
  }

  // ---------- labels on the globe ----------
  let shown = [];
  function chooseLabels() {
    const w = W, y = S.year, h = w.history, small = innerWidth <= 600, list = [];
    const sum = new Map(), P = w.world.pos;
    for (let i = 0; i < w.own.length; i++) { const o = w.own[i]; if (o < 0) continue; let s = sum.get(o); if (!s) sum.set(o, (s = [0, 0, 0, 0])); s[0] += P[3 * i]; s[1] += P[3 * i + 1]; s[2] += P[3 * i + 2]; s[3]++; }
    const best = new Map();
    for (let i = 0; i < w.own.length; i++) { const o = w.own[i]; if (o < 0) continue; const s = sum.get(o), d = P[3 * i] * s[0] + P[3 * i + 1] * s[1] + P[3 * i + 2] * s[2], b = best.get(o); if (!b || d > b[0]) best.set(o, [d, i]); }
    const isSel = (t, id) => !!S.sel && S.sel.type === t && S.sel.id === id;
    best.forEach((b, id) => {
      const c = w.civ.get(id), n = sum.get(id)[3]; if (!c) return;
      // keep a name where it is until its land has clearly moved
      const old = w.labels.get("p" + id), stay = old && old.cell != null && w.own[old.cell] === id && clock - old.at < 4000;
      list.push({ k: "p" + id, text: c.name, cls: "civ", cell: stay ? old.cell : b[1], pr: 400 + n + (isSel("civ", id) ? 1e6 : 0), color: light(tone(c.id), 0.62), sel: isSel("civ", id) });
    });
    h.cities.forEach((c) => {
      if (c.founded > y || (c.died != null && c.died <= y)) return;
      list.push({ k: "c" + c.id, text: c.name, cls: "city", cell: c.cell, pr: 33 * Math.log10(1 + h.cityPop(c.id, y)) + (isSel("city", c.id) ? 1e6 : 0), color: "", sel: isSel("city", c.id) });
    });
    if (S.sel && S.sel.type === "cell" && S.selName) list.push({ k: "w" + S.sel.id, text: S.selName, cls: "city", cell: S.sel.id, pr: 1e6, color: "", sel: true });
    list.sort((a, b) => b.pr - a.pr);
    const max = S.cinema ? 9 : small ? 11 : 24, now = new Set(), v = w.view, near = v ? list.filter((l) => { const p = v.project(l.cell); return p && p.visible; }) : [];
    shown = near.slice(0, max).map((l) => {
      let L = w.labels.get(l.k);
      if (!L) { L = { node: el("div", "label " + l.cls), on: false }; $("labels").append(L.node); w.labels.set(l.k, L); }
      if (L.cell !== l.cell) { L.cell = l.cell; L.at = clock; }
      if (L.text !== l.text) { L.node.textContent = L.text = l.text; L.w = 0; }
      if (L.color !== l.color) { L.color = l.color; L.node.style.color = l.color; }
      L.civ = l.cls === "civ"; L.pr = l.pr; L.node.classList.toggle("sel", (L.sel = l.sel));
      now.add(l.k); return L;
    });
    w.labels.forEach((L, k) => { if (now.has(k)) { L.gone = 0; return; } if (L.on) { L.on = false; L.node.classList.remove("on"); } if (!L.gone) L.gone = clock; else if (clock - L.gone > 1500) { L.node.remove(); w.labels.delete(k); } });
  }
  let blocked = [], bounds = [0, 0, 1e5, 1e5];
  function keepClear() { // where names may not go: under the interface, or half off the screen
    const o = $("labels").getBoundingClientRect(), x = -o.left, y = -o.top;
    bounds = [x + 4, y + 4, x + innerWidth - 4, y + innerHeight - $("dock").offsetHeight + 14];
    blocked = ["now", "reply", "feed", "ending", "panel", "tools", "menu", "rank", "follow", "war"].concat(beat && beat.on ? "moment" : []).map((id) => $(id).getBoundingClientRect()).filter((r) => r.width && r.height).map((r) => [r.left + x, r.top + y, r.right + x, r.bottom + y]);
  }
  function placeLabels() {
    const v = W.view; if (!v || bare) return;
    // widths are read in one pass, before anything is written
    for (const L of shown) if (!L.w) { L.w = L.node.offsetWidth; L.h = L.node.offsetHeight; }
    const taken = blocked.slice(), b = bounds;
    const free = (r) => r[0] > b[0] && r[2] < b[2] && r[1] > b[1] && r[3] < b[3] && taken.every((t) => r[2] < t[0] || r[0] > t[2] || r[3] < t[1] || r[1] > t[3]);
    // labels already visible go first, so names do not flicker in and out
    const order = shown.slice().sort((a, b) => (b.sel - a.sel) || (b.pr + (b.on ? 60 : 0)) - (a.pr + (a.on ? 60 : 0)));
    for (const L of order) {
      let ok = false, x = 0, y = 0;
      const p = v.project(L.cell);
      if (p && p.visible) {
        const spots = L.civ ? [[-L.w / 2, -L.h / 2], [-L.w / 2, 8], [-L.w / 2, -L.h - 10]] : [[9, -L.h / 2], [-L.w - 9, -L.h / 2], [-L.w / 2, 8]];
        const first = L.on ? L.spot || 0 : 0;
        for (let i = 0; i < 3 && !ok; i++) {
          const j = (first + i) % 3; x = p.x + spots[j][0]; y = p.y + spots[j][1];
          const r = [x - 5, y - 2, x + L.w + 5, y + L.h + 2];
          if (free(r)) { ok = true; L.spot = j; taken.push(r); }
        }
      }
      if (ok) L.node.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
      if (ok !== L.on) { L.on = ok; L.node.classList.toggle("on", ok); }
    }
  }

  // ---------- the latest events, at the left edge ----------
  let feedKey = "", feedAt = 0;
  function drawFeed() {
    const minW = S.playing ? SPEEDS[S.speed].w : 1, out = [], many = S.cinema ? 0 : innerHeight < 700 || innerWidth < 1000 ? 1 : innerHeight < 860 ? 2 : 3;
    for (let i = indexAt(S.year) - 1; i >= 0 && out.length < many; i--) { const e = W.events[i]; if (e.weight >= minW || (S.speed === 3 && W.turnSet.has(e))) out.unshift(e); }
    const k = out.map((e) => e.id).join() + "|";
    if (k === feedKey) return;
    const newest = out[out.length - 1];
    if (feedKey && S.playing && clock < feedAt && !(newest && W.turnSet.has(newest))) return;
    feedAt = clock + 1800; feedKey = k;
    const box = $("feed"), had = box.lastChild && box.lastChild.dataset.id, focused = box.contains(document.activeElement);
    box.replaceChildren(...out.map((e, i) => {
      const lastOne = i === out.length - 1;
      const b = el("button", W.turnSet.has(e) ? "big" : "", el("span", "t", el("span", "y", num(e.year)), e.title), lastOne && el("span", "x", e.text));
      b.dataset.id = e.id;
      if (lastOne && had !== String(e.id)) b.classList.add("fresh");
      b.addEventListener("click", () => face(e, true));
      return b;
    }));
    if (focused && box.lastChild) box.lastChild.focus({ preventScroll: true });
  }

  // ---------- wars, a followed city, and who leads ----------
  const a = (w) => (/^[aeiou]/.test(w) ? "an " : "a ") + w;
  const nameOf = (id) => (W.civ.get(id) || {}).name || "no one";
  const pair = (q) => nameOf(q.a) + " against " + nameOf(q.b);
  const narrow = () => innerWidth <= 600;
  let warAuto = false, warKey = "", warNew = new Map(), warShut = new Set(), warOver = 0, warOpen = false, followWas = null, followNote = "", rankKey = "", rankAt = 0;
  function clearSim() { warAuto = false; warKey = ""; warNew.clear(); warShut.clear(); warOver = 0; warOpen = false; S.war = null; S.follow = null; followWas = null; followNote = ""; rankKey = ""; rankAt = 0; $("rank-list").replaceChildren(); rateSent = -1; }
  const watched = () => (W && S.war != null ? W.warOf.get(S.war) : null);
  const warsNow = (y) => (typeof W.history.warsAt === "function" ? W.history.warsAt(y) : W.wars.filter((q) => q.start <= y && q.end > y));
  function only(name) { // on a phone the planet comes first: one card at a time
    if (!narrow()) return;
    if (name !== "rank") S.rank = false; if (name !== "follow") S.follow = null; if (name !== "war") { warOpen = false; if (S.war != null) watchWar(null); }
  }
  function watchWar(id, auto) {
    if (id != null) { only("war"); if (!auto && S.cinema) { S.war = null; setCinema(false); } }
    S.war = id; warAuto = !!auto && id != null; warKey = ""; warOver = 0; slowTick = 0;
    if (!W || !W.view) return;
    if (typeof W.view.focusWar === "function") attempt("war", () => W.view.focusWar(id));
    else if (id != null && !still.matches) { const q = W.warOf.get(id), at = q && q.battles && q.battles[0] ? q.battles[0].cell : null; if (at != null) attempt("fly", () => W.view.flyTo(at, { ms: 2600, distance: far(2.4) })); }
  }
  const STYLE = { raid: "a war of raids", campaign: "a campaign", siege: "a war of sieges", grind: "a war of attrition", sea: "a war at sea" };
  const won = (id) => "the " + nameOf(id);
  const outcome = (q) => "It ended in " + num(q.end) + ". " + (q.winner == null ? "Neither side won." : cap(won(q.winner)) + " won.");
  function warHead(q) { return el("div", "versus", mark(W.civ.get(q.a), "mini"), el("span", "", nameOf(q.a), el("small", "", "against"), nameOf(q.b)), mark(W.civ.get(q.b), "mini")); }
  const closer = (label, f) => { const b = el("button", "btn icon close"); b.setAttribute("aria-label", label); b.append($("rank-close").firstElementChild.cloneNode(true)); b.addEventListener("click", f); return b; };
  function drawWar(y) {
    const box = $("war"), q = watched();
    if (q) { // watching one: its battles as they happen, then the result
      if (y < q.start - 1) return watchWar(null);
      const over = y >= q.end, done = (q.battles || []).filter((b) => b.year <= y);
      if (over && !warOver) warOver = clock + 9000;
      if (warOver && clock > warOver && S.playing) return watchWar(null);
      const k = "w" + q.id + ":" + done.length + over; if (k === warKey) return; warKey = k;
      const stop = el("button", "btn watch", over ? "Done" : "Stop watching"); stop.addEventListener("click", () => watchWar(null));
      box.replaceChildren(...[warHead(q), el("p", "soft", (q.name ? q.name + ". " : "") + cap(STYLE[q.style] || "a war") + ", since " + num(q.start) + "."),
        ...done.slice(-3).map((b, i, l) => { // the newest battle is told in full
          const c = W.city.get(b.city), dot = el("b"), what = b.name || (c ? "At " + c.name : "A battle"); dot.style.background = b.winner == null ? C.edge : tone(b.winner);
          return el("div", "battle", dot, el("span", "", num(b.year) + ". " + what + ". " + (i === l.length - 1 && b.line ? b.line : b.winner == null ? "No one won." : cap(won(b.winner)) + (b.taken != null ? " took it." : " won."))));
        }),
        over ? el("p", "", outcome(q)) : !done.length && el("p", "", "The armies are on the road."), stop].filter(Boolean));
      box.hidden = false; return;
    }
    const now = warsNow(y).filter((w) => W.civ.has(w.a) && W.civ.has(w.b));
    for (const w of now) if (!warNew.has(w.id)) warNew.set(w.id, y - w.start < 12 ? clock : -1e9);
    const list = now.filter((w) => !warShut.has(w.id)).sort((p, r) => r.cast - p.cast);
    const fast = S.playing && S.speed >= 3, fresh = list.filter((w) => clock - warNew.get(w.id) < 11000 && w.cast >= W.castMid);
    const mode = !list.length || fast || (narrow() && (S.rank || S.follow != null)) || (S.cinema && !warOpen) ? "" : warOpen ? "list" : !narrow() && list.length === 1 && fresh.length ? "one" : "pill";
    const k = mode + list.map((w) => w.id).slice(0, mode === "pill" ? 0 : 5) + "|" + (mode === "pill" ? list.length + ":" + list[0].id : ""); if (k === warKey) return; warKey = k;
    const row = (w) => { const b = el("button", "warrow", mark(W.civ.get(w.a), "mini"), mark(W.civ.get(w.b), "mini"), el("span", "", pair(w))); b.setAttribute("aria-label", "Watch the war of " + pair(w)); b.addEventListener("click", () => watchWar(w.id)); return b; };
    box.hidden = !mode;
    if (mode === "one") {
      const w = list[0], e = W.eventOf.get(w.eventId), go = el("button", "btn watch", "Watch this war"); go.addEventListener("click", () => watchWar(w.id));
      box.replaceChildren(warHead(w), el("p", "", e ? e.why || firstLine(e.text) : "War, since " + num(w.start) + "."), el("div", "row", go, closer("Close this notice", () => { warShut.add(w.id); warKey = ""; slowTick = 0; })));
    } else if (mode === "list") box.replaceChildren(el("div", "cardhead", el("h3", "", list.length === 1 ? "One war" : list.length + " wars"), closer("Close the list of wars", () => { warOpen = false; warKey = ""; slowTick = 0; })), ...list.slice(0, 5).map(row));
    else if (mode === "pill") { const b = list.length === 1 ? row(list[0]) : el("button", "warrow", mark(W.civ.get(list[0].a), "mini"), mark(W.civ.get(list[0].b), "mini"), el("span", "", list.length + " wars under way")); if (list.length > 1) b.addEventListener("click", () => { only("war"); warOpen = true; warKey = ""; slowTick = 0; }); box.replaceChildren(b); }
  }
  function followCity(id) {
    only("follow"); S.follow = id; followWas = null; followNote = ""; if (id == null) { slowTick = 0; return; }
    const c = W.city.get(id); setCinema(false); closePanel();
    if (W.view) { attempt("select", () => W.view.select({ type: "city", id })); if (!still.matches) attempt("fly", () => W.view.flyTo(c.cell, { ms: 2200, distance: 1.4 })); }
  }
  const cityAt = (id, y) => { // falls back to the older calls if cityState is missing
    const h = W.history, c = W.city.get(id); if (typeof h.cityState === "function") { const q = h.cityState(id, y); if (q) return q; }
    const pop = h.cityPop(id, y), own = W.own ? W.own[c.cell] : -1;
    return { pop, tier: pop < 500 ? 0 : pop < 3000 ? 1 : pop < 15000 ? 2 : pop < 90000 ? 3 : pop < 800000 ? 4 : 5, owner: own >= 0 ? own : null, state: y < c.founded ? "unfounded" : c.died != null && y >= c.died ? "ruined" : "stable" };
  };
  const MOODS = { growing: "growing", stable: "steady", shrinking: "shrinking", besieged: "under siege", burning: "burning" };
  function drawFollow(y) {
    const box = $("follow"), c = S.follow == null ? null : W.city.get(S.follow); box.hidden = !c; if (!c) return;
    const q = cityAt(c.id, y), was = followWas; followWas = { y, tier: q.tier, owner: q.owner, state: q.state };
    if (was && (y < was.y || y - was.y > 80)) followNote = "";
    else if (was) {
      if (q.state === "ruined" && was.state !== "ruined") followNote = num(y) + ": it falls.";
      else if (q.owner !== was.owner && q.owner != null && q.state !== "unfounded") followNote = num(y) + ": now held by the " + nameOf(q.owner) + ".";
      else if (q.tier > was.tier) followNote = num(y) + ": it is " + a(TIERS[q.tier]) + ".";
      else if (q.tier < was.tier && q.state !== "ruined") followNote = num(y) + ": only " + a(TIERS[q.tier]) + " again.";
    }
    const set = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };
    set("follow-name", c.name); set("follow-note", followNote);
    set("follow-now", q.state === "unfounded" ? "Not founded until " + num(c.founded) + "." : q.state === "ruined" ? "Ruins, since " + num(c.died == null ? y : c.died) + "." : cap(TIERS[q.tier]) + " of " + people(q.pop) + (MOODS[q.state] ? ", " + MOODS[q.state] : ""));
    set("follow-owner", q.owner != null && q.state !== "unfounded" && q.state !== "ruined" ? "Held by the " + nameOf(q.owner) : "");
    const to = clamp(y, c.founded + 1, c.died == null ? YEARS : c.died), n = 48, v = []; for (let i = 0; i <= n; i++) v.push(W.history.cityPop(c.id, c.founded + ((to - c.founded) * i) / n) || 0);
    const m = Math.max(1, ...v), d = v.map((p, i) => ((i / n) * 260).toFixed(1) + "," + (42 - (p / m) * 39).toFixed(1)).join("L"), line = $("follow-line");
    line.children[0].setAttribute("d", "M0,44L" + d + "L260,44Z"); line.children[1].setAttribute("d", "M" + d);
    if (W.view && S.playing && !still.matches && S.war == null && !S.panel && clock - touched > 9000 && clock > followFly) { // keep it in view as the globe turns
      const p = W.view.project(c.cell); if (!p || !p.visible || Math.abs(p.x - $("labels").offsetWidth / 2) > innerWidth * 0.2 || Math.abs(p.y - $("labels").offsetHeight / 2) > innerHeight * 0.25) { followFly = clock + 4000; attempt("fly", () => W.view.flyTo(c.cell, { ms: 2400, distance: 1.4 })); }
    }
  }
  let followFly = 0, touched = -1e9;
  function drawRank(y) {
    $("rank").hidden = !S.rank; $("open-rank").setAttribute("aria-pressed", S.rank); if (!S.rank || clock < rankAt) return; rankAt = clock + 600;
    const h = W.history, max = innerHeight < 760 ? 4 : 5, top = h.civs.filter((c) => c.born <= y && (c.died == null || c.died > y)).map((c) => ({ c, p: h.civStats(c.id, y).pop })).sort((p, q) => q.p - p.p).slice(0, max), box = $("rank-list");
    $("rank-title").textContent = top.length ? "Largest peoples" : "No peoples yet";
    const row = innerWidth <= 1080 || (root.matchMedia && matchMedia("(pointer: coarse)").matches) ? 44 : 32, had = new Map([...box.children].map((n) => [n.dataset.id, n]));
    box.style.height = top.length * row + "px";
    top.forEach((t, i) => {
      let n = had.get(String(t.c.id)); had.delete(String(t.c.id));
      if (!n) { n = el("button", "rank", mark(t.c, "mini"), el("span", "n", t.c.name), el("span", "p")); n.dataset.id = t.c.id; n.style.opacity = 0; n.style.transform = "translateY(" + (i + 1) * row + "px)"; n.addEventListener("click", () => visit({ type: "civ", id: t.c.id })); box.append(n); void n.offsetWidth; }
      n.style.opacity = ""; n.style.transform = "translateY(" + i * row + "px)"; const tx = people(t.p); if (n.lastChild.textContent !== tx) n.lastChild.textContent = tx;
    });
    had.forEach((n) => { if (n.dataset.off) return; n.dataset.off = 1; n.dataset.id = "x"; n.style.opacity = 0; setTimeout(() => n.remove(), 700); });
  }
  function drawSide() {
    const y = S.year;
    attempt("ranking", () => drawRank(y)); attempt("city", () => drawFollow(y)); attempt("wars", () => drawWar(y));
    document.body.classList.toggle("pilled", !$("war").hidden); document.body.classList.toggle("carded", S.rank || S.follow != null || S.war != null || warOpen);
    const on = S.playing && !beat && S.speed < 3 ? (y < W.firstBorn - 3 ? "before anyone" : rate > SPEEDS[S.speed].v * 2 ? "quiet years, hurrying" : rate < SPEEDS[S.speed].v * 0.6 ? "slowing to look" : "") : "", n = $("pace-note");
    n.classList.toggle("on", !!on); if (on) n.textContent = on;
  }

  // ---------- timeline: ten thousand years as a river ----------
  const T = { w: 0, h: 0, dpr: 1, river: null, top: 24, base: 28 };
  let drag = false, hoverX = null;
  function riverShape(w) {
    // Width is population against what is usual for its age (a wide moving average), so a dark age
    // reads as a thread and a golden age as a bloom even though numbers grow a thousandfold.
    const N = w.samples, lg = Array.from(w.total, (v) => Math.log(1 + v)), top = Math.log(1 + w.maxPop), g = (w.girth = new Float32Array(N));
    for (let i = 0; i < N; i++) {
      if (w.total[i] <= 0) continue;
      let s = 0, k = 0;
      for (let j = Math.max(0, i - 44); j < Math.min(N, i + 45); j++) if (w.total[j] > 0) { const q = Math.exp(-((j - i) ** 2) / 700); s += Math.exp(lg[j] - lg[i]) * q; k += q; }
      const rel = k / s; // now, over the average around now
      g[i] = clamp(Math.pow(rel, 1.35), 0.03, 2.2) * (0.35 + 0.65 * Math.pow(lg[i] / top, 3));
    }
    const m = Math.max(...g) || 1; for (let i = 0; i < N; i++) g[i] /= m;
  }
  function sizeTimeline() {
    const box = $("timeline"), c = box.firstElementChild, w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    if (T.w !== w || T.h !== h || T.dpr !== dpr) { T.w = w; T.h = h; T.dpr = dpr; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    drawRiver(); drawTimeline();
  }
  const pad = () => (T.w < 640 ? 16 : 28);
  const X = (y) => pad() + (y / YEARS) * (T.w - 2 * pad());
  function drawRiver() { // the whole picture, painted once per world, size or selection
    if (!W || !T.w) return;
    const c = (T.river = T.river || document.createElement("canvas")), g = c.getContext("2d"), N = W.samples;
    c.width = Math.round(T.w * T.dpr); c.height = Math.round(T.h * T.dpr); g.scale(T.dpr, T.dpr);
    const top = T.top, bot = T.h - T.base, mid = (top + bot) / 2, H = bot - top - 4, r = A.rng(W.seed + ":river");
    const p1 = r() * 6.28, p2 = r() * 6.28, tall = new Float32Array(N), base = new Float32Array(N), first = W.total.findIndex((v) => v > 0);
    for (let i = 0; i < N; i++) {
      tall[i] = W.total[i] > 0 ? Math.max(1.6, H * W.girth[i]) : 0;
      const room = Math.max(0, (H - tall[i]) / 2); // the stream wanders where it is thin
      base[i] = mid - tall[i] / 2 + Math.min(room, H * 0.2) * (0.65 * Math.sin(i / 11 + p1) + 0.35 * Math.sin(i / 4.7 + p2));
    }
    const trace = (a, back, lo, hi) => { const s = back ? hi : lo, d = back ? -1 : 1; for (let k = 1; k <= hi - lo; k++) { const i = s + d * k, x0 = X((i - d) * 50), x1 = X(i * 50), m = (x0 + x1) / 2; g.bezierCurveTo(m, a[i - d], m, a[i], x1, a[i]); } };
    const sel = S.sel && (S.sel.type === "civ" ? S.sel.id : S.sel.type === "city" ? (W.city.get(S.sel.id) || {}).civ : null);
    // ripples: the outline of the whole stream, echoed outwards and fading
    const under = base.map((v, i) => v + tall[i]);
    if (first >= 0) for (let k = 1; k <= 5; k++) for (const s of [-1, 1]) {
      const a = (s < 0 ? base : under).map((v, i) => v + s * k * Math.min(2.2 + tall[i] * 0.075, Math.max(0.4, (s < 0 ? v - 21 : bot - v) / 5.2)));
      g.beginPath(); g.moveTo(X(first * 50), a[first]); trace(a, false, first, N - 1);
      g.strokeStyle = C.edge; g.globalAlpha = 0.42 / k; g.lineWidth = 0.8; g.stroke();
    }
    for (const id of W.order) {
      const p = W.pops.get(id), color = tone(id), prev = base.slice();
      let lo = -1, hi = -1;
      for (let i = 0; i < N; i++) { const t = W.total[i] > 0 ? (p[i] / W.total[i]) * tall[i] : 0; base[i] += t; if (t > 0) { if (lo < 0) lo = i; hi = i; } }
      if (lo < 0) continue;
      lo = Math.max(0, lo - 1); hi = Math.min(N - 1, hi + 1);
      const fade = sel != null && sel !== id ? 0.2 : 1, x0 = X(lo * 50), x1 = X(hi * 50);
      const body = new Path2D(); // same outline for fill, clip and threads
      body.moveTo(x0, prev[lo]);
      const add = (a, back) => { const s = back ? hi : lo, d = back ? -1 : 1; for (let k = 1; k <= hi - lo; k++) { const i = s + d * k, q0 = X((i - d) * 50), q1 = X(i * 50), m = (q0 + q1) / 2; body.bezierCurveTo(m, a[i - d], m, a[i], q1, a[i]); } };
      add(prev, false); body.lineTo(x1, base[hi]); add(base, true); body.closePath();
      const wash = g.createLinearGradient(x0, 0, Math.max(x0 + 1, x1), 0); // born bright, dying dark
      wash.addColorStop(0, light(color, 0.25)); wash.addColorStop(0.16, color); wash.addColorStop(0.7, color); wash.addColorStop(1, mix(color, C.deep, 0.5));
      g.globalAlpha = fade; g.fillStyle = wash; g.fill(body);
      // threads inside the band, pale above and dark below, like grain in silk
      g.save(); g.clip(body);
      const thick = Math.max(...base.map((v, i) => v - prev[i])), n = clamp(Math.round(thick / 3.2), 2, 14);
      for (let k = 1; k < n; k++) {
        const f = k / n, ph = r() * 6.28, a = prev.map((v, i) => v + (base[i] - v) * clamp(f + 0.09 * Math.sin(i / 6 + ph), 0.02, 0.98));
        g.beginPath(); g.moveTo(x0, a[lo]); trace(a, false, lo, hi);
        g.strokeStyle = f < 0.45 ? light(color, 0.36) : mix(color, C.deep, 0.65); g.globalAlpha = fade * (0.2 + 0.4 * r()); g.lineWidth = 0.5 + r() * 0.9; g.stroke();
      }
      g.restore();
      g.beginPath(); g.moveTo(x0, prev[lo]); trace(prev, false, lo, hi); g.globalAlpha = fade * 0.75; g.strokeStyle = light(color, 0.3); g.lineWidth = 0.6; g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = "#c4553c"; for (const q of W.wars) { g.globalAlpha = 0.25 + 0.6 * clamp(q.cast, 0, 1); g.fillRect(X(q.start), bot - 1, Math.max(1.5, X(q.end) - X(q.start)), 2.5); } g.globalAlpha = 1; // years of war
    for (const e of W.eras) { g.fillStyle = MOOD[e.mood] || MOOD.dawn; g.fillRect(X(e.from), bot + 4, Math.max(1, X(Math.min(YEARS, e.to + 25)) - X(e.from) - 1), 2); }
  }
  function drawTimeline() {
    if (!W || !T.river || !T.w) return;
    const c = $("timeline").firstElementChild, g = c.getContext("2d"), d = T.dpr, x = X(S.year), bot = T.h - T.base;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    const cut = Math.round(x * d);
    const m = T.old ? clamp((clock - T.mix) / 1600, 0, 1) : 1; if (m >= 1) T.old = null;
    if (T.old) { g.globalAlpha = 0.36 * (1 - m); g.drawImage(T.old, 0, 0); }
    g.globalAlpha = 0.36 * m; g.drawImage(T.river, 0, 0); g.globalAlpha = 1;
    if (cut > 0) { g.clearRect(0, 0, cut, c.height); g.drawImage(T.river, 0, 0, cut, c.height, 0, 0, cut, c.height); }
    g.scale(d, d);
    for (const e of W.turns) { // turning points
      const ex = X(e.year);
      g.fillStyle = e.year <= S.year ? C.foam : C.edge;
      g.beginPath(); g.moveTo(ex, 9); g.lineTo(ex + 3.5, 14); g.lineTo(ex, 19); g.lineTo(ex - 3.5, 14); g.closePath(); g.fill();
    }
    for (const q of S.asks) { // the viewer's own marks
      const ax = X(q.year); g.fillStyle = C.sand; g.beginPath(); g.moveTo(ax - 5, 21); g.lineTo(ax + 5, 21); g.lineTo(ax, 28); g.closePath(); g.fill(); g.globalAlpha = 0.55; g.fillRect(ax - 0.5, 26, 1, bot - 24); g.globalAlpha = 1;
    }
    g.font = "14px 'Alegreya Sans','Gill Sans',sans-serif"; g.fillStyle = C.mist; g.textBaseline = "alphabetic";
    const every = T.w < 480 ? 2500 : T.w < 900 ? 2000 : 1000;
    for (let y = 0; y <= YEARS; y += every) { g.textAlign = y === 0 ? "left" : y === YEARS ? "right" : "center"; g.fillText(num(y), X(y), T.h - 5); }
    const glow = g.createLinearGradient(x - 26, 0, x, 0); glow.addColorStop(0, "rgba(246,226,186,0)"); glow.addColorStop(1, "rgba(246,226,186,.17)");
    if (S.year > 200) { g.fillStyle = glow; g.fillRect(x - 26, 8, 26, bot - 6); }
    g.fillStyle = C.foam; g.fillRect(x - 0.75, 4, 1.5, bot + 4);
    g.beginPath(); g.arc(x, 5, 5, 0, 7); g.fill();
    if (hoverX != null && !drag) { g.globalAlpha = 0.5; g.fillRect(hoverX - 0.5, 8, 1, bot - 2); g.globalAlpha = 1; }
  }
  function wireTimeline() {
    const t = $("timeline"), yearAt = (ev) => { const r = t.getBoundingClientRect(); return clamp(((ev.clientX - r.left - pad()) / (r.width - 2 * pad())) * YEARS, 0, YEARS); };
    const nearMark = (y) => { let b = null; if (W) for (const e of W.turns) { const d = Math.abs(X(e.year) - X(y)); if (d < 7 && (!b || d < Math.abs(X(b.year) - X(y)))) b = e; } return b; };
    t.addEventListener("pointerdown", (ev) => {
      if (ev.button) return;
      const r = t.getBoundingClientRect(), y = yearAt(ev), m = ev.clientY - r.top < 26 && nearMark(y);
      drag = true; attempt("capture", () => t.setPointerCapture(ev.pointerId));
      setYear(m ? m.year : y, "drag"); if (m) face(m, true);
      $("tip").hidden = true;
    });
    t.addEventListener("pointermove", (ev) => {
      if (!W) return;
      const y = yearAt(ev), r = t.getBoundingClientRect();
      if (drag) { if (Math.abs(ev.movementX) + Math.abs(ev.movementY) > 0) setYear(y, "drag"); return; }
      if (ev.pointerType === "touch") return;
      hoverX = ev.clientX - r.left; drawTimeline();
      const m = nearMark(y), tip = $("tip");
      const own = S.asks.find((q) => Math.abs(X(q.year) - X(y)) < 6);
      tip.textContent = own ? num(own.year) + ", you asked: " + own.text : m ? num(m.year) + ": " + m.title : num(y) + ", " + W.history.era(y).name; tip.hidden = false;
      tip.style.transform = "translate(" + clamp(ev.clientX - tip.offsetWidth / 2, 8, innerWidth - tip.offsetWidth - 8) + "px," + (r.top - tip.offsetHeight - 6) + "px)";
    });
    const up = () => { if (!drag) return; drag = false; slowTick = 0; };
    t.addEventListener("pointerup", up); t.addEventListener("pointercancel", up); t.addEventListener("lostpointercapture", up);
    t.addEventListener("pointerleave", () => { hoverX = null; $("tip").hidden = true; drawTimeline(); });
    t.addEventListener("keydown", (ev) => {
      const k = { Home: () => setYear(0), End: () => setYear(YEARS), PageUp: () => setYear(S.year + 500), PageDown: () => setYear(S.year - 500) }[ev.key];
      if (k) { ev.preventDefault(); k(); }
    });
    if (root.ResizeObserver) { const ro = new ResizeObserver(sizeTimeline); ro.observe(t); }
  }

  // ---------- reading panel ----------
  let refresh = null, trail = [];
  const redraw = () => { drawRiver(); drawTimeline(); };
  function select(sel, keepTrail) {
    if (!W) return;
    if (!sel) return closePanel();
    if (!(sel.type === "civ" ? W.civ.has(sel.id) : sel.type === "city" ? W.city.has(sel.id) : sel.id >= 0 && sel.id < W.world.n)) return;
    if (S.cinema) setCinema(false);
    if (!keepTrail && S.panel) { trail.push({ panel: S.panel, sel: S.sel, top: $("panel-body").scrollTop }); if (trail.length > 30) trail.shift(); }
    S.sel = sel; S.selName = null; S.panel = "inspect";
    if (W.view) attempt("select", () => W.view.select(sel));
    renderPanel(); redraw(); slowTick = 0;
  }
  const visit = (sel) => { // chosen from a list: also turn the globe there
    select(sel);
    const cell = sel.type === "civ" ? W.civ.get(sel.id).capital : sel.type === "city" ? W.city.get(sel.id).cell : sel.id;
    if (W.view) attempt("fly", () => W.view.flyTo(cell, { ms: still.matches ? 0 : 1500, distance: far(sel.type === "civ" ? 3 : 2.7) }));
    $("panel-body").focus({ preventScroll: true });
  };
  function openPanel(name, civ) {
    if (S.panel === name && civ === undefined) return closePanel();
    if (S.cinema) setCinema(false);
    if (S.panel) trail.push({ panel: S.panel, sel: S.sel, top: $("panel-body").scrollTop });
    S.panel = name; S.filterCiv = civ == null ? null : civ;
    closeMenu(); if (!asking) quietReply(); renderPanel(); $("panel-body").focus({ preventScroll: true });
  }
  function closePanel() {
    const inside = $("panel").contains(document.activeElement);
    trail = []; S.panel = null; S.sel = null; S.filterCiv = null;
    if (W && W.view) attempt("select", () => W.view.select(null));
    renderPanel(); redraw(); slowTick = 0;
    if (inside) $("play").focus({ preventScroll: true });
  }
  function back() {
    const b = trail.pop(); if (!b) return closePanel();
    S.panel = b.panel; S.sel = b.sel;
    if (W.view) attempt("select", () => W.view.select(b.sel));
    renderPanel(); $("panel-body").scrollTop = b.top; $("panel-body").focus({ preventScroll: true }); redraw();
  }
  function renderPanel() {
    const body = $("panel-body"), open = !!S.panel && !!W;
    refresh = null; body.replaceChildren(); body.scrollTop = 0; $("tip").hidden = true;
    if (!S.panel) trail = [];
    $("panel").hidden = !open; $("panel-back").hidden = !trail.length;
    document.body.classList.toggle("panelled", open);
    $("open-chronicle").setAttribute("aria-pressed", S.panel === "chronicle"); $("open-peoples").setAttribute("aria-pressed", S.panel === "peoples"); $("open-nudges").setAttribute("aria-pressed", S.panel === "nudges");
    if (!open) return;
    const made = S.panel === "chronicle" ? chronicle() : S.panel === "peoples" ? peoples() : S.panel === "nudges" ? nudgeList() : S.sel.type === "civ" ? civPage(W.civ.get(S.sel.id)) : S.sel.type === "city" ? cityPage(W.city.get(S.sel.id)) : cellPage(S.sel.id);
    body.append(...made.filter(Boolean));
    if (refresh) attempt("panel", refresh);
  }
  const title = (t) => { const h = el("h2", "", t); h.id = "panel-title"; return h; };
  const mark = (c, cls) => { // sigil markup comes from Culture, which builds it itself
    const s = el("span", cls); s.setAttribute("aria-hidden", "true");
    attempt("sigil", () => { s.innerHTML = A.Culture.sigil(c.sigilSeed, tone(c.id)); }); return s;
  };
  const span = (a, b) => num(a) + (b == null ? " to the end" : " to " + num(b));
  function link(sel, name, note, icon, gone) {
    const b = el("button", "link" + (gone ? " gone" : ""), icon, el("span", "", el("span", "n", name), note && el("small", "", note)));
    b.addEventListener("click", () => visit(sel)); return b;
  }
  const civLink = (c, note) => link({ type: "civ", id: c.id }, c.name, note || span(c.born, c.died), mark(c, "mini"), c.died != null && c.died <= S.year);

  function eventRow(e) {
    const b = el("button", "event" + (W.turnSet.has(e) ? " big" : ""), el("span", "y", num(e.year)), el("span", "t", e.title), el("span", "x", e.text));
    b.addEventListener("click", () => { setPlaying(false); setYear(e.year); face(e, true); });
    return b;
  }
  function chronicle() {
    const civ = S.filterCiv != null ? W.civ.get(S.filterCiv) : null, list = el("div");
    const about = el("p", "soft");
    let upto = -1;
    const all = W.events.filter((e) => (!civ || e.civ === civ.id || e.other === civ.id) && (!S.turningOnly || W.turnSet.has(e)));
    refresh = () => { // newest first, and only what has happened so far
      let n = 0; while (n < all.length && all[n].year <= S.year) n++;
      if (n === upto) return;
      const body = $("panel-body"), keep = body.scrollTop > 40, h = list.scrollHeight;
      if (n > upto && upto >= 0) list.prepend(...all.slice(upto, n).reverse().map(eventRow));
      else if (upto >= 0) for (let i = upto - n; i > 0; i--) list.firstChild.remove();
      else list.replaceChildren(...all.slice(0, n).reverse().map(eventRow));
      if (keep && upto >= 0) body.scrollTop += list.scrollHeight - h;
      upto = n; about.textContent = n ? n + (n === 1 ? " event" : " events") + " so far. Choose one to go to its year and place." : "Nothing is written yet. Let time run.";
    };
    const f = el("div", "filters");
    for (const [t, on] of [["Everything", false], ["Turning points", true]]) {
      const b = el("button", "btn", t); b.setAttribute("aria-pressed", S.turningOnly === on);
      b.addEventListener("click", () => { S.turningOnly = on; renderPanel(); $("panel-body").querySelectorAll(".filters button")[on ? 1 : 0].focus(); }); f.append(b);
    }
    return [title(civ ? "Chronicle of the " + civ.name : "Chronicle"), about, f, list];
  }
  function nudgeList() {
    const rows = S.asks.map((q) => {
      const undo = el("button", "btn", "Undo"), at = flat(S.asks.slice(0, S.asks.indexOf(q))).length, bad = (W.history.nudges || []).slice(at, at + q.nudges.length).filter((n) => n && n.applied === false);
      undo.setAttribute("aria-label", "Undo: " + q.text); undo.addEventListener("click", () => undoAsk(q));
      return el("div", "wish", el("p", "y", num(q.year)), el("p", "t", q.text), q.reply && el("p", "soft", q.reply), bad.length > 0 && el("p", "soft", "It did not happen: " + (bad[0].reason || "the world would not have it") + (/[.!?]$/.test(bad[0].reason || "") ? "" : ".")), undo);
    }).reverse();
    return [title("Your nudges"), el("p", "soft", rows.length ? "What you asked for, newest first. Undoing one replays history without it." : "You have not asked for anything yet."), ...rows];
  }
  function peoples() {
    const now = el("div"), past = el("div"), hp = el("h3", "", "Gone by now"), none = el("p", "soft", "No people has settled yet.");
    let k = "";
    refresh = () => {
      const y = S.year, a = W.history.civs.filter((c) => c.born <= y).sort((p, q) => q.born - p.born), live = a.filter((c) => c.died == null || c.died > y), dead = a.filter((c) => c.died != null && c.died <= y);
      const nk = live.map((c) => c.id) + "|" + dead.map((c) => c.id); if (nk === k) return; k = nk;
      now.replaceChildren(...live.map((c) => civLink(c, "Since " + num(c.born)))); past.replaceChildren(...dead.map((c) => civLink(c)));
      hp.hidden = !dead.length; none.hidden = !!a.length;
    };
    return [title("Peoples"), none, now, hp, past];
  }

  function graph(points, from, to, color, what) { // area over time, with the present marked
    const w = 300, h = 92, max = Math.max(1, ...points), s = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "graph", preserveAspectRatio: "none", role: "img", "aria-label": what + ", at most " + people(max) });
    const P = points.map((v, i) => ((i / Math.max(1, points.length - 1)) * w).toFixed(1) + "," + (h - 1 - (v / max) * (h - 6)).toFixed(1));
    s.append(svg("path", { d: "M0," + h + "L" + P.join("L") + "L" + w + "," + h + "Z", fill: color, opacity: 0.6 }), svg("path", { d: "M" + P.join("L"), fill: "none", stroke: light(color, 0.45), "stroke-width": 2, "vector-effect": "non-scaling-stroke" }));
    const nowLine = svg("line", { y1: 0, y2: h, stroke: C.foam, "stroke-width": 1.5, "vector-effect": "non-scaling-stroke" }); s.append(nowLine);
    const update = () => { const t = (S.year - from) / Math.max(1, to - from), x = clamp(t, 0, 1) * w; nowLine.setAttribute("x1", x); nowLine.setAttribute("x2", x); nowLine.style.display = t < 0 || t > 1 ? "none" : ""; };
    return { nodes: [s, el("div", "ends", el("span", "", num(from)), el("span", "", "Most: " + people(max)), el("span", "", num(to)))], update };
  }
  const series = (from, to, f) => { const n = 60, a = []; for (let i = 0; i <= n; i++) a.push(Math.max(0, f(Math.min(to - 1, from + ((to - from) * i) / n)) || 0)); return a; };

  function civPage(c) {
    const h = W.history, end = c.died == null ? YEARS : c.died, L = c.lang, out = [];
    const nowLine = el("p", "soft");
    out.push(mark(c, "sigil"), title(c.name), nowLine);
    const btn = el("button", "btn out", "Read their chronicle"); btn.addEventListener("click", () => openPanel("chronicle", c.id)); out.push(btn);
    const g = graph(series(c.born, end, (y) => h.civStats(c.id, y).pop), c.born, end, tone(c.id), "Population of the " + c.name);
    out.push(el("h3", "", "Their numbers"), ...g.nodes);
    if (c.myth) out.push(el("h3", "", c.myth.title), el("p", "", c.myth.text));
    if (L) {
      const d = el("dl", "words");
      WORDS.forEach((m) => { const w = attempt("word", () => L.word(m), ""); if (w) d.append(el("div", "", el("dt", "", w), el("dd", "", m))); });
      out.push(el("h3", "", "Their language, " + L.name), L.phonology && el("p", "", L.phonology), d);
    }
    out.push(el("h3", "", "Their character"));
    for (const k in TRAITS) { const v = clamp((c.traits || {})[k] || 0, 0, 1), i = el("i", "", el("b")), r = el("div", "trait", el("span", "", TRAITS[k]), i); i.firstChild.style.left = v * 100 + "%"; i.style.setProperty("--c", light(tone(c.id), 0.35)); i.setAttribute("role", "img"); i.setAttribute("aria-label", Math.round(v * 100) + " of 100"); out.push(r); }
    // family: forebears above, this people, successors below
    const kids = h.civs.filter((k) => k.parent === c.id), top = [];
    for (let p = c.parent == null ? null : W.civ.get(c.parent), n = 0; p && n < 12; n++) { top.push(p); p = p.parent == null ? null : W.civ.get(p.parent); }
    out.push(el("h3", "", "Family"));
    if (!top.length && !kids.length) out.push(el("p", "soft", "They came from no known people, and none came after them."));
    else {
      let node = el("div", "", el("div", "self", mark(c, "mini"), el("span", "", c.name)));
      if (kids.length) node.append(el("div", "tree", ...kids.map((k) => civLink(k))));
      top.forEach((p) => { node.className = "tree"; node = el("div", "", civLink(p), node); });
      out.push(node);
    }
    const cities = h.cities.filter((k) => k.civ === c.id).sort((a, b) => b.peak - a.peak).slice(0, 6);
    if (cities.length) out.push(el("h3", "", "Cities they founded"), ...cities.map((k) => link({ type: "city", id: k.id }, k.name, span(k.founded, k.died), null, k.died != null && k.died <= S.year)));
    refresh = () => {
      const y = S.year; g.update();
      if (y < c.born) nowLine.textContent = "Not yet. They appear in " + num(c.born) + ".";
      else if (c.died != null && y >= c.died) nowLine.textContent = "Lasted " + num(c.died - c.born) + " years, from " + num(c.born) + " to " + num(c.died) + ".";
      else { const s = h.civStats(c.id, y); nowLine.textContent = people(s.pop) + " people in " + s.cities + (s.cities === 1 ? " city" : " cities") + ", " + num(y - c.born) + " years after they first settled."; }
    };
    return out;
  }

  const placeOf = (c, r) => c.lang.placeName("region" + r.id, r.kind);
  const KIND = { range: "a range of mountains", desert: "a desert", island: "an island" };
  const HINT = { mountain: "mountain", desert: "desert" };
  function land(i) {
    const w = W.world, b = A.World.BIOMES[w.biome[i]].name, wet = w.elev[i] < 0;
    let coast = false; for (let k = 0; k < 6; k++) { const n = w.nbr[6 * i + k]; if (n >= 0 && w.elev[n] < 0) coast = true; }
    const river = w.river[i] > 0.25;
    return { b, wet, coast: coast && !wet, river, hint: wet ? "ocean" : coast ? "coast" : river ? "river" : HINT[b] || (/forest/.test(b) ? "forest" : "plain") };
  }
  const warmth = (t) => (t < 0.15 ? "bitterly cold" : t < 0.35 ? "cold" : t < 0.6 ? "mild" : t < 0.8 ? "warm" : "hot");
  const damp = (m) => (m < 0.2 ? "parched" : m < 0.4 ? "dry" : m < 0.65 ? "well watered" : "drenched");
  function nearestCiv(i) { const P = W.world.pos; let b = null, bd = -2; for (const c of W.history.civs) { const j = c.capital, d = P[3 * i] * P[3 * j] + P[3 * i + 1] * P[3 * j + 1] + P[3 * i + 2] * P[3 * j + 2]; if (d > bd) { bd = d; b = c; } } return b; }
  function cellPage(i) {
    const L = land(i), h = W.history, w = W.world, out = [], ids = [], runs = [];
    // regions overlap: the smallest one is the most telling, the largest says what it is part of
    const all = w.regions.filter((r) => (r.kind === "ocean") === L.wet && r.cells.indexOf(i) >= 0).sort((a, b) => a.cells.length - b.cells.length);
    const reg = all.find((r) => r.kind !== "continent"), whole = all.find((r) => r.kind === "continent"), lake = L.wet && reg && reg.cells.length < 60;
    let buf; // who has held it: one look every 100 years
    if (!L.wet) for (let y = 0; y <= YEARS; y += 100) { buf = h.ownerAt(y, buf); const o = buf[i], l = runs[runs.length - 1]; if (l && l.o === o) l.to = y + 100; else runs.push({ o, from: y, to: y + 100 }); if (o >= 0 && !ids.includes(o)) ids.push(o); }
    const nameIn = (c) => attempt("place", () => (reg ? placeOf(c, reg) : c.lang.placeName("cell" + i, L.hint)), "") || "Unnamed";
    const o0 = !L.wet && W.own ? W.own[i] : -1, by = o0 >= 0 ? W.civ.get(o0) : nearestCiv(reg ? reg.center : i);
    const gloss = (c) => (c && c.lang && c.lang.placeMeaning ? attempt("meaning", () => (reg ? c.lang.placeMeaning("region" + reg.id, reg.kind) : c.lang.placeMeaning("cell" + i, L.hint)), "") : "");
    const name = by ? nameIn(by) : "Unnamed", means = gloss(by); S.selName = name;
    out.push(title(name), by && by.lang && el("p", "soft", (means ? "It means “" + means + "” in " : "So named in ") + by.lang.name + "."));
    out.push(el("p", "", (lake ? "A lake" : cap(L.b)) + (L.wet ? (w.temp[i] < 0.25 ? ", cold and grey." : w.temp[i] > 0.7 ? ", warm to the hand." : ", cool and restless.") : ", " + warmth(w.temp[i]) + " and " + damp(w.moist[i]) + (L.coast ? ", within sound of the sea" : "") + (L.river ? ", with a river through it" : "") + ".")));
    if (!L.wet && (reg || whole)) {
      const on = whole && by && by.lang ? attempt("place", () => placeOf(by, whole), "") : "";
      out.push(el("p", "", reg ? "The name covers " + KIND[reg.kind] + (on ? ", part of the continent of " + on + "." : ".") : on ? "It lies on the continent of " + on + "." : ""));
    }
    if (!L.wet) {
      const f = w.fertility[i]; out.push(el("p", "", f > 0.65 ? "Good soil. People will always come back here." : f > 0.35 ? "Fair soil, for those who work it." : f > 0.12 ? "Thin soil. Goats, perhaps." : "Nothing much will grow here."));
      out.push(el("h3", "", "Who has held it"));
      if (!ids.length) out.push(el("p", "soft", "No one, in ten thousand years."));
      else {
        const s = el("div", "strip"), now = el("em"); s.setAttribute("aria-hidden", "true");
        runs.forEach((r) => { if (r.o < 0) return; const x = el("span"); x.style.left = r.from / 100 + "%"; x.style.width = Math.min(100 - r.from / 100, (r.to - r.from) / 100) + "%"; x.style.background = tone(r.o); s.append(x); });
        s.append(now); refresh = () => { now.style.left = S.year / 100 + "%"; };
        out.push(s, el("div", "ends", el("span", "", "0"), el("span", "", "10,000")));
        ids.forEach((id) => { const c = W.civ.get(id); const g = gloss(c); out.push(civLink(c, "They called it " + nameIn(c) + (g ? ", “" + g + "”" : ""))); });
      }
    }
    const near = W.events.filter((e) => e.cell === i || (e.city != null && W.city.has(e.city) && W.city.get(e.city).cell === i)).slice(0, 12);
    if (near.length) out.push(el("h3", "", "What happened here"), ...near.map(eventRow));
    return out;
  }
  function cityMeaning(c, f) { // shown only if the same key and hint give back the very same name
    const L = f && f.lang; if (!L || !L.placeMeaning) return "";
    for (let k = 0; k < 9; k++) for (const hint of ["river", "coast", "mountain", "forest", "desert", "plain"]) { const at = "city:" + c.id + (k ? ":" + k : ""); if (L.placeName(at, hint) === c.name) return L.placeMeaning(at, hint) || ""; }
    return "";
  }
  function cityPage(c) {
    const h = W.history, end = c.died == null ? YEARS : c.died, f = W.civ.get(c.civ), L = land(c.cell), line = el("p", "soft"), holder = el("div");
    const g = graph(series(c.founded, end, (y) => h.cityPop(c.id, y)), c.founded, end, f ? tone(f.id) : C.mist, "Population of " + c.name);
    const means = attempt("meaning", () => cityMeaning(c, f), "");
    let ho = -2;
    refresh = () => {
      const y = S.year; g.update();
      line.textContent = y < c.founded ? "Not yet. It is founded in " + num(c.founded) + "." : c.died != null && y >= c.died ? "Ruins. It stood from " + num(c.founded) + " to " + num(c.died) + "." : people(h.cityPop(c.id, y)) + " people, " + num(y - c.founded) + " years after its founding.";
      const o = W.own ? W.own[c.cell] : -1; if (o !== ho) { ho = o; const v = W.civ.get(o); holder.replaceChildren(...(v ? [el("h3", "", "Held now by"), civLink(v, "Since " + num(v.born))] : [])); }
    };
    const ev = W.events.filter((e) => e.city === c.id);
    const go = el("button", "btn out", S.follow === c.id ? "Following this city" : "Follow this city"); go.addEventListener("click", () => followCity(c.id));
    return [title(c.name), line, go, means && el("p", "", "The name means “" + means + "” in " + f.lang.name + "."), el("p", "", "It stands in " + (L.wet ? "shallow water" : L.b) + (L.river ? ", on a river" : "") + (L.coast ? ", by the sea" : "") + "."), el("h3", "", "Its size"), ...g.nodes, holder, f && el("h3", "", "Founded by"), f && civLink(f), ev.length > 0 && el("h3", "", "What happened here"), ...ev.map(eventRow)];
  }

  // ---------- nudges: the viewer says what should happen ----------
  const full = (t) => (/[.!?]$/.test(t) ? t : t + ".");
  let replyTimer = 0, hinted = false;
  function reply(text, actions, ms) {
    clearTimeout(replyTimer); $("reply-text").textContent = text;
    $("reply-actions").replaceChildren(...(actions || []).map(([label, f]) => { const b = el("button", "btn", label); b.addEventListener("click", f); return b; }));
    $("reply").hidden = false; document.body.classList.add("replying");
    if (ms) replyTimer = setTimeout(quietReply, ms);
  }
  function quietReply() { clearTimeout(replyTimer); $("reply").hidden = true; document.body.classList.remove("replying"); }
  const nudgeActions = () => (S.asks.length ? [["Undo", () => undoAsk(S.asks[S.asks.length - 1])], ["All nudges", () => { quietReply(); if (S.panel !== "nudges") openPanel("nudges"); }]] : []);
  function countNudges() { const b = $("open-nudges"); b.hidden = !S.asks.length; b.textContent = S.asks.length > 1 ? S.asks.length + " nudges" : "1 nudge"; }
  function stopAsking() { if (!asking) return; const q = asking; asking = null; clearTimeout(q.slow); attempt("abort", () => q.stop.abort()); document.body.classList.remove("asking"); $("send").disabled = false; }

  async function wish(text) {
    text = String(text || "").replace(/\s+/g, " ").trim(); if (!text || !W || asking || forming) return;
    if (!A.Nudge) return reply("Nudges could not be loaded, so history runs by itself.", [], 6000);
    if (S.year >= YEARS - 20) return reply("The story is over at year 10,000. Go back in time and ask there.", [], 7000);
    const me = (asking = { stop: new AbortController(), slow: 0 }), w = W, year = S.year;
    clearBeat(); document.body.classList.add("asking"); $("send").disabled = true;
    const cancel = [["Cancel", () => { stopAsking(); quietReply(); $("wish").value = text; $("wish").focus(); }]];
    reply("Asking the world", cancel);
    me.slow = setTimeout(() => asking === me && reply("Still asking. The first time, Claude may want your permission.", cancel), 5000);
    let a = null;
    try { a = await A.Nudge.ask(text, w.world, w.history, year, { signal: me.stop.signal }); } catch (e) { if (asking === me && !(e && e.name === "AbortError")) console.warn("Aeon: nudge", e); }
    if (asking !== me) return; // cancelled, or another world by now
    clearTimeout(me.slow);
    if (!a || !a.nudges || !a.nudges.length) { stopAsking(); reply((a && a.reply) || "No answer came. Please try again.", [], 9000); return; }
    $("wish").value = ""; reply(a.reply || "Set in motion.", []);
    await tick();
    const later = S.asks.filter((q) => q.year > year), asks = S.asks.filter((q) => q.year <= year).concat({ text, year: Math.floor(year) + 1, reply: a.reply || "", nudges: a.nudges });
    const out = await replay(asks, year, () => asking === me);
    if (asking !== me) return;
    stopAsking();
    if (!out.ok) return reply(out.why, [], 9000);
    const mine = out.nudges.slice(-a.nudges.length), good = mine.filter((n) => n && n.applied !== false), bad = mine.filter((n) => n && n.applied === false), dropped = later.length ? " Your " + (later.length > 1 ? later.length + " later nudges are" : "later nudge is") + " gone, since history now runs another way." : "";
    if (!good.length) reply("It cannot happen. " + full((bad[0] && bad[0].reason) || "The world would not have it") + dropped, nudgeActions(), 11000);
    else { reply((a.reply || "Set in motion.") + (bad.length && bad[0].reason ? " But: " + full(bad[0].reason) : "") + dropped, nudgeActions(), 9000); goTo(good[0]); }
    slowUntil = clock + 9000; beatEnd = clock + 8000; // stay a while and watch it unfold
    setPlaying(true);
  }
  function goTo(n) {
    const e = n.eventId != null ? W.eventOf.get(n.eventId) : null, c = W.city.get(n.city), v = W.civ.get(n.civ), cell = e && cellOf(e) != null ? cellOf(e) : c ? c.cell : n.cell != null ? n.cell : v ? v.capital : null;
    if (cell == null || !W.view || still.matches) return;
    if (S.war != null) watchWar(null);
    attempt("fly", () => W.view.flyTo(cell, { ms: 2600, distance: c || (e && e.city != null) ? 1.4 : far(2.7) }));
  }
  async function replay(asks, year, still_) { // the same world, with another history from here on
    const w = W, my = growing; let h;
    try { h = A.History.create(w.world, w.seed, flat(asks)); } catch (e) { console.error(e); return { ok: false, why: "History came apart at that. Nothing was changed." }; }
    if (flat(asks).length && !h.nudges) return { ok: false, why: "This world cannot be nudged yet." };
    await tick(); if (still_ && !still_()) return { ok: false };
    const next = { name: w.name, seed: w.seed, world: w.world, tone: w.tone, civ: w.civ, keepUntil: year, told: new Set(flat(asks).map((n, i) => (n.year < year ? i : -1))) };
    if (!(await prepare(next, h, my)) || (still_ && !still_()) || W !== w) return { ok: false, why: "Nothing was changed." };
    if (T.river && T.w) { const o = document.createElement("canvas"); o.width = T.river.width; o.height = T.river.height; o.getContext("2d").drawImage(T.river, 0, 0); T.old = o; T.mix = clock; }
    Object.assign(w, next); w.asks = S.asks = asks;
    if (S.war != null) watchWar(null); warNew.clear(); warShut.clear(); warKey = ""; rankKey = ""; rankAt = 0; dullAt = -1; feedKey = ""; endingShut = false;
    if (S.follow != null && !w.city.has(S.follow)) S.follow = null;
    if (w.view) {
      if (typeof w.view.setHistory === "function") attempt("history", () => w.view.setHistory(h));
      else { const old = { view: w.view, canvas: w.canvas }; w.canvas = document.createElement("canvas"); w.canvas.setAttribute("role", "img"); w.canvas.setAttribute("aria-label", "The globe of " + w.name); w.canvas.className = "coming"; $("globe").append(w.canvas); w.view = attempt("globe", () => A.Render.create(w.canvas, w.world, h), null); w.labels.clear(); shown = []; retire(old); wire(w); reveal(w); rateSent = -1; }
    }
    const gone = S.sel && !(S.sel.type === "civ" ? w.civ.has(S.sel.id) : S.sel.type === "city" ? w.city.has(S.sel.id) : true);
    if (gone) closePanel(); else if (S.panel) renderPanel();
    if (S.sel && w.view) attempt("select", () => w.view.select(S.sel));
    countNudges(); drawRiver(); paint(true);
    return { ok: true, nudges: h.nudges || [] };
  }
  async function undoAsk(q) {
    if (asking || !S.asks.includes(q)) return;
    const me = (asking = { stop: new AbortController(), slow: 0 }); document.body.classList.add("asking"); reply("Taking it back", []); await tick();
    const out = await replay(S.asks.filter((x) => x !== q), S.year, () => asking === me); if (asking !== me) return; stopAsking();
    reply(out.ok ? "Undone: " + q.text : out.why, [], 6000); if (S.panel === "nudges" && !S.asks.length) closePanel();
  }

  function openRenew() { closeMenu(); $("renew").hidden = false; $("new-world").setAttribute("aria-expanded", "true"); $("renew-name").focus({ preventScroll: true }); }
  function closeRenew() { if ($("renew").contains(document.activeElement)) $("play").focus({ preventScroll: true, focusVisible: false }); $("renew").hidden = true; $("new-world").setAttribute("aria-expanded", "false"); }

  // ---------- ending ----------
  function showEnding(on) {
    $("ending").hidden = !on; document.body.classList.toggle("ended", on);
    if (!on) return;
    if (S.panel && innerWidth <= 1080) closePanel();
    let top = null, most = 0; W.pops.forEach((a, id) => { if (a[a.length - 1] > most) { most = a[a.length - 1]; top = id; } }); // step back and look at all of it
    if (W.view && !still.matches) attempt("fly", () => W.view.flyTo(top != null ? W.civ.get(top).capital : W.history.civs[0].capital, { ms: 4200, distance: far(3.75) }));
    const h = W.history, e = h.ending || { title: "Ten thousand years", text: "" };
    $("ending-title").textContent = e.title; $("ending-text").textContent = e.text; $("copy-note").textContent = "";
    $("ending-sum").textContent = h.civs.length + " peoples, " + h.cities.length + " cities, " + W.turns.length + " turning points.";
    $("live").textContent = "Year 10,000. " + e.title;
    if (musicOn) attempt("cue", () => music.cue("golden", 5));
  }

  // ---------- controls ----------
  function setMode(m) {
    S.mode = ["living", "peoples", "climate"].includes(m) ? m : "living";
    document.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === S.mode));
    if (W && W.view) attempt("mode", () => W.view.setMode(S.mode));
  }
  // Each world has its own key, mode and tempo, so it gets its own instance.
  function newMusic(w) {
    if (!music) return;
    attempt("music", () => music.stop()); music = null;
    if (musicOn) try { startMusic(w); } catch (e) { noSound(e); }
  }
  function startMusic(w) {
    music = A.Music.create(w ? w.seed : key(DEFAULT)); voice = null;
    if (w) music.setState(moodAt(w, 0)); music.setVolume($("volume").value / 100); music.start();
  }
  function moodAt(w, y) { const e = w.history.era(y); return { mood: e.mood, tension: e.tension, tech: e.tech, pop01: clamp(Math.sqrt(w.history.worldPop(y) / w.maxPop), 0, 1), year: y }; }
  let voice = null, voiceAt = 0;
  function leadVoice() { // the largest people lends the music its motif
    if (clock < voiceAt) return;
    let b = null, bp = 0; const i = Math.round(S.year / 50);
    W.pops.forEach((a, id) => { if (a[i] > bp) { bp = a[i]; b = id; } });
    if (b != null && b !== voice) { voice = b; voiceAt = clock + 20000; music.setLanguageSeed(W.seed + ":" + W.civ.get(b).lang.name); }
  }
  function toggleSound() { // always called from a click or a key press
    const b = $("sound"); if (b.disabled) return;
    musicOn = !musicOn;
    try {
      if (musicOn) { startMusic(W); if (W) attempt("music", () => music.setState(moodAt(W, S.year))); slowTick = 0; }
      else { music.stop(); music = null; }
    } catch (e) { return noSound(e); }
    b.textContent = musicOn ? "Sound on" : "Sound off"; b.setAttribute("aria-pressed", musicOn); $("volume-wrap").hidden = !musicOn;
  }
  function noSound(e) { if (e) console.warn("Aeon: sound", e); musicOn = false; const b = $("sound"); b.textContent = "No sound here"; b.title = "The music could not be loaded"; b.setAttribute("aria-pressed", "false"); b.disabled = true; $("volume-wrap").hidden = true; }
  function setBare(on) { const was = bare; bare = on; document.body.classList.toggle("bare", on); $("unhide").hidden = !on; $("tip").hidden = true; if (on) $("unhide").focus({ preventScroll: true, focusVisible: false }); else if (was && S.phase === "main") $("play").focus({ preventScroll: true, focusVisible: false }); }
  function closeMenu() { $("tools").classList.remove("open"); $("menu").setAttribute("aria-expanded", "false"); }
  const help = { open() { closeMenu(); const d = $("help"); if (!d.open) d.showModal ? d.showModal() : d.setAttribute("open", ""); }, close() { const d = $("help"); d.close ? d.close() : d.removeAttribute("open"); } };

  function copyName() {
    const name = W.name, say = (t) => { $("copy-note").textContent = t; }, fail = () => say("Copying is blocked here. The word to type is: " + name);
    try { navigator.clipboard.writeText(name).then(() => say("Copied. Anyone who types “" + name + "” grows this same world" + (S.asks.length ? ", without your nudges." : ".")), fail); } catch (e) { fail(); }
  }

  function wireUI() {
    STAGES.forEach((s) => $("stages").append(el("li", "", s)));
    $("begin").onsubmit = (e) => { e.preventDefault(); begin($("seed").value); };
    $("seed").addEventListener("input", () => { if (W) $("seed-note").textContent = ""; });
    $("grow-back").onclick = toIntro;
    $("play").onclick = () => setPlaying(!S.playing);
    $("prev").onclick = () => jump(-1); $("next").onclick = () => jump(1);
    SPEEDS.forEach((q, i) => { const b = el("button", "btn", q.n); b.title = "About " + q.v + " years a second"; b.addEventListener("click", () => setSpeed(i)); $("speeds").append(b); });
    S.rank = innerWidth > 1080;
    $("open-rank").onclick = () => { const on = !S.rank; if (on) only("rank"); S.rank = on; rankAt = 0; slowTick = 0; if (S.panel && on) closePanel(); closeMenu(); };
    $("rank-close").onclick = () => { S.rank = false; slowTick = 0; $("play").focus({ preventScroll: true, focusVisible: false }); };
    $("follow-close").onclick = () => { S.follow = null; $("follow").hidden = true; slowTick = 0; if (W.view) attempt("select", () => W.view.select(null)); };
    $("follow-name").onclick = () => select({ type: "city", id: S.follow });
    $("speed").onclick = () => setSpeed((S.speed + 1) % SPEEDS.length);
    $("cinema").onclick = () => { setCinema(!S.cinema); if (S.cinema && !S.playing && !still.matches) setPlaying(true); };
    document.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
    $("open-chronicle").onclick = () => openPanel("chronicle"); $("open-peoples").onclick = () => openPanel("peoples");
    $("panel-close").onclick = closePanel; $("panel-back").onclick = back;
    $("sound").onclick = toggleSound; $("volume").oninput = () => { if (music) attempt("volume", () => music.setVolume($("volume").value / 100)); };
    $("help-open").onclick = help.open; $("help-close").onclick = help.close; $("help").addEventListener("click", (e) => { if (e.target === $("help")) help.close(); });
    $("hide").onclick = () => { closeMenu(); setBare(true); }; $("unhide").onclick = () => setBare(false);
    $("menu").onclick = () => { const o = $("tools").classList.toggle("open"); $("menu").setAttribute("aria-expanded", o); };
    $("new-world").onclick = () => ($("renew").hidden ? openRenew() : closeRenew()); $("another").onclick = openRenew;
    $("renew").onsubmit = (e) => { e.preventDefault(); const n = clean($("renew-name").value); if (!n) { $("renew-name").focus(); return; } $("renew-name").value = ""; begin(n); };
    $("ask").onsubmit = (e) => { e.preventDefault(); wish($("wish").value); };
    $("wish").addEventListener("focus", () => { if (hinted || S.asks.length || asking || !$("reply").hidden) return; hinted = true; reply("A war, a plague, a volcano, a golden age, an invention, a new people: say it in your own words.", [], 12000); });
    $("open-nudges").onclick = () => openPanel("nudges"); $("copy").onclick = copyName;
    $("ending-close").onclick = () => { endingShut = true; showEnding(false); $("play").focus({ preventScroll: true }); };
    addEventListener("pointerdown", (e) => { if (W && e.target === W.canvas) touched = clock; }, true); addEventListener("pointerdown", handBack, true); addEventListener("wheel", handBack, { capture: true, passive: true });
    addEventListener("pointerdown", (e) => { if (forming) { forming = clock; if (W && W.view && W.view.skipIntro) attempt("skip", () => W.view.skipIntro()); } else if (!e.target.closest || !e.target.closest("#tools,#menu,#renew,#another")) { closeMenu(); if (!$("renew").hidden) closeRenew(); } });
    wireTimeline(); setSpeed(S.speed); tint(null);
    if (!A.Music) noSound();

    addEventListener("keydown", (e) => {
      if (S.phase !== "main" || forming || e.ctrlKey || e.metaKey || e.altKey || $("help").open) return;
      const t = e.target, typing = t.matches && (t.matches("input:not([type=range]),textarea,select") || t.isContentEditable), onButton = t.matches && t.matches("button") && t.id !== "play";
      if (e.key === "Escape" && t.id === "wish") { if (asking) { stopAsking(); quietReply(); } else { quietReply(); t.blur(); } return; }
      if (e.key === "Escape" && !$("renew").hidden) { closeRenew(); return; }
      if (e.key === "Escape") { if ($("tools").classList.contains("open")) { closeMenu(); $("menu").focus(); } else if (bare) setBare(false); else if (S.panel) closePanel(); else if (!$("ending").hidden) $("ending-close").click(); return; }
      if (typing) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, inPanel = $("panel-body").contains(t);
      let hit = true;
      if (k === " ") { if (onButton) return; if (!e.repeat) setPlaying(!S.playing); }
      else if (k === "ArrowLeft" || k === "ArrowRight") { const d = k === "ArrowLeft" ? -1 : 1; e.shiftKey ? jump(d) : setYear(S.year + d * 50); }
      else if ((k === "ArrowUp" || k === "ArrowDown") && !inPanel) setSpeed(S.speed + (k === "ArrowUp" ? 1 : -1));
      else if (k === "m") toggleSound();
      else if (k === "h") setBare(!bare);
      else if (k === "/") { if (bare) setBare(false); $("wish").focus({ preventScroll: true }); }
      else if (k === "c") $("cinema").click();
      else if (k === "1" || k === "2" || k === "3") setMode(["living", "peoples", "climate"][k - 1]);
      else hit = false;
      if (hit) e.preventDefault();
    });
    let rs = 0;
    addEventListener("resize", () => { cancelAnimationFrame(rs); rs = requestAnimationFrame(() => { if (!W) return; if (W.view) attempt("resize", () => W.view.resize()); W.labels.forEach((L) => (L.w = 0)); feedKey = ""; slowTick = 0; }); });
    document.addEventListener("visibilitychange", () => { if (W && W.view) attempt("pause", () => W.view.setPaused(document.hidden)); });
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => { if (W) W.labels.forEach((L) => (L.w = 0)); drawTimeline(); });
  }

  // ---------- start ----------
  const plain = () => ({ v: 1, seed: S.phase === "main" ? S.name : null, year: Math.round(S.year), mode: S.mode, sel: S.panel === "inspect" ? S.sel : null, playing: S.playing, speed: S.speed, cinema: S.cinema, rank: S.rank, follow: S.follow, war: warAuto ? null : S.war, typed: $("seed").value, wish: $("wish").value, asks: S.asks });
  let started = false;
  async function start(d) {
    if (started) return; started = true;
    d = d && typeof d === "object" ? d : {};
    if (SPEEDS[d.speed]) setSpeed(d.speed);
    if (typeof d.rank === "boolean") S.rank = d.rank;
    if (d.mode) setMode(d.mode);
    if (typeof d.wish === "string") $("wish").value = d.wish;
    if (typeof d.typed === "string" && !$("seed").value) $("seed").value = d.typed;
    requestAnimationFrame(frame);
    if (d.seed) return begin(d.seed, d);
    if (root.aeonBegin && clean($("seed").value)) return begin($("seed").value);
    phase("intro");
    introYear = 0;
    try { await grow(DEFAULT, true); if (W && !still.matches && W.view && typeof W.view.intro === "function" && S.phase === "intro") { forming = clock + FORMING; attempt("intro", () => W.view.intro(FORMING)); } if (W) reveal(W); if (S.phase === "intro") $("seed-note").textContent = ""; }
    catch (e) { console.error(e); if (S.phase === "intro") $("seed-note").textContent = e.message === "part" ? "A part of Aeon did not load. Reload the page to try again." : "The world behind this page did not grow, but yours still may."; }
  }

  A.App = { state: S, get world() { return W; }, setYear, setPlaying, setCinema, select, begin, followCity, watchWar, wish, undoAsk, get rate() { return rate; }, introDone: () => !!W && !forming }; // for tests
  wireUI();
  const hot = root.claude && root.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(plain);
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})(typeof window !== "undefined" ? window : globalThis);
