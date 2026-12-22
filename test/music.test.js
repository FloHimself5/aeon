// node test/music.test.js
const assert = require("assert"), path = require("path");
// Loading and composing must never reach for audio.
["AudioContext", "webkitAudioContext", "OfflineAudioContext"].forEach((k) => Object.defineProperty(globalThis, k, { configurable: true, get() { throw new Error(k + " touched"); } }));
require(path.join(__dirname, "../js/common.js")); require(path.join(__dirname, "../js/music.js"));
const Mu = AEON.Music, MOODS = Object.keys(Mu.MOODS), SEEDS = Array.from({ length: 60 }, (_, i) => "seed" + i).concat(["ember", "Ålesund", "", "42"]);
let n = 0; const test = (name, f) => { const info = f(); n++; console.log("ok   " + name + (info ? "  [" + info + "]" : "")); };

function play(seed, beats, state, hook) {
  const c = Mu.composer(seed), out = []; if (state) c.setState(state);
  for (let i = 0; i < beats; i++) { if (hook) hook(c, i); out.push(c.beat()); }
  return { c, out };
}
const flat = (out) => out.flatMap((b) => b.notes);

test("create() does not touch audio and has the contract's methods", () => {
  const m = Mu.create("ember");
  ["start", "stop", "setVolume", "setState", "cue", "setLanguageSeed", "setPeople", "setGuest", "setPhase"].forEach((k) => assert.strictEqual(typeof m[k], "function"));
  m.setState({ mood: "golden", tension: 0.2, tech: 5, pop01: 0.5, year: 4000 }); m.setVolume(0.4); m.cue("war", 5); m.setLanguageSeed("x"); m.stop();
});
test("same seed and history give the same score; other seeds differ", () => {
  const story = (c, i) => { if (i % 24 === 0) c.setState({ mood: MOODS[(i / 24) % 7], tension: (i % 50) / 50, tech: i / 40, pop01: 0.5, year: i * 20 }); if (i % 9 === 0) c.cue("wonder", 3); };
  SEEDS.slice(0, 12).forEach((s) => assert.strictEqual(JSON.stringify(play(s, 400, null, story).out), JSON.stringify(play(s, 400, null, story).out)));
  const ids = new Set(SEEDS.map((s) => JSON.stringify(Mu.composer(s).theme.motif) + Mu.composer(s).theme.mode + Mu.composer(s).theme.tonic));
  assert(ids.size >= SEEDS.length - 1, "themes " + ids.size); return ids.size + " distinct themes from " + SEEDS.length + " seeds";
});
test("every pitched note, cues included, lies in the seed's scale and in range", () => {
  let count = 0;
  SEEDS.forEach((s) => MOODS.forEach((mood) => [0, 3, 6, 9, 11].forEach((tech) => {
    const { c, out } = play(s, 48, { mood, tech, tension: 0.7, pop01: 0.8, year: tech * 900 }, (c, i) => { if (i % 12 === 5) c.cue(Mu.CUES[(i + tech) % 16], 4); });
    const pcs = new Set(c.scaleOf(mood).map((x) => (x + c.theme.tonic) % 12));
    out.forEach((b) => b.notes.concat(b.cue ? b.cue.notes : []).forEach((x) => {
      assert([x.t, x.l, x.v, x.pan, x.off].every(Number.isFinite) && x.l > 0 && x.v > 0 && x.v <= 1);
      if (x.midi === null) return; count++;
      assert(pcs.has(x.midi % 12), `${s} ${mood} ${x.inst} ${x.midi}`); assert(x.midi >= 28 && x.midi <= 88, `${mood} ${x.inst} range ${x.midi}`);
    }));
  }))); return count + " notes";
});
test("every cue type is composed, in scale", () => {
  Mu.CUES.forEach((t) => [1, 3, 5].forEach((w) => { const c = Mu.composer("ember"); c.beat(); assert(c.cue(t, w), t); const b = c.beat(); assert(b.cue && b.cue.notes.length >= 2, t); assert(b.cue.notes.every((x) => x.t + x.l <= 5.5)); }));
  const c = Mu.composer("a"); assert.strictEqual(c.cue("nonsense", 5), false); assert.strictEqual(c.cue("constructor", 5), false);
});
test("density follows mood: dark < dawn < stellar < growth < golden, industrial", () => {
  const d = {}; MOODS.forEach((mood) => { let k = 0, b = 0; SEEDS.forEach((s) => { const { out } = play(s, 64, { mood, tech: { dawn: 1, growth: 4, golden: 5, strife: 6, dark: 5, industrial: 9, stellar: 11 }[mood], tension: 0.4, pop01: 0.5 }); k += flat(out).length; b += 64; }); d[mood] = k / b; });
  assert(d.dark < d.dawn && d.dawn < d.stellar && d.stellar < d.growth && d.growth < d.golden && d.golden < d.industrial * 1.4);
  return Object.entries(d).map(([k, v]) => k + " " + v.toFixed(2)).join(", ") + " notes/beat";
});
test("a dark age is one voice, never two notes at once", () => {
  SEEDS.forEach((s) => [1, 6, 11].forEach((tech) => {
    const c = play(s, 1, { mood: "dark", tech, tension: 0.5 }).c, seen = new Set();
    for (let i = 0; i < 80; i++) { c.beat(); if (seen.has(c.phrase)) continue; seen.add(c.phrase); const ns = c.phrase.notes.slice().sort((a, b) => a.t - b.t); assert(ns.length >= 2); assert(new Set(ns.map((x) => x.inst)).size === 1); ns.forEach((x, k) => k && assert(ns[k - 1].t + ns[k - 1].l <= x.t + 1e-6)); }
  }));
});
test("tension raises density and tempo", () => {
  const run = (t) => play("ember", 128, { mood: "strife", tech: 5, tension: t, pop01: 0.5 }); const lo = run(0.05), hi = run(0.95);
  assert(flat(hi.out).length > flat(lo.out).length && hi.c.bpm > lo.c.bpm); return flat(lo.out).length + " -> " + flat(hi.out).length;
});
test("the motif is audible in the lead across the ages", () => { // compare interval contour of the opening notes
  let hit = 0, all = 0;
  SEEDS.forEach((s) => ["growth", "dark", "stellar", "industrial"].forEach((mood) => {
    const c = Mu.composer(s); c.setState({ mood, tech: 6, tension: 0.3, pop01: 0.5 }); c.beat();
    const m = c.motif, l = c.phrase.lead; all++; // first phrase is the plain (or stretched) statement; an ornament may insert a passing note
    if ([0, 1, 2].every((i) => l.some((x) => x.d - l[0].d === m[i].d - m[0].d || mood === "stellar" && x.d - l[0].d - 7 === m[i].d - m[0].d))) hit++;
  })); assert(hit / all > 0.95, hit + "/" + all); return hit + "/" + all;
});
test("language seed bends the motif, deterministically, and null restores it", () => {
  let changed = 0; SEEDS.forEach((s) => { const c = Mu.composer(s), a = JSON.stringify(c.motif); c.setLanguageSeed("tongue"); const b = JSON.stringify(c.motif); c.setLanguageSeed("tongue"); assert.strictEqual(JSON.stringify(c.motif), b); if (a !== b) changed++; assert.strictEqual(c.motif.length, JSON.parse(a).length); c.setLanguageSeed(null); assert.strictEqual(JSON.stringify(c.motif), a); });
  assert.strictEqual(changed, SEEDS.length);
});
test("cues are rate-limited under a flood, and heavy events win", () => {
  const c = Mu.composer("ember"), r = AEON.rng("flood"), got = []; let asked = 0;
  while (c.time < 120) { for (let k = 0; k < 5; k++) { asked++; c.cue(r.pick(Mu.CUES), r.int(1, 5)); } const b = c.beat(); if (b.cue) got.push([b.time, b.cue.weight, b.cue.type]); }
  got.forEach((g, i) => i && assert(g[0] - got[i - 1][0] >= 3.95, "gap " + (g[0] - got[i - 1][0]))); assert(got.length > 10 && got.length <= 30); assert(got.every((g) => g[1] >= 3));
  return asked + " events in 120 s -> " + got.length + " cues, mean weight " + (got.reduce((a, g) => a + g[1], 0) / got.length).toFixed(1);
});
test("quiet history: a light cue still sounds, on the next beat", () => { const c = Mu.composer("ember"); for (let i = 0; i < 30; i++) c.beat(); assert(c.cue("city", 1)); assert(!c.cue("city", 1)); const b = c.beat(); assert(b.cue && b.cue.notes[0].t === 0); });
test("mood turns within about five seconds, but does not flicker", () => {
  const c = Mu.composer("ember"); c.setState({ mood: "dark" }); while (c.time < 30) c.beat(); c.setState({ mood: "golden" }); const b = c.beat(); assert(b.mood === "golden" && b.cut);
  let turns = 0, last = "golden"; const t0 = c.time; while (c.time < t0 + 60) { c.setState({ mood: MOODS[Math.floor(c.time * 7) % 7] }); const m = c.beat().mood; if (m !== last) { turns++; last = m; } } assert(turns <= 12, turns); return turns + " turns in 60 s of chaos";
});
test("garbage state is survived", () => { const c = Mu.composer("ember"); [null, undefined, {}, { mood: "??", tension: NaN, tech: "x", pop01: Infinity }, { tension: 9, tech: -4, pop01: 7 }].forEach((s) => { c.setState(s); for (let i = 0; i < 20; i++) c.beat().notes.forEach((x) => assert(Number.isFinite(x.v))); }); });
test("composing is cheap", () => { const t = process.hrtime.bigint(); play("ember", 4000, { mood: "golden", tech: 6, tension: 0.6, pop01: 1 }); const ms = Number(process.hrtime.bigint() - t) / 1e6; assert(ms < 2000); return (ms / 4000).toFixed(3) + " ms/beat"; });
test("strings, bells and pads are in tune, finite, and start and end at silence", () => { // autocorrelation with parabolic peak
  const sr = 44100, ctx = { sampleRate: sr, createBuffer: (c, len) => { const ch = Array.from({ length: c }, () => new Float32Array(len)); return { getChannelData: (i) => ch[i] }; } };
  const cents = (d, m) => { const f = 440 * 2 ** ((m - 69) / 12), per = sr / f, reps = Math.max(1, Math.floor(1200 / per)), at = 6000, W = 9000, c = (lag) => { let a = 0; for (let i = 0; i < W; i++) a += d[at + i] * d[at + i + lag]; return a; };
    let best = 0, bv = -1; const lo = Math.floor(per * reps * 0.985), hi = Math.ceil(per * reps * 1.015); for (let l = lo; l <= hi; l++) { const v = c(l); if (v > bv) { bv = v; best = l; } }
    const a = c(best - 1), z = c(best + 1), lag = best + (a - z) / (2 * (a - 2 * bv + z)); return 1200 * Math.log2(per * reps / lag); };
  const worst = {}; ["pluck", "bell", "glass"].forEach((k) => { for (let m = 36; m <= 87; m += 3) { const d = Mu._buffers.oneShot(ctx, k, m).getChannelData(0); assert(d.every(Number.isFinite)); assert(Math.abs(d[0]) < 1e-3 && Math.abs(d[d.length - 1]) < 1e-3); const e = Math.abs(cents(d, m)); worst[k] = Math.max(worst[k] || 0, e); assert(e < 6, k + m + " " + e.toFixed(1)); } });
  ["strings", "choir", "air"].forEach((k) => [36, 51, 66, 81].forEach((m) => { const b = Mu._buffers.padBuffer(ctx, k, m), d = b.getChannelData(0); let j = 0, pk = 0; for (let i = 1; i < d.length; i++) { j = Math.max(j, Math.abs(d[i] - d[i - 1])); pk = Math.max(pk, Math.abs(d[i])); } assert(Math.abs(d[0] - d[d.length - 1]) <= j * 1.01 && pk > 0.2 && pk < 1); })); // the loop seam is no steeper than the wave itself
  return Object.entries(worst).map(([k, v]) => k + " " + v.toFixed(1) + "c").join(", ") + " worst";
});
test("the viewer's music is unchanged: without the new calls the score is the one the user liked", () => {
  let s = ""; const M = ["dawn", "growth", "golden", "strife", "dark", "industrial", "stellar"];
  ["ember", "tide", "42", "seed7"].forEach((k) => { const c = Mu.composer(k); for (let i = 0; i < 600; i++) { if (i % 24 === 0) c.setState({ mood: M[(i / 24) % 7], tension: (i % 50) / 50, tech: i / 55, pop01: .5, year: i * 16 }); if (i === 300) c.setLanguageSeed("x"); if (i % 9 === 0) c.cue(["wonder", "city", "war", "peace"][i % 4], 3); s += JSON.stringify(c.beat()); } });
  assert.strictEqual(AEON.hash(s), 68648823);
});
const P = Mu.PHASES, inScale = (c, b, x) => new Set(b.scale.map((q) => (q + c.theme.tonic) % 12)).has(x.midi % 12);
test("a people's theme opens like the world's, differs from it, and is stable", () => {
  let same = 0, all = 0; const ds = (m) => m.map((x) => x.d + ":" + x.l).join();
  SEEDS.forEach((s) => { const c = Mu.composer(s), seen = new Set([ds(c.motif)]); Mu.TEMPERS.forEach((t) => ["a", "b", "c"].forEach((p) => {
    c.setPeople({ seed: p + t, temper: t }); const m = c.people.motif; assert.strictEqual(m[0].d, c.motif[0].d); assert.strictEqual(m[1].d, c.motif[1].d); assert(new Set(m.map((x) => x.d)).size >= 4);
    const d = ds(m); c.setPeople(null); assert.strictEqual(c.people, null); c.setPeople({ seed: p + t, temper: t }); assert.strictEqual(ds(c.people.motif), d); all++; if (seen.has(d)) same++; seen.add(d); })); });
  assert(same / all < 0.03, same + "/" + all); return (all - same) + "/" + all + " distinct within their world";
});
test("every phase, temper and new cue stays in scale and in range", () => {
  let count = 0; SEEDS.slice(0, 24).forEach((s, k) => P.forEach((phase) => MOODS.forEach((mood) => [1, 6, 11].forEach((tech) => {
    const c = Mu.composer(s); c.setPeople({ seed: "us", temper: Mu.TEMPERS[k % 5] }); if (k % 2) c.setGuest("them"); c.setPhase(phase); c.setState({ mood, tech, tension: 0.7, pop01: 0.6, year: tech * 900 });
    for (let i = 0; i < 80; i++) { if (i % 14 === 3) c.cue(Mu.RULER_CUES[((i / 14 | 0) + k) % 8]); const b = c.beat(); b.notes.concat(b.cue ? b.cue.notes : []).forEach((x) => { assert(Number.isFinite(x.v + x.t + x.l + x.off + x.pan) && x.l > 0); if (x.midi === null) return; count++; assert(inScale(c, b, x), phase + mood + x.inst + x.midi); assert(x.midi >= 28 && x.midi <= 88); }); }
  })))); return count + " notes";
});
test("each new cue is composed, short and different from the others", () => {
  const seen = new Set(); Mu.RULER_CUES.concat("city").forEach((t) => { const c = Mu.composer("ember"); c.setPeople({ seed: "us", temper: "devout" }); c.setGuest("them"); c.setPhase("court"); c.beat(); assert(c.cue(t), t); const b = c.beat(); assert(b.cue && b.cue.type === t && b.cue.notes.length >= 5); assert(b.cue.notes.every((x) => x.t + x.l <= 6), t); seen.add(JSON.stringify(b.cue.notes)); }); assert.strictEqual(seen.size, 9);
});
test("new cues obey the same limits", () => { const c = Mu.composer("ember"), at = []; c.setPhase("years"); while (c.time < 120) { Mu.RULER_CUES.forEach((t) => c.cue(t, 5)); const b = c.beat(); if (b.cue) at.push(b.time); } at.forEach((t, i) => i && assert(t - at[i - 1] >= 3.95)); return at.length + " in 120 s"; });
test("twenty minutes of court: no repeated phrase, no drums, melody mostly absent, theme every minute or three", () => {
  const all = []; SEEDS.slice(0, 20).forEach((s) => [1, 6, 11].forEach((tech) => {
    const c = Mu.composer(s); c.setPeople({ seed: "us", temper: "inventive" }); c.setPhase("court"); c.setState({ mood: "growth", tech, tension: 0.4, pop01: 0.5 });
    const seen = new Set(), themes = []; let cur = null, phrases = 0, lead = 0, notes = 0, beats = 0, lastKind = "", soft = 0;
    while (c.time < 1200) { const b = c.beat(); beats++; notes += b.notes.length; soft = Math.max(soft, ...b.notes.map((x) => x.v), 0); assert(b.notes.every((x) => x.layer !== "perc" && x.layer !== "pulse"));
      if (c.phrase !== cur) { cur = c.phrase; phrases++; const id = JSON.stringify(cur.notes.map((x) => [x.inst, x.t, x.midi])); assert(!seen.has(id), "repeat"); seen.add(id); assert(cur.kind !== lastKind || phrases < 2, "same kind twice"); lastKind = cur.kind; if (cur.notes.some((x) => x.layer === "lead")) lead++; if (cur.kind === "theme") themes.push(b.time); } }
    const gaps = themes.slice(1).map((t, i) => t - themes[i]); assert(Math.max(...gaps) < 300, Math.max(...gaps)); assert(gaps.reduce((a, b) => a + b, 0) / gaps.length > 60); assert(soft < 0.6); all.push([notes / beats, lead / phrases, gaps.reduce((a, b) => a + b, 0) / gaps.length]);
  })); const avg = (i) => all.reduce((a, x) => a + x[i], 0) / all.length; assert(avg(0) < 1.2); return avg(0).toFixed(2) + " notes/beat, a melody in " + Math.round(avg(1) * 100) + "% of phrases, full theme every " + Math.round(avg(2)) + " s";
});
test("the years carry more pulse than the court", () => {
  const d = (phase, mood) => { const { out } = play("ember", 96, { mood, tech: 5, tension: 0.4, pop01: 0.5 }, (c, i) => { if (!i) c.setPhase(phase); }); return flat(out).length / 96; };
  const out = []; MOODS.forEach((m) => { const a = d("court", m), y = d("years", m), v = d(null, m); assert(y > a * 1.4, m); assert(y >= v); out.push(m + " " + a.toFixed(1) + "/" + y.toFixed(1)); }); return "court/years " + out.join(", ");
});
test("exile is one voice, singing the player's theme", () => {
  SEEDS.forEach((s) => [1, 6, 11].forEach((tech) => { const c = Mu.composer(s); c.setPeople({ seed: "us", temper: "warlike" }); c.setGuest("them"); c.setPhase("exile"); c.setState({ tech, mood: "golden" }); c.beat();
    assert.deepStrictEqual(c.phrase.lead.map((x) => x.d), c.people.motif.map((x) => x.d)); for (let i = 0, last = null; i < 80; i++) { if (c.phrase !== last) { last = c.phrase; const ns = last.notes; assert(new Set(ns.map((x) => x.inst)).size === 1); ns.forEach((x, k) => k && assert(ns[k - 1].t + ns[k - 1].l <= x.t + 1e-6)); } c.beat(); } }));
});
test("a guest's theme is heard when their screen opens, and not after it closes", () => {
  let hit = 0; SEEDS.forEach((s) => ["court", "envoy", "years"].forEach((phase) => { const c = Mu.composer(s); c.setPeople({ seed: "us", temper: "devout" }); c.setPhase(phase); c.setState({ mood: "growth", tech: 5 }); for (let i = 0; i < 6; i++) c.beat(); c.setGuest("them");
    for (let i = 0; i < c.theme.meter; i++) c.beat(); const g = c.guest.motif; const l = c.phrase.lead.filter((x) => x.pan > 0.3).map((x) => x.d); assert(l.length >= 3 && l.every((d, i) => d === g[i].d), s + phase); hit++;
    c.setGuest(null); while (c.phrase.lead.some((x) => x.pan > 0.3 && x.inst) && phase !== "envoy") c.beat(); if (phase !== "envoy") for (let i = 0; i < 60; i++) { c.beat(); assert(!c.phrase.lead.some((x) => x.inst)); } })); return hit + " cases";
});
test("phases answer within about two seconds, bad input is ignored, and null hands back to the ages", () => {
  const c = Mu.composer("ember"); c.setPeople({ seed: "us" }); c.setPhase("court"); while (c.time < 20) c.beat(); c.setPhase("years"); c.setState({ mood: "growth" }); assert.strictEqual(c.beat().mood, "growth"); while (c.time < 23) c.beat(); c.setPhase("report"); assert.strictEqual(c.beat().mood, "report");
  c.setPhase("nope"); assert.strictEqual(c.phase, null); [null, undefined, {}, { seed: null }, "x"].forEach((p) => { c.setPeople(p); c.beat(); }); [undefined, "", {}, 7].forEach((g) => { c.setGuest(g); c.beat(); }); for (let i = 0; i < 40; i++) c.beat(); assert.strictEqual(c.mood, "growth");
});
console.log(n + " tests passed");
