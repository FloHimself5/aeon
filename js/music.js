// Aeon's score. Two halves:
//   Composer: pure logic, runs in node, turns (seed, state, beat) into notes. Its clock is musical time.
//   Engine:   Web Audio graph and instruments, plays whatever the composer hands it.
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mod = (a, n) => ((a % n) + n) % n;
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);

  /* ------------------------------------------------------------------ composer */

  // Brightest to darkest. Neighbours differ by a single note, so an age can darken without leaving the key.
  const MODES = [
    ["lydian", [0, 2, 4, 6, 7, 9, 11]], ["ionian", [0, 2, 4, 5, 7, 9, 11]], ["mixolydian", [0, 2, 4, 5, 7, 9, 10]],
    ["dorian", [0, 2, 3, 5, 7, 9, 10]], ["aeolian", [0, 2, 3, 5, 7, 8, 10]], ["phrygian", [0, 1, 3, 5, 7, 8, 10]],
  ];
  const MOODS = {
    //            tempo   density  mode shift  harmony: major/minor/dim taste, bars per chord
    dawn:       { bpm: 0.82, dens: 0.2,  shift: 0,  maj: 0.2, min: 0.2, dim: -4, hold: 2 },
    growth:     { bpm: 1.0,  dens: 0.5,  shift: 0,  maj: 0.4, min: 0.2, dim: -3, hold: 1 },
    golden:     { bpm: 0.94, dens: 0.75, shift: -1, maj: 0.9, min: 0.2, dim: -4, hold: 1 },
    strife:     { bpm: 1.22, dens: 0.7,  shift: 1,  maj: 0,   min: 0.8, dim: -0.8, hold: 1 },
    dark:       { bpm: 0.66, dens: 0.05, shift: 1,  maj: 0,   min: 0.5, dim: -4, hold: 4 },
    industrial: { bpm: 1.3,  dens: 0.85, shift: 0,  maj: 0.2, min: 0.4, dim: -2, hold: 2 },
    stellar:    { bpm: 0.76, dens: 0.38, shift: -1, maj: 0.7, min: 0.3, dim: -4, hold: 2 },
  };
  // The ruler game's rooms. While one is set it replaces the age's mood; the age still colours mode, tension and instruments.
  const SCENES = {
    founding: { bpm: 0.8,  dens: 0.25, shift: 0, maj: 0.6, min: 0.2, dim: -4, hold: 2 },
    court:    { bpm: 0.74, dens: 0.3,  shift: 0, maj: 0.4, min: 0.4, dim: -4, hold: 2 },
    report:   { bpm: 0.82, dens: 0.4,  shift: 0, maj: 0.5, min: 0.3, dim: -4, hold: 1 },
    envoy:    { bpm: 0.84, dens: 0.35, shift: 0, maj: 0.3, min: 0.4, dim: -3, hold: 2 },
    exile:    { bpm: 0.66, dens: 0.05, shift: 1, maj: 0,   min: 0.5, dim: -4, hold: 4 },
  };
  const RULER = ["turn", "offer", "treaty", "betrayal", "heir", "funeral", "loss", "return"]; // these matter to the player: weight 4 unless told otherwise
  const PHASES = ["founding", "court", "years", "report", "envoy", "exile"];
  const STYLE = Object.assign({}, MOODS, SCENES);
  // How a temperament sings: its steps, its leap, the note values it likes, and its instrument by age (early, middle, late).
  const TEMPERS = {
    warlike:    { step: 0.6,  leap: [4, 5], up: 0.9, likes: (l) => (l === 1.5 ? 2 : 0), voice: ["flute", "viol", "viol"] },
    seafaring:  { step: 0.7,  leap: [3, 4], up: 0.7, likes: (l) => (l === 2 || l === 1.5 ? 1 : 0), voice: ["flute", "flute", "glass"] },
    devout:     { step: 0.95, leap: [2, 3], up: 0.6, likes: (l) => (l === 1 || l === 3 ? 1 : l === 0.5 ? -1 : 0), voice: ["flute", "bell", "bell"] },
    inventive:  { step: 0.45, leap: [3, 5], up: 0.8, likes: (l) => (l === 0.5 ? 0.6 : 0), voice: ["pluck", "pluck", "glass"] },
    mercantile: { step: 0.75, leap: [2, 4], up: 0.6, likes: (l) => (l === 0.5 ? 1 : l >= 3 ? -1 : 0), voice: ["pluck", "pluck", "viol"] },
  };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const RHYTHM = {
    3: [[[1.5, .5, 1], [2, 1], [1, 1, 1], [1, .5, .5, 1], [1, 2]], [[3], [1, 2], [.5, .5, 2], [1, 1, 1]]],
    4: [[[1.5, .5, 1, 1], [2, 1, 1], [1.5, .5, 2], [1, .5, .5, 2], [3, 1], [1, 1, 2]], [[1, 3], [2, 2], [1, 1, 2], [.5, .5, 3]]],
    5: [[[3, 2], [1.5, .5, 1, 2], [2, 1, 2], [1, 2, 2]], [[2, 3], [1, 1, 3], [.5, .5, 1, 3]]],
  };
  const DRUMS = { // [beat, weight]
    3: [[[0, 1], [2, .5]], [[0, 1], [1.5, .5], [2, .6]], [[0, 1], [1, .4], [2.5, .5]]],
    4: [[[0, 1], [2.5, .6]], [[0, 1], [1.5, .5], [3, .6]], [[0, 1], [2, .6], [3.5, .5]], [[0, 1], [.5, .4], [2, .7]]],
    5: [[[0, 1], [3, .7]], [[0, 1], [1.5, .5], [3, .8], [4.5, .4]], [[0, 1], [2, .5], [3, .8]]],
  };

  // Motif notes are {d: scale degree, t: start beat, l: length}. These are the classical ways to vary one.
  const T = {
    shift: (m, n) => m.map((x) => ({ d: x.d + n, t: x.t, l: x.l })),
    stretch: (m, k) => m.map((x) => ({ d: x.d, t: x.t * k, l: x.l * k })),
    invert: (m) => m.map((x) => ({ d: 2 * m[0].d - x.d, t: x.t, l: x.l })),
    retro: (m) => { const end = Math.max.apply(null, m.map((x) => x.t + x.l)); return m.map((x) => ({ d: x.d, t: end - x.t - x.l, l: x.l })).reverse(); },
    head: (m, n) => m.slice(0, n),
    at: (m, t) => m.map((x) => ({ d: x.d, t: x.t + t, l: x.l })),
    cadence: (m, d) => m.map((x, i) => (i === m.length - 1 ? { d: 7 * Math.round((x.d - d) / 7) + d, t: x.t, l: x.l } : x)),
    ornament: (m, r, p) => {
      const out = [];
      m.forEach((x, i) => {
        const nx = m[i + 1];
        if (x.l >= 1 && nx && r.chance(p)) { // fill a gap with a passing note, or turn around the note
          const gap = nx.d - x.d, via = Math.abs(gap) >= 2 ? x.d + Math.sign(gap) * Math.floor(Math.abs(gap) / 2) : x.d + (gap > 0 ? -1 : 1);
          out.push({ d: x.d, t: x.t, l: x.l - 0.5 }, { d: via, t: x.t + x.l - 0.5, l: 0.5 });
        } else out.push(x);
      });
      return out;
    },
  };

  function makeTheme(seed) {
    const r = A.rng(seed + ":music");
    const home = r.pick([1, 2, 2, 3, 3, 3, 4, 4]);
    const meter = r.pick([4, 4, 4, 3, 3, 5]);
    let motif = null;
    for (let guard = 0; guard < 200; guard++) {
      const lens = r.pick(RHYTHM[meter][0]).concat(r.pick(RHYTHM[meter][1]));
      if (lens.length < 4 || lens.length > 7) continue;
      const leapAt = r.int(1, lens.length - 2), up = r.chance(0.72) ? 1 : -1;
      let d = r.pick([0, 0, 2, 4]), t = 0, dir = -up;
      const m = lens.map((l, i) => {
        if (i === leapAt) { d += up * r.int(3, 5); dir = -up; } // one signature leap, then fall back by step
        else if (i > 0) { const q = r(); d += q < 0.78 ? dir : q < 0.93 ? dir * 2 : 0; if (r.chance(0.2)) dir = -dir; }
        const n = { d, t, l }; t += l; return n;
      });
      m[m.length - 1].d = [0, 1, 4, 7].reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a));
      const ds = m.map((x) => x.d);
      if (Math.min.apply(null, ds) < -3 || Math.max.apply(null, ds) > 8 || new Set(ds).size < 4) continue;
      if (Math.abs(ds[ds.length - 1] - ds[ds.length - 2]) > 3) continue;
      motif = m; break;
    }
    if (!motif) motif = [0, 1, 4, 3, 2, 0].map((d, i) => ({ d, t: i * meter / 3, l: meter / 3 }));
    return {
      seed, home, meter, motif, mode: MODES[home][0], tonic: r.int(45, 55), bpm: r.int(62, 82),
      drum: r.pick(DRUMS[meter]), arp: r.pick([[0, 1, 2, 3, 2, 1], [0, 2, 1, 3], [0, 2, 3, 1, 2], [3, 1, 2, 0], [0, 1, 3, 2, 1]]),
      leadPan: r.range(-0.2, 0.2),
    };
  }

  // Another language bends the theme: same rhythm skeleton and first notes, a different turn in the middle.
  function dialect(theme, langSeed) {
    if (langSeed === undefined || langSeed === null || langSeed === "") return theme.motif;
    const r = A.rng(theme.seed + ":tongue:" + langSeed), m = theme.motif.map((x) => ({ d: x.d, t: x.t, l: x.l }));
    const i = r.int(1, m.length - 2), old = m[i].d;
    m[i].d = clamp(old + r.pick([-2, -1, 1, 2]), -3, 8);
    if (m[i].d === old) m[i].d = old - 1;
    for (let k = 0; k < m.length - 1; k++) { // one rhythmic inflection: long-short becomes dotted, or even
      const a = m[k], b = m[k + 1], sum = a.l + b.l;
      if (sum >= 2 && sum <= 3 && r.chance(0.5)) { a.l = a.l === sum / 2 ? sum * 0.75 : sum / 2; b.t = a.t + a.l; b.l = sum - a.l; break; }
    }
    return m;
  }

  // A people's own theme. It opens with the world's first two notes, in the world's key and metre, and then goes its own way.
  function makePeople(theme, seed, temper) {
    const r = A.rng(theme.seed + ":people:" + seed), names = Object.keys(TEMPERS), tm = has(TEMPERS, temper) ? temper : r.pick(names), P = TEMPERS[tm];
    const world = theme.motif.map((x) => x.d).join(), R = RHYTHM[theme.meter];
    for (let guard = 0; guard < 400; guard++) {
      const pair = () => r.pick(R[0]).concat(r.pick(R[1])), like = (ls) => ls.reduce((a, l) => a + P.likes(l), 0);
      let lens = pair(); for (let k = 0; k < 3; k++) { const o = pair(); if (like(o) > like(lens)) lens = o; }
      if (lens.length < 4 || lens.length > 7) continue;
      const leapAt = r.int(2, lens.length - 2), up = r.chance(P.up) ? 1 : -1;
      let d = theme.motif[0].d, t = 0, dir = r.chance(0.5) ? 1 : -1;
      const m = lens.map((l, i) => {
        if (i === 1) d = theme.motif[1].d;
        else if (i === leapAt) { d += up * r.int(P.leap[0], P.leap[1]); dir = -up; }
        else if (i > 0) { d += r.chance(P.step) ? dir : dir * 2; if (r.chance(0.2)) dir = -dir; }
        const n = { d, t, l }; t += l; return n;
      });
      const last = m[m.length - 1]; last.d = [0, 1, 4, 7].reduce((a, b) => (Math.abs(b - last.d) < Math.abs(a - last.d) ? b : a));
      const ds = m.map((x) => x.d);
      if (Math.min.apply(null, ds) < -3 || Math.max.apply(null, ds) > 9 || new Set(ds).size < 4 || ds.join() === world) continue;
      if (Math.abs(last.d - ds[ds.length - 2]) > 3) continue;
      return { seed: String(seed), temper: tm, motif: m };
    }
    return { seed: String(seed), temper: tm, motif: dialect(theme, "people" + seed) };
  }

  function makeComposer(seed) {
    seed = String(seed);
    const theme = makeTheme(seed), M = theme.meter;
    let motif = theme.motif, mood = "dawn", moodSince = -99, phraseNo = 0, phrase = null, pos = 0, time = 0, bpm = 0;
    const want = { mood: "dawn", tension: 0.1, tech: 0, pop01: 0, year: 0 }, now = { tension: 0.1, tech: 0, pop01: 0, year: 0 };
    let prevChord = 0, pending = null, cueNo = 0, lastCue = -99, eventRate = 0, eventAt = 0;
    const lastOf = {};
    let people = null, guest = null, phase = null, stale = false, sceneNo = 0, wasGuest = null;
    const played = new Set();
    const styleNow = () => (phase && phase !== "years" ? phase : want.mood);
    const voiceOf = (who, tech) => TEMPERS[who.temper].voice[tech < 2.5 ? 0 : tech < 9.5 ? 1 : 2];

    const scaleOf = (md) => MODES[clamp(theme.home + STYLE[has(SCENES, md) && md !== "exile" ? want.mood : md].shift, 0, 5)][1];
    const pitch = (d, scale) => theme.tonic + 12 * Math.floor(d / 7) + scale[mod(d, 7)];
    const triad = (c, scale) => {
      const a = pitch(c, scale), th = pitch(c + 2, scale) - a, fi = pitch(c + 4, scale) - a;
      return fi === 6 ? "dim" : th === 4 ? "maj" : "min";
    };
    const density = () => {
      if (mood === "dark") return MOODS.dark.dens;
      return clamp(STYLE[mood].dens + 0.3 * (now.tension - 0.4) + 0.14 * (now.pop01 - 0.5), 0.1, 1);
    };

    // The nearest chord tones to fixed centres: chords move by the smallest step without being told to.
    function voicing(c, scale, centres, extra) {
      const pcs = [mod(c, 7), mod(c + 2, 7), mod(c + 4, 7)], out = [];
      if (extra) pcs.push(mod(c + extra, 7));
      centres.forEach((ctr) => {
        let best = null, bd = 99;
        for (let d = -7; d < 24; d++) {
          if (pcs.indexOf(mod(d, 7)) < 0) continue;
          const p = pitch(d, scale), dist = Math.abs(p - ctr);
          if (dist < bd && out.every((q) => Math.abs(q - p) >= 3)) { bd = dist; best = p; }
        }
        if (best !== null && bd < 9) out.push(best);
      });
      return out;
    }

    // Harmony is fitted to the melody rather than the reverse, so the theme stays intact.
    function harmonise(lines, bars, scale, r) {
      const md = STYLE[mood], out = [];
      let prev = prevChord;
      for (let b = 0; b < bars; b += md.hold) {
        const t0 = b * M, t1 = Math.min(bars, b + md.hold) * M;
        let best = 0, bs = -99;
        for (let c = 0; c < 7; c++) {
          let s = md[triad(c, scale)] + r() * (mood === "court" ? 1.3 : 0.5);
          lines.forEach((ln) => ln.notes.forEach((n) => {
            const ov = Math.min(t1, n.t + n.l) - Math.max(t0, n.t);
            if (ov <= 0) return;
            const iv = mod(n.d - c, 7);
            s += ln.w * (ov / (t1 - t0)) * (iv === 0 || iv === 2 || iv === 4 ? 1.8 : iv === 6 ? 0.2 : -0.7);
          }));
          const mv = mod(c - prev, 7);
          s += mv === 0 ? -0.8 : mv === 3 || mv === 4 ? 0.4 : mv === 5 || mv === 2 ? 0.25 : 0;
          if (b === 0 && c === 0) s += 1.1;
          if (t1 === bars * M && (c === 4 || c === 3 || (c === 0 && mood !== "strife"))) s += 0.5;
          if (mood === "dawn" || mood === "dark" || mood === "exile") s += c === 0 ? 1.5 : 0;
          if (s > bs) { bs = s; best = c; }
        }
        out.push({ c: best, t: t0, l: t1 - t0 }); prev = best;
      }
      return out;
    }

    // Which theme carries this phrase. Without a people it is always the world's.
    function tune() {
      if (!people) return motif;
      return phase === "years" || !phase ? (phraseNo % 3 === 2 ? motif : people.motif) : people.motif;
    }
    // Court has to bear an evening's thinking: six kinds of phrase in a fresh order each time round, most without a melody.
    const COURT = ["theme", "rest", "strings", "world", "bells", "hymn"];
    function courtKind(n) {
      if (n === 0) return "theme";
      const deal = (k) => { const r = A.rng(seed + ":music:court:" + k), a = COURT.slice(); for (let i = 5; i > 0; i--) { const j = r.int(0, i), t = a[i]; a[i] = a[j]; a[j] = t; } if (k === 0 && a[1] === "theme") { a[1] = a[3]; a[3] = "theme"; } return a; };
      const round = Math.floor(n / 6), a = deal(round);
      if (round && deal(round - 1)[5] === a[0]) { const t = a[0]; a[0] = a[2]; a[2] = t; }
      return a[n % 6];
    }

    function plan() {
      const world = motif, ours = tune(), scene = has(SCENES, mood) ? mood : "", kind = scene === "court" ? courtKind(sceneNo) : "";
      if (scene !== "court") return compose(ours, world, scene, kind, "");
      const was = [prevChord, phraseNo, sceneNo, wasGuest]; let ph; // a long stay must never play the same phrase twice: if it would, think again
      for (let go = 0; go < 12; go++) {
        [prevChord, phraseNo, sceneNo, wasGuest] = was;
        ph = compose(ours, world, scene, kind, go ? ":" + go : "");
        const id = A.hash(ph.notes.map((x) => x.inst + x.t + "," + x.midi).join());
        if (!played.has(id)) { if (played.size > 2000) played.clear(); played.add(id); break; }
      }
      return ph;
    }
    function compose(motif, world, scene, kind, salt) {
      const r = A.rng(seed + ":music:phrase:" + phraseNo + salt), age = A.rng(seed + ":music:age:" + Math.floor(now.year / 1000));
      const bars = 4, L = bars * M, scale = scaleOf(mood), dens = density(), tn = now.tension, tech = now.tech, pop = now.pop01;
      const notes = [], odd = phraseNo % 2 === 1;
      const add = (inst, t, l, midi, v, pan, group) => { while (midi > 86) midi -= 12; if (t >= 0 && t < L) notes.push({ inst, t, l, midi, v: clamp(v, 0.03, 1), pan: pan || 0, layer: group || inst }); };
      const len = motif.length;

      // 1. The theme, in the form this age knows it.
      let lead = [], counter = [], leadInst = "flute", leadOct = 7, leadV = 0.62;
      if (scene === "founding") { // the theme assembles itself while a place is chosen
        const k = clamp(2 + sceneNo, 2, len);
        lead = T.at(T.head(motif, k), r.pick([0, 0, 1])).filter((x) => x.t < 2 * M);
        if (sceneNo % 3 === 2) lead = T.stretch(motif, 2);
        else if (sceneNo && r.chance(0.5)) lead = lead.concat(T.at(T.head(motif, 2), 3 * M));
        leadInst = people && sceneNo % 2 ? voiceOf(people, tech) : "flute"; leadV = 0.5;
      } else if (scene === "court") {
        leadV = 0.42; leadInst = r.pick(tech < 2.5 ? ["flute", "flute", "pluck"] : ["flute", "viol", "pluck", "bell"]);
        if (kind === "theme") { lead = sceneNo % 12 < 6 ? T.stretch(motif, 2) : T.at(T.ornament(motif, r, 0.35), r.pick([0, M])); if (people && r.chance(0.6)) leadInst = voiceOf(people, tech); }
        else if (kind === "world") { lead = T.at(T.shift(T.head(r.chance(0.5) ? T.retro(world) : world, r.int(3, 4)), r.pick([0, 0, 1, -1, 2])), r.pick([0, M, M])); leadOct = r.pick([0, 7]); if (leadInst === "flute" || leadInst === "bell") leadOct = 7; }
        else if (kind === "bells") { lead = T.at(T.stretch(T.head(T.shift(r.chance(0.4) ? T.invert(motif) : motif, r.pick([0, 0, 1, 2, -2])), r.int(3, 4)), r.pick([1, 2])), r.pick([0, 1, 2, M])); leadInst = tech >= 9.5 ? "glass" : "bell"; leadOct = 14; leadV = 0.34; }
        else if (kind === "hymn") { lead = T.stretch(T.shift(T.ornament(r.chance(0.65) ? motif : r.chance(0.5) ? world : T.invert(motif), r, 0.25), r.pick([0, 0, 2, -3, -1])), 2); leadInst = tech < 2.5 ? "flute" : "viol"; leadOct = tech < 2.5 ? 7 : 0; leadV = 0.36; }
      } else if (scene === "report") { // told once in full, then left alone while it is read
        if (sceneNo % 3 === 0) lead = motif.concat(T.at(T.cadence(T.head(motif, 3), 0), 2 * M));
        else if (sceneNo % 3 === 2) lead = T.at(T.head(motif, 3), M);
        leadInst = people ? voiceOf(people, tech) : tech < 2.5 ? "flute" : "pluck"; leadV = 0.55;
      } else if (scene === "envoy") { // they speak, we answer; every third phrase is a silence to think in
        const th = guest || { motif: world, temper: "seafaring" }, vo = voiceOf(th, tech), me = people ? voiceOf(people, tech) : "flute";
        const mine = me === vo ? (me === "viol" ? "flute" : "viol") : me;
        if (sceneNo % 3 < 2) {
          lead = th.motif.map((x) => ({ d: x.d, t: x.t, l: x.l, inst: vo, pan: 0.35 }));
          if (sceneNo % 3 === 1 || r.chance(0.4)) lead = lead.concat(T.at(T.cadence(T.head(motif, r.int(3, len)), r.pick([0, 4])), 2 * M).map((x) => Object.assign(x, { inst: mine, pan: -0.3 })));
        }
        leadV = 0.5;
      } else if (scene === "exile") { // our theme, whole, with nobody to answer it
        lead = sceneNo % 2 ? T.head(T.stretch(T.retro(motif), 2), 3) : T.stretch(motif, 2);
        leadInst = tech < 3 ? "flute" : tech < 9 ? "viol" : "glass"; leadOct = leadInst === "viol" ? 0 : 7; leadV = 0.5;
      } else if (mood === "dawn") { // still being discovered: a few notes, a pause, a few more
        const k = clamp(3 + Math.floor(tech / 1.2), 3, len);
        lead = T.head(motif, k);
        if (r.chance(0.5)) lead = T.at(lead, 1).filter((x) => x.t < 2 * M);
        const reply = motif.slice(-3);
        if (odd || r.chance(0.55)) lead = lead.concat(T.at(reply, 2 * M - reply[0].t + (r.chance(0.5) ? 1 : 0)));
      } else if (mood === "growth") {
        lead = motif.concat(T.at(T.cadence(T.shift(T.head(motif, r.int(3, len)), r.pick([-1, 1, 2, -2])), odd ? 0 : 4), 2 * M));
        if (tech >= 3) lead = T.ornament(lead, age, 0.25);
        leadInst = tech < 2.5 ? "flute" : tech < 8 ? r.pick(["pluck", "flute", "viol"]) : tech < 10 ? r.pick(["viol", "glass"]) : "glass";
      } else if (mood === "golden") {
        lead = T.ornament(motif, age, 0.55).concat(T.at(T.cadence(T.shift(odd ? T.invert(motif) : motif, odd ? 4 : 2), odd ? 0 : 4), 2 * M));
        counter = T.stretch(motif, 2);
        leadInst = tech < 2.5 ? "flute" : tech < 9.5 ? (odd ? "flute" : "viol") : r.pick(["glass", "viol"]);
        leadV = 0.72;
      } else if (mood === "strife") { // broken into its head, pushed off the beat, climbing
        const h = T.head(age.chance(0.5) ? T.invert(motif) : motif, 3), span = h[2].t + 1;
        const bit = h.map((x) => ({ d: x.d, t: x.t, l: Math.min(x.l, 1) }));
        for (let b = 0; b < bars; b++) if (b < 3 || r.chance(tn)) lead = lead.concat(T.at(T.shift(bit, b), b * M + (b % 2 ? 0.5 : 0)).filter((x) => x.t < (b + 1) * M || span <= M));
        leadInst = tech < 2.5 ? "flute" : "viol"; leadV = 0.66;
      } else if (mood === "dark") { // the theme half remembered, one voice, then silence
        lead = T.head(T.stretch(odd ? T.retro(motif) : motif, 2), r.int(3, Math.max(3, Math.min(5, len)))).filter((x) => x.t < 3 * M);
        leadInst = tech < 3 ? "flute" : tech < 9 ? "viol" : "glass"; leadOct = leadInst === "viol" ? 0 : 7; leadV = 0.5;
      } else if (mood === "industrial") {
        lead = odd ? T.at(T.retro(T.head(motif, 4)), 2 * M) : T.stretch(motif, 2);
        leadInst = r.chance(0.7) ? "viol" : "bell"; leadV = 0.85;
      } else { // stellar: slow, wide, notes thrown between octaves
        lead = T.stretch(odd ? T.invert(motif) : motif, 2).map((x, i) => ({ d: x.d + (age.chance(0.3) && i ? 7 : 0), t: x.t, l: x.l }));
        leadInst = "glass"; leadV = 0.52;
      }
      if (people && !scene && motif === people.motif && (mood === "growth" || mood === "golden") && r.chance(0.6)) leadInst = voiceOf(people, tech);
      if (guest && scene !== "envoy" && scene !== "exile" && mood !== "dark" && (wasGuest !== guest || phraseNo % 3 === 0)) { // their screen is open: their theme looks in
        const g = T.at(T.head(guest.motif, 4), 2 * M);
        lead = lead.filter((x) => x.t < 2 * M).map((x) => ({ d: x.d, t: x.t, l: Math.min(x.l, 2 * M - x.t) })).concat(g.map((x) => Object.assign(x, { inst: voiceOf(guest, tech), pan: 0.4 })));
      }
      wasGuest = guest;
      lead = lead.filter((x) => x.t < L).map((x) => ({ d: x.d, t: x.t, l: Math.min(x.l, L - x.t), inst: x.inst, pan: x.pan }));
      counter = counter.filter((x) => x.t < L);

      // 2. Harmony under it.
      const chords = harmonise([{ notes: lead, w: 1 }, { notes: counter, w: 0.8 }], bars, scale, r);
      prevChord = chords[chords.length - 1].c;
      const chordAt = (t) => chords.filter((c) => c.t <= t).pop();

      lead.forEach((x) => {
        let p = pitch(x.d + leadOct, scale);
        while (p > 84) p -= 12;
        while (p < 50) p += 12;
        const arch = 1 - Math.abs((x.t + 0.5) / L - 0.5) * 0.35;
        const by = x.inst || leadInst;
        add(by, x.t, x.l * (by === "viol" || by === "flute" ? 0.97 : 1), p, leadV * arch * (mod(x.t, M) === 0 ? 1.08 : 0.95), x.pan === undefined ? theme.leadPan : x.pan, "lead");
      });

      // 3. Everything else. A dark age has nothing else.
      if (mood !== "dark" && mood !== "exile") {
        const tonicLow = theme.tonic - 12 < 36 ? theme.tonic : theme.tonic - 12; // small speakers cannot say much under 65 Hz
        const pad = (inst, centres, v, extra, spread) => {
          const live = {};
          chords.forEach((c) => {
            const vs = voicing(c.c, scale, centres.map((x) => theme.tonic + x), extra);
            vs.forEach((p, i) => {
              const h = live[p];
              if (h && Math.abs(h.t + h.l - c.t) < 0.01) h.l += c.l; // common tones are tied over, not struck again
              else { add(inst, c.t, c.l, p, v, (i / Math.max(1, vs.length - 1) - 0.5) * (spread || 0.8)); live[p] = notes[notes.length - 1]; }
            });
          });
        };
        const bass = (c) => { let p = pitch(c, scale); while (p >= tonicLow + 12) p -= 12; while (p < tonicLow) p += 12; return p; };
        const eighths = (fn) => { for (let i = 0; i < L * 2; i++) fn(i / 2, i, chordAt(i / 2)); };
        const drum = (inst, v, prob) => { for (let b = 0; b < bars; b++) theme.drum.forEach((h, i) => { if (i === 0 || r.chance(prob)) add(inst, b * M + h[0], 0.5, inst === "piston" ? null : i ? pitch(4, scale) - 12 : tonicLow, v * h[1] * r.range(0.85, 1), i ? 0.15 : -0.05, "perc"); }); };
        const bells = (p, v) => chords.forEach((c) => { if (r.chance(p)) { const k = r.pick([0, 2, 4]); let q = pitch(c.c + k + 14, scale); while (q > 86) q -= 12; add(r.chance(0.3) && tech >= 10 ? "glass" : "bell", c.t + r.pick([0, 1, M - 1]), 2, q, v, r.range(-0.6, 0.6)); } });
        const tense = tn > 0.55 ? 1 : tn < 0.3 && pop > 0.5 ? 6 : 0; // an added second when things are tight, a seventh at ease

        const warm = tech < 2.5 ? "breath" : "strings", soft = tech >= 10 ? "air" : "choir";
        const picked = (every, p, v) => { for (let b = 0; b < L; b += every) if (r.chance(p)) { const vs = voicing(chordAt(b).c, scale, [theme.tonic + 3, theme.tonic + 8, theme.tonic + 12, theme.tonic + 16], 0); add("pluck", b, 2, vs[theme.arp[Math.round(b / every) % theme.arp.length] % vs.length], v * r.range(0.75, 1), 0.25); } };

        if (scene === "founding") {
          pad("breath", [12, 19], 0.4, 0); if (sceneNo) pad(soft, [12, 16, 21], 0.22 + 0.03 * Math.min(4, sceneNo), 0);
          picked(1, 0.25 + 0.05 * Math.min(5, sceneNo), 0.32); bells(0.4, 0.26);
          if (sceneNo % 2) for (let b = 0; b < bars; b += 2) add("skin", b * M, 0.5, tonicLow, 0.24, 0, "perc");
        } else if (scene === "court") { // no drum at all; the fire, some strings, room to think
          const swell = 0.85 + 0.15 * Math.sin(sceneNo * 0.9); // slow tide across the phrases, so no two minutes sit at one level
          if (kind === "hymn" || kind === "rest") { pad(soft, [7, 12, 16], 0.34 * swell, tense); if (tech >= 2.5) chords.forEach((c) => add("strings", c.t, c.l, bass(c.c), 0.3, 0, "bass")); }
          else if (kind === "bells") pad("breath", [12, 19], 0.34 * swell, 0);
          else pad(warm, [7, 12, 16], (warm === "strings" ? 0.3 : 0.34) * swell, tense);
          if (kind === "strings" || kind === "theme") picked(kind === "theme" ? 2 : 1, kind === "theme" ? 0.55 : dens + 0.25, 0.32 * swell);
          if (kind === "rest" || kind === "strings") bells(0.35, 0.22);
          if (tn > 0.6) chords.forEach((c, i) => { if (i % 2 === 0) add(tech < 2.5 ? "breath" : "strings", c.t, c.l, pitch(0, scale), 0.26, 0, "bass"); }); // trouble outside: a held low note, no more
        } else if (scene === "report") {
          pad(warm, [7, 12, 16], 0.32 + 0.08 * pop, tense); picked(sceneNo % 3 === 1 ? 1 : 2, 0.6, 0.34);
          for (let b = 0; b < bars; b += 2) add("pluck", b * M, M, bass(chordAt(b * M).c), 0.42, -0.1, "bass");
          bells(0.3, 0.26);
        } else if (scene === "envoy") {
          pad(warm, [7, 12], 0.28 + 0.1 * tn, tn > 0.5 ? 1 : 0);
          for (let b = 0; b < L; b++) if (b % 2 === 0 || r.chance(0.25 + 0.4 * tn)) add("pluck", b, 1, b % M === 0 ? bass(chordAt(b).c) : bass(chordAt(b).c + 4), 0.3, -0.1, "bass"); // measured steps under the talk
          if (sceneNo % 3 === 2) bells(0.5, 0.24);
        } else if (mood === "dawn") {
          for (let b = 0; b < bars; b += 2) { const c = chordAt(b * M); add("breath", b * M, 2 * M, pitch(0, scale) + 12, 0.5, -0.4); if (r.chance(dens + 0.3)) add("breath", b * M + 1, 2 * M - 1, pitch(4, scale) + 12, 0.36, 0.4); if (c.c && r.chance(0.4)) add("breath", b * M + M, M, pitch(c.c + 7, scale), 0.25, 0); }
          drum("skin", 0.4 + tn * 0.2, dens + 0.25 * tn);
          if (tech >= 2) bells(0.2, 0.22);
        } else if (mood === "growth") {
          eighths((t, i, c) => {
            if (!r.chance(dens * (i % 2 ? 0.75 : 1.25))) return;
            const vs = voicing(c.c, scale, [theme.tonic + 3, theme.tonic + 8, theme.tonic + 12, theme.tonic + 16], 0);
            add("pluck", t, 1.5, vs[theme.arp[i % theme.arp.length] % vs.length], (i % (2 * M) === 0 ? 0.5 : 0.36) * r.range(0.8, 1), 0.3);
          });
          for (let b = 0; b < bars; b++) add("pluck", b * M, M, bass(chordAt(b * M).c), 0.55, -0.12, "bass");
          drum("frame", 0.3 + 0.15 * tn, dens * 0.8);
          if (tech >= 4) pad("strings", [7, 12, 16], 0.26 + 0.12 * pop, tense);
          else pad("breath", [12, 19], 0.22, 0);
          if (tech >= 2) bells(0.3, 0.3);
          if (tech >= 9) eighths((t, i) => { if (i % 2 && r.chance(0.5)) add("tick", t, 0.1, null, 0.22, 0.35, "perc"); });
        } else if (mood === "golden") {
          pad("strings", [4, 9, 14, 19], 0.5 + 0.12 * pop, tense, 1.1);
          pad(tech >= 10 ? "air" : "choir", [12, 16, 21], 0.46 + 0.12 * pop, 0);
          chords.forEach((c) => { add("strings", c.t, c.l, bass(c.c), 0.55, 0, "bass"); });
          counter.forEach((x) => { let p = pitch(x.d, scale); while (p > theme.tonic + 12) p -= 12; add("viol", x.t, Math.min(x.l, L - x.t), p, 0.34, -0.35, "counter"); });
          eighths((t, i, c) => {
            if (!r.chance(dens * (i % 2 ? 0.7 : 1))) return;
            const vs = voicing(c.c, scale, [theme.tonic + 7, theme.tonic + 12, theme.tonic + 16, theme.tonic + 21], 0);
            add(tech >= 10 ? "glass" : "pluck", t, 1.5, vs[theme.arp[i % theme.arp.length] % vs.length], 0.3 * r.range(0.75, 1), 0.4);
          });
          bells(0.65, 0.4); drum("frame", 0.3, 0.6);
        } else if (mood === "strife") {
          pad(tech < 2.5 ? "breath" : "strings", [0, 7, 12], 0.42 + 0.15 * tn, tense);
          const mach = tech >= 8;
          eighths((t, i, c) => {
            const beat = mod(t, M), acc = beat === 0 ? 1 : theme.drum.some((h) => h[0] === beat) ? 0.85 : 0.55;
            if (acc > 0.6 || r.chance(dens * 0.9)) add(mach ? "machine" : tech < 2.5 ? "skin" : "spic", t, 0.4, i % 8 === 7 && tn > 0.4 ? bass(c.c + 1) : bass(c.c) + (acc < 0.6 && r.chance(0.2) ? 12 : 0), 0.6 * acc, mach ? 0 : -0.25, "ostinato");
          });
          drum("skin", 0.62 + 0.25 * tn, 0.6 + 0.4 * tn);
          if (tn > 0.5) for (let k = 0; k < 4; k++) add("skin", L - 1 + k / 4, 0.25, theme.tonic, 0.3 + 0.09 * k, 0.25, "perc"); // a roll into the next phrase
          if (mach) drum("piston", 0.4, 0.3);
        } else if (mood === "industrial") {
          eighths((t, i, c) => { // the theme's outline, compressed into an engine
            const d = mod(motif[i % len].d, 8), snap = [0, 2, 4, 7].reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a));
            if (i % 2 === 0 || r.chance(dens)) add("machine", t, 0.42, bass(c.c) - pitch(c.c, scale) + pitch(c.c + snap, scale), (mod(t, M) === 0 ? 0.72 : i % 2 ? 0.42 : 0.55), i % 2 ? 0.18 : -0.18, "ostinato");
            if (i % 2 && r.chance(dens)) add("tick", t, 0.1, null, 0.4 * r.range(0.7, 1), 0.3, "perc");
          });
          for (let b = 0; b < L; b++) { if (mod(b, M) === 0 || mod(b, 2) === 0) add("piston", b, 0.4, null, mod(b, M) === 0 ? 0.62 : 0.45, 0, "perc"); }
          for (let b = 0; b < bars; b++) if (r.chance(0.5)) add("anvil", b * M + M - 1, 0.5, pitch(chordAt(b * M).c + 7, scale), 0.26, -0.4, "perc");
          pad("strings", [7, 12, 16, 21], 0.42 + 0.1 * pop, tense);
          if (tech >= 9) pad("air", [19, 24], 0.24, 0);
          chords.forEach((c) => add("strings", c.t, c.l, bass(c.c), 0.42, 0, "bass"));
        } else { // stellar
          pad("air", [7, 14, 19, 24], 0.6, tense || 1, 1.3);
          pad("choir", [12, 19], 0.28 + 0.14 * pop, 0);
          chords.forEach((c) => add("air", c.t, c.l, bass(c.c), 0.5, 0, "bass"));
          eighths((t, i, c) => { if (r.chance(dens * 0.5)) { const vs = voicing(c.c, scale, [theme.tonic + 19, theme.tonic + 24, theme.tonic + 28, theme.tonic + 31], 0); add("glass", t, 1, vs[theme.arp[i % theme.arp.length] % vs.length], 0.2 * r.range(0.6, 1), r.range(-0.8, 0.8)); } });
        }
      }
      if (phase === "years" && mood !== "strife" && mood !== "industrial") { // thirty years going by: a walking pulse beneath whatever age it is
        const q = A.rng(seed + ":music:walk:" + phraseNo), low = theme.tonic - 12 < 36 ? theme.tonic : theme.tonic - 12;
        const root = (c) => { let p = pitch(c, scale); while (p >= low + 12) p -= 12; while (p < low) p += 12; return p; };
        for (let i = 0; i < L * 2; i++) {
          const t = i / 2, c = chordAt(t).c, down = mod(t, M) === 0;
          if (mood === "dark") { if (i % 2 === 0) add("skin", t, 0.5, low, down ? 0.3 : 0.15, 0, "pulse"); continue; } // one voice and a heartbeat
          if (i % 2 === 0) add("skin", t, 0.5, low, down ? 0.4 : 0.22, -0.05, "pulse");
          if (i % 2 === 0 || q.chance(0.6)) add(tech < 2.5 ? "pluck" : tech >= 10 ? "machine" : "spic", t, 0.4, i % 4 === 3 ? root(c + 4) : root(c), (down ? 0.42 : i % 2 ? 0.24 : 0.32), -0.2, "pulse");
        }
      }
      notes.forEach((n) => { n.beat = Math.floor(n.t + 1e-6); n.off = n.t - n.beat + (n.l > 3 ? 0 : r() * 0.018); if (n.off < 0) n.off = 0; });
      phraseNo++; sceneNo++;
      return { bars, beats: L, notes, chords, scale, mood, lead, kind };
    }

    /* Cues: small gestures from the current chord and theme. Each entry is [inst, start, length, scale degree, velocity, pan]. */
    const G = {
      birth: (c, h, w) => h.map((d, i) => ["flute", i * 0.5, i === 2 ? 1.8 : 0.5, d + 7, 0.42]).concat([["bell", 0, 2, c + 14, 0.25]]),
      city: (c) => [["pluck", 0, 1, c + 7, 0.55, 0.3], ["pluck", 0.5, 1.5, c + 11, 0.5, 0.35], ["bell", 1, 2, c + 14, 0.3, 0.4]],
      war: (c, h, w) => [["skin", 0, 0.5, 0, 0.8], ["skin", 0.75, 0.25, 0, 0.45], ["skin", 1, 0.5, 0, 0.75], ["strings", 0, 1.6, c - 7, 0.6], ["strings", 0, 1.6, c - 3, 0.5]].concat(w >= 4 ? [["skin", 1.5, 0.3, 4, 0.55, 0.3], ["skin", 1.75, 0.3, 4, 0.6, 0.3], ["skin", 2, 0.8, 0, 0.9], ["strings", 2, 2, c, 0.6]] : []),
      conquest: (c) => [["strings", 0, 1, c + 7, 0.55], ["strings", 1, 1, c + 4, 0.55], ["strings", 2, 2, c, 0.6], ["skin", 0, 0.5, 0, 0.65], ["skin", 1, 0.5, 0, 0.65], ["skin", 2, 0.8, 0, 0.85]],
      peace: (c) => [["choir", 0, 2.5, c + 7, 0.5], ["choir", 0, 2.5, c + 11, 0.42, 0.3], ["choir", 0.5, 2.5, c + 9, 0.42, -0.3], ["bell", 1, 2, c + 14, 0.28]],
      plague: (c) => [["breath", 0, 3, c + 7, 0.5], ["bell", 0, 2, c + 11, 0.3, -0.4], ["bell", 1, 2, c + 9, 0.26, 0.3], ["bell", 2, 2, c + 7, 0.22, 0]],
      famine: (c) => [["viol", 0, 1.5, c + 8, 0.3], ["viol", 1.5, 2, c + 7, 0.26]],
      discovery: (c, h) => [["bell", 0, 1, h[0] + 7, 0.34, -0.3], ["bell", 0.25, 1, h[1] + 7, 0.34, 0], ["bell", 0.5, 1, h[2] + 7, 0.36, 0.2], ["pluck", 0.75, 1.5, c + 14, 0.45, 0.3], ["bell", 1, 2, c + 16, 0.3, 0.4]],
      wonder: (c, h, w) => [["choir", 0, 3, c + 7, 0.6], ["choir", 0, 3, c + 11, 0.55, 0.4], ["choir", 0.5, 3, c + 14, 0.5, -0.4], ["strings", 0, 3, c, 0.5]].concat(h.map((d, i) => ["bell", 1 + i * 0.5, 2, d + 14, 0.36, i * 0.3 - 0.3]), w >= 4 ? [["skin", 0, 1, 0, 0.6]] : []),
      voyage: (c) => [0, 2, 4, 7, 9].map((k, i) => ["pluck", i * 0.25, 1.5, c + k + (i > 2 ? 0 : 0), 0.34 + i * 0.03, -0.6 + i * 0.3]).concat([["breath", 0, 2.5, c + 7, 0.35, 0.3]]),
      schism: (c) => [["viol", 0, 1, c + 7, 0.36], ["viol", 1, 2, c + 9, 0.36, 0.5], ["strings", 1, 2, c + 4, 0.42, -0.5]],
      golden: (c, h) => [["strings", 0, 3, c, 0.55], ["strings", 0, 3, c + 4, 0.5, -0.4], ["strings", 0, 3, c + 9, 0.5, 0.4], ["choir", 0.5, 2.5, c + 7, 0.5]].concat(h.map((d, i) => ["bell", 0.5 + i * 0.5, 1.5, d + 14, 0.34, 0.2])),
      collapse: (c) => [["skin", 0, 1, 0, 0.85], ["strings", 0, 1, c + 4, 0.55], ["strings", 1, 1, c + 2, 0.48], ["strings", 2, 2.5, c - 7, 0.5], ["bell", 0, 3, c, 0.35]],
      prophet: (c, h) => h.map((d, i) => ["flute", i, i === 2 ? 2 : 0.95, 2 * h[0] - d + 7, 0.4, 0.2]).concat([["choir", 0, 3, c + 4, 0.3]]),
      disaster: (c) => [["skin", 0, 1, 0, 0.95], ["skin", 0.25, 0.5, 0, 0.5, -0.3], ["skin", 0.5, 0.5, 4, 0.4, 0.3], ["strings", 0, 2.5, c - 7, 0.6], ["breath", 0, 3, c, 0.5]],
      trade: (c) => [["pluck", 0, 0.5, c + 11, 0.4, -0.4], ["pluck", 0.25, 0.5, c + 9, 0.34, 0.4], ["pluck", 0.5, 1, c + 14, 0.42, -0.2]],
      // The ruler's own events. h is the player's opening, g the guest's.
      turn: (c, h, w) => [["skin", 0, 0.5, 0, 0.6], ["skin", 1, 0.5, 0, 0.7], ["strings", 0, 2, c - 7, 0.45], ["strings", 0.5, 2, c, 0.42]].concat(h.map((d, i) => ["pluck", i * 0.5, i === 2 ? 1.5 : 0.7, d + 7, 0.44 + 0.04 * i, 0.15])),
      offer: (c, h, w, g) => g.map((d, i) => ["pluck", i * 0.5, 0.8, d + 7, 0.42, 0.35]).concat([["flute", 1.5, 2, c + 8, 0.3, 0.3], ["bell", 1.5, 2, c + 11, 0.2, 0.4]]), // ends on a question
      treaty: (c, h, w, g) => [["viol", 0, 1, h[0] + 7, 0.34, -0.4], ["viol", 1, 2.5, c + 7, 0.34, -0.3], ["flute", 0, 1, g[0] + 9, 0.32, 0.4], ["flute", 1, 2.5, c + 11, 0.32, 0.3], ["choir", 1, 3, c + 7, 0.42], ["choir", 1, 3, c + 9, 0.36], ["bell", 1, 2.5, c + 14, 0.3], ["strings", 1, 3, c, 0.4]],
      betrayal: (c, h, w, g) => [["choir", 0, 1, c + 7, 0.4], ["choir", 0, 1, c + 9, 0.36], ["skin", 1, 1, 0, 0.9], ["strings", 1, 2.5, c - 7, 0.55], ["strings", 1, 2.5, c + 1, 0.42, 0.4], ["strings", 1, 2.5, c, 0.42, -0.4]].concat(g.map((d, i) => ["viol", 1.5 + i * 0.5, i === 2 ? 1.5 : 0.5, 2 * g[0] - d, 0.36, 0.3])),
      heir: (c, h) => h.map((d, i) => ["bell", i * 0.5, 1.5, d + 14, 0.4, -0.1 + i * 0.1]).concat([["bell", 2, 2.5, h[0] + 14, 0.32, 0.1], ["choir", 0.5, 3, c + 7, 0.34], ["choir", 0.5, 3, c + 11, 0.28, 0.3], ["flute", 2, 1.8, c + 9, 0.24, -0.2]]),
      funeral: (c, h) => [["skin", 0, 1, 0, 0.6], ["skin", 3, 1, 0, 0.45], ["bell", 0, 3, c, 0.34], ["choir", 0, 5, c, 0.4], ["choir", 0, 5, c + 4, 0.34, 0.3]].concat(h.slice().reverse().map((d, i) => ["viol", i * 1.5, i === 2 ? 2.5 : 1.45, d, 0.42, 0])), // the theme carried out backwards
      loss: (c, h) => [["skin", 0, 1, 0, 0.7], ["strings", 0, 1.5, c + 7, 0.48], ["strings", 1.5, 2.5, c + 4, 0.4], ["strings", 0, 4, c - 7, 0.4], ["viol", 0.5, 1, h[0] + 7, 0.36, -0.2], ["viol", 1.5, 2, h[1], 0.32, -0.2]], // begun, and dropped an octave
      return: (c, h) => h.map((d, i) => ["viol", i * 0.5, i === 2 ? 2.5 : 0.5, d + 7, 0.44]).concat([["skin", 0, 0.5, 0, 0.55], ["skin", 1, 1, 0, 0.8], ["strings", 1, 3, c, 0.5], ["strings", 1, 3, c + 4, 0.44, -0.3], ["choir", 1, 3, c + 7, 0.46], ["bell", 1, 2.5, c + 14, 0.34]]),
    };

    function cueNotes(p) {
      const ch = chordNow(), w = p.weight, h = T.head(people ? people.motif : motif, 3).map((x) => x.d), g3 = T.head(guest ? guest.motif : motif, 3).map((x) => x.d);
      cueNo++;
      let gs = G[p.type](ch.c, h, w, g3);
      if (p.type === "city" && people) gs = gs.concat(h.map((d, i) => ["flute", 1 + i * 0.5, i === 2 ? 1.5 : 0.5, d + 7, 0.36, -0.2])); // our own town: it is founded on our tune
      return gs.map((g) => {
        let m = pitch(g[3], phrase.scale);
        if (g[0] === "skin") { m = pitch(g[3], phrase.scale) - 12; if (m < 36) m += 12; }
        else { while (m > 86) m -= 12; while (m < 36) m += 12; }
        const beat = Math.floor(g[1]);
        return { inst: g[0], t: g[1], beat, off: g[1], l: g[2], midi: m, v: clamp(g[4] * (0.62 + 0.09 * w), 0.05, 1), pan: g[5] || 0, layer: "cue", cue: p.type };
      });
    }
    function chordNow() { return phrase.chords.filter((c) => c.t <= pos + 1e-6).pop() || phrase.chords[0]; }

    const self = {
      theme, scaleOf, density, transforms: T,
      get mood() { return mood; }, get time() { return time; }, get motif() { return motif; }, get phrase() { return phrase; }, get bpm() { return bpm; },
      state: now,
      setState(s) {
        if (!s) return;
        if (has(MOODS, s.mood)) want.mood = s.mood;
        want.tension = clamp(num(s.tension, want.tension), 0, 1); want.tech = clamp(num(s.tech, want.tech), 0, 11);
        want.pop01 = clamp(num(s.pop01, want.pop01), 0, 1); want.year = num(s.year, want.year);
      },
      setLanguageSeed(ls) { motif = dialect(theme, ls); },
      setPeople(p) { const next = p && p.seed !== undefined && p.seed !== null ? makePeople(theme, p.seed, p.temper) : null; if (JSON.stringify(next) !== JSON.stringify(people)) { people = next; stale = true; } },
      setGuest(s) { // temperament may be passed as {seed, temper}; a bare seed gets one of its own
        const o = s && typeof s === "object" ? s : { seed: s }, next = o.seed === undefined || o.seed === null || o.seed === "" ? null : makePeople(theme, o.seed, o.temper);
        if (JSON.stringify(next) === JSON.stringify(guest)) return; guest = next; if (guest) stale = true;
      },
      setPhase(p) { phase = PHASES.indexOf(p) >= 0 ? p : null; }, // anything else hands the music back to the ages
      get people() { return people; }, get guest() { return guest; }, get phase() { return phase; },
      // Accepts or refuses. History can run at hundreds of years a second, so most events must pass in silence.
      cue(type, weight) {
        if (!has(G, type)) return false;
        const w = clamp(Math.round(num(weight, RULER.indexOf(type) >= 0 ? 4 : 2)), 1, 5);
        eventRate = eventRate * Math.exp(-(time - eventAt) / 4) + 1; eventAt = time;
        if (eventRate > 6 && w < 3) return false;
        if (eventRate > 14 && w < 4) return false;
        if (pending) { if (w > pending.weight) { pending = { type, weight: w }; return true; } return false; }
        const gap = 9.5 - 1.1 * w;
        if (time - lastCue < gap || time - (lastOf[type] === undefined ? -99 : lastOf[type]) < gap * 2) return false;
        pending = { type, weight: w };
        return true;
      },
      // One beat of music. The engine places it; tests just read it.
      beat() {
        const settled = time - moodSince;
        const style = styleNow(), room = has(SCENES, style) || has(SCENES, mood); // the player opened a door: answer sooner than history would
        const turn = style !== mood && (settled > (room ? 2 : 5) || !phrase), fresh = stale && (!phrase || mod(pos, M) === 0);
        let cut = false;
        if (!phrase || turn || fresh || pos >= phrase.beats) {
          cut = !!phrase && (turn || fresh) && pos < phrase.beats; stale = false;
          if (turn) { if (room) sceneNo = 0; mood = style; moodSince = time; }
          const k = turn ? 1 : 0.7; // slow variables settle phrase by phrase
          ["tension", "tech", "pop01"].forEach((q) => { now[q] += (want[q] - now[q]) * k; });
          now.year = want.year;
          phrase = plan(); pos = 0;
        }
        now.tension += (want.tension - now.tension) * 0.2;
        const goal = theme.bpm * STYLE[mood].bpm * (phase === "years" && mood !== "strife" && mood !== "industrial" ? 1.12 : 1) * (1 + (mood === "dark" || mood === "exile" ? 0 : 0.08 * (now.tension - 0.4)));
        bpm = bpm ? bpm + (goal - bpm) * 0.35 : goal;
        const len = 60 / bpm, p = pos;
        const notes = phrase.notes.filter((n) => n.beat === p);
        let cue = null;
        if (pending) { cue = pending; pending = null; lastCue = time; lastOf[cue.type] = time; cue.notes = cueNotes(cue); }
        const out = { time, len, pos: p, bar: Math.floor(p / M), mood, notes, cue, cut, chord: chordNow().c, scale: phrase.scale };
        pos++; time += len;
        return out;
      },
    };
    return self;
  }

  /* ------------------------------------------------------------------ engine */

  // Buffers are computed once per sample rate and shared by every instance: nothing here depends on the seed.
  const caches = {};
  function cacheFor(sr) { return caches[sr] || (caches[sr] = { sr, buf: {}, fft: null }); }

  function ifft(re, im) { // in place, power of two, unscaled
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    const C = new Float64Array(n / 2), S = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { C[i] = Math.cos(2 * Math.PI * i / n); S[i] = Math.sin(2 * Math.PI * i / n); }
    for (let s = 2; s <= n; s <<= 1) {
      const h = s >> 1, st = n / s;
      for (let i = 0; i < n; i += s) for (let k = 0, w = 0; k < h; k++, w += st) {
        const a = i + k, b = a + h, xr = re[b] * C[w] - im[b] * S[w], xi = re[b] * S[w] + im[b] * C[w];
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
  const bump = (f, c, w) => Math.exp(-(((f - c) / w) ** 2));
  // Ensemble spectra: amplitude of harmonic n at frequency f, and how wide (cents) the players spread.
  const PADS = {
    strings: { cents: 24, amp: (n, f) => Math.pow(n, -1.15) * (1 + 0.8 * bump(f, 480, 220) + 0.5 * bump(f, 1300, 500)) / (1 + Math.pow(f / 2600, 4)) },
    choir: { cents: 30, amp: (n, f) => Math.pow(n, -0.9) * (0.12 + bump(f, 620, 230) + 0.5 * bump(f, 1050, 240) + 0.16 * bump(f, 2600, 380)) * (n === 1 ? 1.5 : 1) / (1 + Math.pow(f / 3600, 6)) },
    air: { cents: 44, amp: (n, f) => (n === 1 ? 1 : n === 2 ? 0.45 : n === 3 ? 0.22 : n === 4 ? 0.12 : n === 6 ? 0.07 : n === 8 ? 0.04 : 0) / (1 + Math.pow(f / 3000, 4)) },
  };
  const PAD_STEP = 5, padRoot = (m) => 36 + PAD_STEP * Math.round((m - 36) / PAD_STEP);

  // PADsynth (after Paul Nasca): each harmonic is a narrow band of noise-phase partials, inverse-transformed into a seamless loop.
  function padBuffer(ctx, kind, m) {
    const N = m < 56 ? 131072 : 65536, sr = ctx.sampleRate, f0 = 440 * Math.pow(2, (m - 69) / 12), P = PADS[kind], r = A.rng("pad:" + kind + m);
    const re = new Float64Array(N), im = new Float64Array(N), hz = sr / N;
    for (let n = 1; n < 60 && n * f0 < Math.min(9000, sr * 0.45); n++) {
      const f = n * f0, amp = P.amp(n, f); if (amp < 1e-4) continue;
      const bw = Math.max(1.2 * hz, (Math.pow(2, P.cents / 1200) - 1) * f * 0.5), lo = Math.floor((f - 3 * bw) / hz), hi = Math.ceil((f + 3 * bw) / hz);
      const norm = amp / Math.sqrt(bw / hz);
      for (let k = Math.max(1, lo); k <= hi; k++) {
        const g = norm * Math.exp(-0.5 * (((k * hz - f) / bw) ** 2)), a = r() * 6.2831853, b = r() * 6.2831853;
        const lr = g * Math.cos(a), li = g * Math.sin(a), rr = g * Math.cos(b), ri = g * Math.sin(b), q = N - k;
        re[k] += lr - ri; im[k] += li + rr; re[q] += lr + ri; im[q] += rr - li; // left in the real part, right in the imaginary
      }
    }
    ifft(re, im);
    let e = 0; for (let i = 0; i < N; i++) e += re[i] * re[i] + im[i] * im[i];
    const g = 0.16 / Math.sqrt(e / (2 * N)), out = ctx.createBuffer(2, N, sr), L = out.getChannelData(0), R = out.getChannelData(1);
    for (let i = 0; i < N; i++) { L[i] = re[i] * g; R[i] = im[i] * g; }
    return out;
  }

  function oneShot(ctx, kind, m) {
    const sr = ctx.sampleRate, f = 440 * Math.pow(2, (m - 69) / 12), r = A.rng("shot:" + kind + m);
    let secs, d;
    if (kind === "pluck") { // Karplus-Strong string, computed ahead so it can be tuned exactly
      secs = 2.6; const N = Math.floor(secs * sr); d = new Float32Array(N);
      const per = sr / f - 0.5, n = Math.floor(per - 0.2), fr = per - n, ap = (1 - fr) / (1 + fr);
      const line = new Float64Array(n); let lp = 0;
      const soft = clamp(1500 + f * 3, 1500, 5200), k = 1 - Math.exp(-2 * Math.PI * soft / sr);
      for (let i = 0; i < n; i++) { lp += k * ((r() * 2 - 1) - lp); line[i] = lp; }
      const pick = Math.max(1, Math.floor(n * 0.21)), ex = Float64Array.from(line);
      let mean = 0; for (let i = 0; i < n; i++) { line[i] = ex[i] - 0.85 * ex[mod(i - pick, n)]; mean += line[i] / n; }
      for (let i = 0; i < n; i++) line[i] -= mean;
      const rho = Math.pow(0.001, 1 / (f * clamp(3.4 - f / 420, 1.1, 3))); // gain per period for the wanted ring time
      let prev = 0, x1 = 0, y1 = 0, p = 0;
      for (let i = 0; i < N; i++) {
        const x = line[p], av = rho * 0.5 * (x + prev); prev = x;
        const y = ap * av + x1 - ap * y1; x1 = av; y1 = y; line[p] = y; p = p + 1 === n ? 0 : p + 1; d[i] = x;
      }
    } else {
      const bell = kind === "bell", anvil = kind === "anvil"; secs = bell ? 3.6 : anvil ? 0.9 : 4.2;
      const parts = bell ? [[0.5, 0.16, 2.6], [1, 1, 1.9], [2, 0.42, 1.2], [3.01, 0.2, 0.7], [4.17, 0.1, 0.4], [5.43, 0.05, 0.22]]
        : anvil ? [[1, 0.5, 0.3], [2.76, 0.4, 0.2], [4.1, 0.18, 0.1]] : [[1, 1, 2.2], [1.003, 0.5, 2.6], [2.001, 0.22, 1.5], [3, 0.09, 0.8], [4.02, 0.03, 0.5]];
      const N = Math.floor(secs * sr); d = new Float32Array(N);
      const atk = (bell ? 0.004 : anvil ? 0.003 : 0.035) * sr;
      parts.forEach((q) => { const fq = f * q[0]; if (fq > 9000) return; const w = 2 * Math.PI * fq / sr, ph = r() * 6.28; for (let i = 0; i < N; i++) d[i] += q[1] * Math.sin(w * i + ph) * Math.exp(-i / (q[2] * 0.6 * sr)); });
      for (let i = 0; i < atk; i++) { const x = i / atk; d[i] *= x * x * (3 - 2 * x); }
    }
    const N = d.length; let pk = 0;
    for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(d[i]));
    const tail = Math.floor(N * 0.3), on = Math.floor((kind === "pluck" ? 0.005 : 0.0015) * sr);
    for (let i = 0; i < N; i++) d[i] *= 0.6 / pk * (i < on ? 0.5 - 0.5 * Math.cos(Math.PI * i / on) : 1) * (i > N - tail ? 0.5 + 0.5 * Math.cos(Math.PI * (i - N + tail) / tail) : 1);
    const out = ctx.createBuffer(1, N, sr); out.copyToChannel ? out.copyToChannel(d, 0) : out.getChannelData(0).set(d);
    return out;
  }

  function noiseBuffer(ctx) { // slightly tilted noise whose ends are crossfaded, so the loop has no seam
    const N = Math.floor(ctx.sampleRate * 4), X = Math.floor(ctx.sampleRate * 0.2), r = A.rng("noise-bed"), raw = new Float32Array(N + X);
    for (let i = 0; i < N + X; i++) raw[i] = (r() * 2 - 1) * 0.5;
    const out = ctx.createBuffer(1, N, ctx.sampleRate), d = out.getChannelData(0);
    for (let i = 0; i < N; i++) { const x = i / X; d[i] = i < X ? raw[i] * Math.sqrt(x) + raw[N + i] * Math.sqrt(1 - x) : raw[i]; }
    return out;
  }

  function hall(ctx) { // a stone hall: predelay, a few early reflections, a diffuse tail whose top dies first
    const sr = ctx.sampleRate, secs = 3.6, N = Math.floor(sr * secs), out = ctx.createBuffer(2, N, sr), pre = Math.floor(sr * 0.022);
    let e = 0;
    for (let ch = 0; ch < 2; ch++) {
      const r = A.rng("hall:" + ch), d = out.getChannelData(ch); let a = 0, b = 0, dc = 0;
      for (let i = pre; i < N; i++) {
        const t = (i - pre) / sr, fc = 400 + 4800 * Math.exp(-t * 1.5), k = 1 - Math.exp(-2 * Math.PI * fc / sr);
        a += k * ((r() * 2 - 1) - a); b += k * (a - b); dc += 0.012 * (b - dc);
        d[i] = (b - dc) / Math.sqrt(k) * Math.exp(-t * 2.15) * Math.min(1, t / 0.035) * (t > secs - 0.6 ? Math.max(0, (secs - 0.022 - t) / 0.578) : 1);
      }
      for (let j = 0; j < 9; j++) { const at = pre + Math.floor(sr * (0.004 + 0.007 * j + 0.006 * r())), g = 0.5 * Math.exp(-j * 0.25) * (r.chance(0.5) ? 1 : -1); for (let q = -12; q <= 12; q++) d[at + q] += g * 0.12 * (1 + Math.cos(Math.PI * q / 13)); }
      for (let i = 0; i < N; i++) e += d[i] * d[i];
    }
    const g = 1 / Math.sqrt(e / 2);
    for (let ch = 0; ch < 2; ch++) { const d = out.getChannelData(ch); for (let i = 0; i < N; i++) d[i] *= g; }
    return out;
  }

  // Loudness of each instrument at velocity 1, and how much of it the hall hears.
  const LEVEL = { breath: 0.9, flute: 0.16, skin: 0.62, frame: 0.85, pluck: 1.7, bell: 0.45, strings: 0.27, spic: 0.4, choir: 0.27, viol: 0.27, machine: 0.26, piston: 0.5, tick: 0.2, anvil: 0.3, glass: 0.46, air: 0.24 };
  const SEND = { breath: 0.5, flute: 0.5, skin: 0.24, frame: 0.26, pluck: 0.26, bell: 0.55, strings: 0.38, spic: 0.24, choir: 0.6, viol: 0.42, machine: 0.12, piston: 0.08, tick: 0.12, anvil: 0.4, glass: 0.6, air: 0.5 };
  // Whole-section balance per mood. Sections a mood does not use fall to zero slowly, which is the crossfade.
  const SECTIONS = {
    dawn: { wood: 1, skin: 1, pluck: 0.6, metal: 0.9, bowed: 0.3, voices: 0.3, engine: 0, glass: 0.5, wind: 0.05, hall: 0.9 },
    growth: { wood: 1, skin: 0.9, pluck: 1, metal: 1, bowed: 0.9, voices: 0.4, engine: 0.7, glass: 1, wind: 0, hall: 0.75 },
    golden: { wood: 1, skin: 0.8, pluck: 0.9, metal: 1, bowed: 1, voices: 1, engine: 0, glass: 1, wind: 0, hall: 0.9 },
    strife: { wood: 1, skin: 1, pluck: 0.3, metal: 0.3, bowed: 1, voices: 0.2, engine: 1, glass: 0, wind: 0.02, hall: 0.6 },
    dark: { wood: 1, skin: 0, pluck: 0, metal: 0, bowed: 0.62, voices: 0, engine: 0, glass: 0.62, wind: 0.06, hall: 1.15 },
    industrial: { wood: 0.4, skin: 0.5, pluck: 0.4, metal: 1, bowed: 1, voices: 0.5, engine: 1, glass: 0.8, wind: 0, hall: 0.55 },
    stellar: { wood: 0.5, skin: 0, pluck: 0.4, metal: 0.8, bowed: 0.6, voices: 1, engine: 0, glass: 1, wind: 0.02, hall: 1.15 },
  };
  Object.assign(SECTIONS, {
    founding: { wood: 1, skin: 0.8, pluck: 0.9, metal: 1, bowed: 0.7, voices: 1, engine: 0, glass: 0.8, wind: 0.05, hall: 1.1 },
    court: { wood: 1.57, skin: 0, pluck: 1.32, metal: 1.32, bowed: 1.24, voices: 1.48, engine: 0, glass: 1.15, wind: 0, hall: 0.95 },
    report: { wood: 1.35, skin: 0, pluck: 1.22, metal: 1.22, bowed: 1.15, voices: 1.08, engine: 0, glass: 1.08, wind: 0, hall: 0.8 },
    envoy: { wood: 1.45, skin: 0, pluck: 1.3, metal: 1.3, bowed: 1.16, voices: 1.01, engine: 0, glass: 1.16, wind: 0, hall: 0.7 },
    exile: SECTIONS.dark,
  });
  const SECTION_OF = { breath: "wood", flute: "wood", skin: "skin", frame: "skin", pluck: "pluck", bell: "metal", anvil: "metal", strings: "bowed", spic: "bowed", viol: "bowed", choir: "voices", air: "voices", machine: "engine", piston: "engine", tick: "engine", glass: "glass" };
  const MAX_VOICES = 56;

  function makeEngine(ctx, comp) {
    const cache = cacheFor(ctx.sampleRate), buf = cache.buf, jitter = A.rng("players");
    const get = (key, make) => buf[key] || (buf[key] = make());
    const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const F = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (to) n.connect(to); return n; };
    const voices = new Set(), fixed = [];

    // Master: tame the top, glue, catch, then the user's volume and the start/stop fade.
    const fade = G(0, ctx.destination), volume = G(1, fade);
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -7; limit.knee.value = 3; limit.ratio.value = 18; limit.attack.value = 0.003; limit.release.value = 0.18; limit.connect(volume);
    const pre = G(0.56, limit);
    const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -22; glue.knee.value = 14; glue.ratio.value = 2; glue.attack.value = 0.03; glue.release.value = 0.35; glue.connect(pre);
    const shelf = F("highshelf", 5200, 0, glue); shelf.gain.value = -5;
    const sum = F("highpass", 32, 0.6, shelf);
    const conv = ctx.createConvolver(); conv.normalize = false; conv.buffer = get("hall", () => hall(ctx));
    const wet = G(0.8, sum); conv.connect(wet);
    // Echo for the glassy sounds, about a dotted beat at the stellar tempo.
    const echo = ctx.createDelay(2), damp = F("lowpass", 2400, 0.3, echo), again = G(0.42, damp);
    echo.delayTime.value = clamp(45 / (comp.theme.bpm * MOODS.stellar.bpm), 0.3, 1.2); echo.connect(again); again.connect(sum); again.connect(conv);
    const echoIn = G(0.35, damp);

    const strip = {}; // per instrument: level, section gain, then dry and hall sends. Cues bypass the section gain.
    Object.keys(LEVEL).forEach((k) => {
      const mk = (secGain) => {
        const inG = G(LEVEL[k], null), post = secGain ? G(1, null) : null, tap = post || inG;
        if (post) inG.connect(post);
        tap.connect(sum); const s = G(SEND[k], conv); tap.connect(s); if (k === "glass") tap.connect(echoIn);
        return { inG, post };
      };
      strip[k] = { mix: mk(true), cue: mk(false) };
    });

    const noise = get("noise", () => noiseBuffer(ctx));
    const wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    const windF = F("bandpass", 420, 0.9), windG = G(0, sum), gust = ctx.createOscillator(), gustG = G(170, windF.frequency);
    if ("automationRate" in windF.frequency) windF.frequency.automationRate = "k-rate"; gust.frequency.value = 0.07; gust.connect(gustG); wind.connect(windF); windF.connect(windG); const ws = G(0.5, conv); windG.connect(ws);
    wind.start(); gust.start(); fixed.push(wind, gust);

    const reed = ctx.createPeriodicWave(new Float32Array(8), new Float32Array([0, 1, 0.2, 0.13, 0.035, 0.02, 0, 0]));
    let mixKey = "";
    function mix(md, t, tau) {
      if (md === mixKey) return;
      const first = mixKey === ""; mixKey = md; const m = SECTIONS[md];
      const go = (p, v) => (first ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, tau));
      Object.keys(strip).forEach((k) => go(strip[k].mix.post.gain, m[SECTION_OF[k]]));
      go(windG.gain, m.wind); go(wet.gain, m.hall);
    }

    // Every voice ends through here: count it, and unplug it the moment its last source stops.
    function voice(srcs, nodes, t, end, cut) {
      const v = { end, cut, srcs };
      voices.add(v); let left = srcs.length;
      srcs.forEach((s) => { s.stop(end); s.onended = () => { if (--left) return; voices.delete(v); srcs.concat(nodes).forEach((n) => { try { n.disconnect(); } catch (e) { /* already gone */ } }); }; });
    }
    function out(k, pan, cue) {
      const dst = strip[k][cue ? "cue" : "mix"].inG;
      if (!ctx.createStereoPanner) return { node: G(1, dst), n: [] };
      const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -0.9, 0.9); p.connect(dst); return { node: p };
    }
    // attack is a ramp; release an exponential that has fallen 60 dB before the source stops
    function env(p, t, a, v, hold, rel) { p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a); p.setValueAtTime(v, Math.max(t + a, t + hold)); p.setTargetAtTime(0, Math.max(t + a, t + hold), rel / 7); return Math.max(t + a, t + hold) + rel; }
    const osc = (type, f) => { const o = ctx.createOscillator(); if (typeof type === "string") o.type = type; else o.setPeriodicWave(type); o.frequency.value = f; return o; };
    const hiss = (t) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.start(t, jitter() * 3.5); return s; };
    const hzOf = (m) => 440 * Math.pow(2, (m - 69) / 12);

    function shot(k, t, midi, v, pan, cue, secs, detune) {
      const rt = 36 + 3 * Math.round((midi - 36) / 3), b = get(k + rt, () => oneShot(ctx, k, rt));
      const s = ctx.createBufferSource(), o = out(k, pan, cue), g = G(0, o.node); s.buffer = b;
      const rate = Math.pow(2, (midi - rt) / 12 + (detune || 0) / 1200); s.playbackRate.value = rate;
      const lp = F("lowpass", k === "pluck" ? 700 + 2300 * v : 900 + 4200 * v, 0.2, g); s.connect(lp); // softer playing is darker
      const natural = b.duration / rate, end = env(g.gain, t, 0.001, v, Math.min(secs, natural - 0.02), 0.5);
      s.start(t); voice([s], [g, lp, o.node], t, Math.min(end, t + natural));
    }
    function pad(k, t, dur, midi, v, pan, cue) {
      const rt = padRoot(midi), b = get(k + rt, () => padBuffer(ctx, k, rt));
      const s = ctx.createBufferSource(), o = out(k, pan * 0.6, cue), cut = G(1, o.node), g = G(0, cut); s.buffer = b; s.loop = true;
      s.playbackRate.value = Math.pow(2, (midi - rt) / 12);
      const lp = F("lowpass", (k === "air" ? 1500 : 1200) + 2600 * v, 0.2, g); s.connect(lp);
      if (midi < 52) { lp.channelCount = 1; lp.channelCountMode = "explicit"; v *= 2; } // keep the bottom in the middle, safe in mono
      const slow = k === "air" ? 1.6 : cue ? 0.35 : k === "choir" ? 0.95 : 0.7, a = Math.min(slow, dur * 0.6);
      const end = env(g.gain, t, a, v, dur, k === "air" ? 3.2 : 1.9);
      s.start(t, jitter() * 2.5); voice([s], [g, lp, cut, o.node], t, end, cut);
    }

    const PLAY = {
      breath(t, dur, m, v, pan, cue) {
        const f = hzOf(m), o = out("breath", pan, cue), cut = G(1, o.node), g = G(0, cut), s = hiss(t);
        const b1 = F("bandpass", f, 28, g), b2 = F("bandpass", f * 2.0, 22), q = G(0.3, g); b2.connect(q); s.connect(b1); s.connect(b2);
        const tone = osc("sine", f), tg = G(0.09, g); tone.connect(tg); tone.start(t);
        const end = env(g.gain, t, Math.min(1.4, dur * 0.5), v, dur * 0.85, 1.8); voice([s, tone], [b1, b2, q, tg, g, cut, o.node], t, end, cut);
      },
      flute(t, dur, m, v, pan, cue) {
        const f = hzOf(m), o = out("flute", pan, cue), cut = G(1, o.node), g = G(0, cut), w = osc(reed, f), s = hiss(t);
        w.frequency.setValueAtTime(f * 0.982, t); w.frequency.setTargetAtTime(f, t, 0.035);
        const vib = osc("sine", 4.6 + jitter() * 0.6), vg = G(0, w.detune); vg.gain.setValueAtTime(0, t + 0.3); vg.gain.linearRampToValueAtTime(dur > 0.8 ? 13 : 5, t + 0.3 + Math.min(1, dur * 0.6)); vib.connect(vg);
        const bp = F("bandpass", f * 1.5, 2.2), ng = G(0, g); s.connect(bp); bp.connect(ng); // breath leads the tone, then recedes
        ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(0.32, t + 0.04); ng.gain.setTargetAtTime(0.085, t + 0.06, 0.09);
        w.connect(g); w.start(t); vib.start(t);
        const end = env(g.gain, t, Math.min(0.09, dur * 0.4), v, dur * 0.93, 0.45); voice([w, vib, s], [vg, bp, ng, g, cut, o.node], t, end, cut);
      },
      viol(t, dur, m, v, pan, cue) {
        const f = hzOf(m), o = out("viol", pan, cue), cut = G(1, o.node), g = G(0, cut), body = F("peaking", 520, 1, g); body.gain.value = 4;
        const lp = F("lowpass", clamp(f * 3.2, 700, 2300) * (0.7 + v * 0.6), 0.4, body), a = osc("sawtooth", f), b = osc("sawtooth", f); a.detune.value = -4; b.detune.value = 4.5;
        const vib = osc("sine", 5 + jitter() * 0.7), vg = G(0); vib.connect(vg); vg.connect(a.detune); vg.connect(b.detune);
        vg.gain.setValueAtTime(0, t + 0.25); vg.gain.linearRampToValueAtTime(dur > 0.7 ? 11 : 4, t + 0.25 + Math.min(1.2, dur * 0.6));
        const under = G(0.3, lp); a.connect(lp); b.connect(under); a.start(t); b.start(t); vib.start(t); // unequal, or the pair would beat to silence
        const end = env(g.gain, t, clamp(dur * 0.3, 0.07, 0.28), v * 0.8, dur * 0.94, 0.55); voice([a, b, vib], [vg, under, lp, body, g, cut, o.node], t, end, cut);
      },
      spic(t, dur, m, v, pan, cue) {
        const f = hzOf(m), o = out("spic", pan, cue), g = G(0, o.node), lp = F("lowpass", 600 + 1500 * v, 0.6, g), a = osc("sawtooth", f), b = osc("sawtooth", f);
        a.detune.value = -7; b.detune.value = 7; [a, b].forEach((x) => { x.connect(lp); x.start(t); }); lp.frequency.setTargetAtTime(320, t + 0.03, 0.09);
        const end = env(g.gain, t, 0.014, v, 0.07, 0.42); voice([a, b], [lp, g, o.node], t, end);
      },
      machine(t, dur, m, v, pan, cue) {
        const f = hzOf(m), o = out("machine", pan, cue), g = G(0, o.node), lp = F("lowpass", 260, 3, g), a = osc("square", f), b = osc("sawtooth", f * 1.004), bg = G(0.6, lp);
        lp.frequency.setValueAtTime(260, t); lp.frequency.linearRampToValueAtTime(420 + 1500 * v, t + 0.018); lp.frequency.setTargetAtTime(260, t + 0.02, 0.08);
        a.connect(lp); b.connect(bg); a.start(t); b.start(t);
        const end = env(g.gain, t, 0.008, v, 0.1, 0.32); voice([a, b], [lp, bg, g, o.node], t, end);
      },
      drum(k, t, m, v, pan, cue) {
        const f = hzOf(m), frame = k === "frame", o = out(k, pan, cue), g = G(0, o.node), a = osc("sine", f), s = hiss(t), lp = F("lowpass", frame ? 1500 : 620, 0.4), ng = G(0, o.node);
        const ff = frame ? f * 2 : f; a.frequency.setValueAtTime(ff * 1.55, t); a.frequency.setTargetAtTime(ff, t, 0.028); a.connect(g);
        s.connect(lp); lp.connect(ng); env(ng.gain, t, 0.003, v * 0.55, 0.006, 0.16);
        const end = env(g.gain, t, 0.005, v, 0.03, frame ? 0.55 : 0.95); a.start(t); voice([a, s], [lp, ng, g, o.node], t, end);
      },
      skin(t, dur, m, v, pan, cue) { PLAY.drum("skin", t, m, v, pan, cue); },
      frame(t, dur, m, v, pan, cue) { PLAY.drum("frame", t, m, v, pan, cue); },
      piston(t, dur, m, v, pan, cue) { // a soft thud and the steam that follows it
        const o = out("piston", pan, cue), g = G(0, o.node), a = osc("sine", 50), s = hiss(t), bp = F("bandpass", 1900, 0.8), ng = G(0, o.node);
        a.frequency.setValueAtTime(120, t); a.frequency.setTargetAtTime(50, t, 0.03); a.connect(g); s.connect(bp); bp.connect(ng); a.start(t);
        const e2 = env(ng.gain, t + 0.03, 0.05, v * 0.09, 0.06, 0.32), end = env(g.gain, t, 0.004, v, 0.05, 0.4); voice([a, s], [bp, ng, g, o.node], t, Math.max(end, e2));
      },
      tick(t, dur, m, v, pan, cue) {
        const o = out("tick", pan, cue), g = G(0, o.node), s = hiss(t), bp = F("bandpass", 3600, 1.6, g); s.connect(bp);
        voice([s], [bp, g, o.node], t, env(g.gain, t, 0.002, v, 0.008, 0.09));
      },
      pluck(t, dur, m, v, pan, cue, len) { shot("pluck", t, m, v, pan, cue, 1.9, jitter() * 5 - 2.5); },
      bell(t, dur, m, v, pan, cue) { shot("bell", t, m, v, pan, cue, 3); },
      anvil(t, dur, m, v, pan, cue) { shot("anvil", t, m, v, pan, cue, 0.8); },
      glass(t, dur, m, v, pan, cue) { shot("glass", t, m, v, pan, cue, 3.4); },
      strings(t, dur, m, v, pan, cue) { pad("strings", t, dur, m, v, pan, cue); },
      choir(t, dur, m, v, pan, cue) { pad("choir", t, dur, m, v, pan, cue); },
      air(t, dur, m, v, pan, cue) { pad("air", t, dur, m, v, pan, cue); },
    };

    function play(n, t0, len, cue) {
      if (!offline && voices.size >= MAX_VOICES && !cue && n.v < 0.5) return;
      PLAY[n.inst](t0 + n.off * len, Math.max(0.08, n.l * len), n.midi, n.v * n.v * 0.6 + n.v * 0.4, n.pan, cue); // a velocity curve with some bite
    }
    const offline = typeof OfflineAudioContext !== "undefined" && ctx instanceof OfflineAudioContext;

    return {
      fade, volume, voices, fixed,
      // Build the instruments one at a time while the first bars play, so that a change of age never has to stop and make ten.
      warm() {
        if (!cache.todo) {
          cache.todo = []; const q = (k, lo, hi, step, make) => { for (let m = lo; m <= hi; m += step) cache.todo.push(() => (buf[k + m] ? false : !!get(k + m, () => make(ctx, k, m)))); };
          q("pluck", 36, 78, 3, oneShot); q("strings", 36, 76, PAD_STEP, padBuffer); q("bell", 57, 87, 3, oneShot); q("choir", 56, 76, PAD_STEP, padBuffer); q("glass", 57, 87, 3, oneShot); q("air", 36, 86, PAD_STEP, padBuffer);
        }
        while (cache.todo.length && !cache.todo.shift()()) { /* already made by a note */ }
      },
      beat(t) {
        const b = comp.beat();
        if (b.cut) voices.forEach((v) => { if (v.cut && v.end > t + 1) { v.cut.gain.setTargetAtTime(0, t, 0.45); } }); // the old age lets go
        mix(b.mood, t, b.cut ? 0.8 : 1.4);
        b.notes.forEach((n) => play(n, t, b.len, n.layer === "pulse")); // the walking pulse skips the section faders, as some ages mute their drums
        if (b.cue) b.cue.notes.forEach((n) => play(n, t, b.len, true));
        return b;
      },
      destroy() {
        voices.forEach((v) => v.srcs.forEach((s) => { s.onended = null; try { s.stop(); } catch (e) { /* not started */ } }));
        voices.clear(); fixed.forEach((s) => { try { s.stop(); } catch (e) { /* done */ } });
        fade.disconnect(); echo.disconnect(); again.disconnect(); // break the feedback loop so it can be collected
      },
    };
  }

  /* ------------------------------------------------------------------ public */

  let shared = null, playing = 0, sleepTimer = 0; // one AudioContext for the page: browsers allow only a few
  function audio() {
    if (shared && shared.state !== "closed") return shared;
    const C = root.AudioContext || root.webkitAudioContext; if (!C) return null;
    try { shared = new C({ latencyHint: "playback" }); } catch (e) { try { shared = new C(); } catch (e2) { shared = null; } }
    return shared;
  }
  const FADE_IN = 1.2, FADE_OUT = 0.9;

  function create(seed) {
    const comp = makeComposer(seed);
    let eng = null, ctx = null, timer = 0, killer = 0, next = 0, vol = 0.8, on = false, ticks = 0;

    function tick() {
      if (!eng || !on || ctx.state !== "running") return;
      const t = ctx.currentTime, ahead = typeof document !== "undefined" && document.hidden ? 1.6 : 0.24;
      if (next < t) next = t + 0.06; // the page stalled: carry on from here, never bunch the missed beats
      let guard = 0;
      while (next < t + ahead && guard++ < 6) next += eng.beat(next).len;
      if (++ticks % 3 === 0) eng.warm();
    }
    const ramp = (p, v, secs) => { const t = ctx.currentTime, cur = p.value; p.cancelScheduledValues(t); p.setValueAtTime(cur, t); p.linearRampToValueAtTime(v, t + secs); };
    const curve = (v) => Math.pow(v, 1.6);

    return {
      start() {
        if (on) { if (ctx && ctx.state !== "running") { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } return; }
        ctx = audio(); if (!ctx) return;
        on = true; playing++; clearTimeout(killer); clearTimeout(sleepTimer);
        const p = ctx.resume(); if (p && p.catch) p.catch(() => {});
        if (!eng) { eng = makeEngine(ctx, comp); eng.volume.gain.value = curve(vol); next = ctx.currentTime + 0.12; }
        ramp(eng.fade.gain, 1, FADE_IN);
        timer = setInterval(tick, 50); tick();
      },
      stop() {
        if (!on) return;
        on = false; playing--; clearInterval(timer);
        ramp(eng.fade.gain, 0, FADE_OUT);
        const dying = eng;
        killer = setTimeout(() => { dying.destroy(); if (eng === dying) eng = null; if (!playing) sleepTimer = setTimeout(() => { if (!playing && ctx.state === "running") ctx.suspend(); }, 60); }, FADE_OUT * 1000 + 120);
      },
      setVolume(v) { vol = clamp(num(v, vol), 0, 1); if (eng) eng.volume.gain.setTargetAtTime(curve(vol), ctx.currentTime, 0.06); },
      setState(s) { comp.setState(s); },
      cue(type, weight) { if (on) comp.cue(type, weight); },
      setLanguageSeed(s) { comp.setLanguageSeed(s); },
      setPeople(p) { comp.setPeople(p); },
      setGuest(s) { comp.setGuest(s); },
      setPhase(p) { comp.setPhase(p); },
      get theme() { const t = comp.theme; return { mode: t.mode, bpm: t.bpm, meter: t.meter, tonic: t.tonic, motif: t.motif.map((x) => x.d) }; },
      _debug: () => ({ on, voices: eng ? eng.voices.size : 0, engine: !!eng, ctx: ctx && ctx.state, beats: comp.time, mood: comp.mood }),
    };
  }

  // Offline render for tests: script = [{at: seconds, state?, cue?: [type, weight], lang?}]
  function render(seed, script, secs, rate, only) { // only: keep just these layers, to weigh them one by one
    const ctx = new OfflineAudioContext(2, Math.floor(secs * rate), rate), comp = makeComposer(seed), todo = script.slice().sort((a, b) => a.at - b.at), log = [];
    const feed = (t) => { while (todo.length && todo[0].at <= t) { const s = todo.shift(); if (s.state) comp.setState(s.state); if (s.lang) comp.setLanguageSeed(s.lang); if (s.people !== undefined) comp.setPeople(s.people); if (s.guest !== undefined) comp.setGuest(s.guest); if (s.phase !== undefined) comp.setPhase(s.phase); if (s.cue) log.push([+t.toFixed(2), s.cue[0], comp.cue(s.cue[0], s.cue[1])]); } };
    if (only) { const full = comp.beat; comp.beat = () => { const b = full(); b.notes = b.notes.filter((n) => only.indexOf(n.layer) >= 0); return b; }; }
    feed(0);
    const eng = makeEngine(ctx, comp); eng.fade.gain.setValueAtTime(0, 0); eng.fade.gain.linearRampToValueAtTime(1, 0.5);
    let t = 0.1; while (t < secs) { feed(t); t += eng.beat(t).len; }
    eng.fade.gain.setValueAtTime(1, secs - 1.5); eng.fade.gain.linearRampToValueAtTime(0, secs - 0.05);
    return ctx.startRendering().then((buffer) => ({ buffer, log }));
  }

  A.Music = { create, composer: makeComposer, MODES, MOODS, PHASES, TEMPERS: Object.keys(TEMPERS), CUES: ["birth", "city", "war", "conquest", "peace", "plague", "famine", "discovery", "wonder", "voyage", "schism", "golden", "collapse", "prophet", "disaster", "trade"],
    RULER_CUES: RULER, _render: render, _buffers: { oneShot, padBuffer, hall } };
})(typeof window !== "undefined" ? window : globalThis);
