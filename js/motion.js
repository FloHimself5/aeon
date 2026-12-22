// Aeon motion: one feeling for everything that moves. Warm, calm, with weight. No three.js, no DOM needed (node can test it), no allocation per frame.
// Two clocks: what happens in the world is driven by the dt that js/render.js gives (0 while paused), what happens in the interface by Motion.frame(dt, rate).
// Every follower is solved exactly, not integrated: 30, 60 or 144 frames a second give the same picture, and a new goal in the middle of a movement keeps
// the speed it has. Hand-in points:
//   Motion.frame(dt, yearsPerSecond)        once per frame, by js/lead.js, with real seconds
//   Motion.camera(C) -> {go, step, stop, busy}   the globe camera; C = {lon, lat, d, dt, vlon, vlat}
//   Motion.troupe(cap) -> {settle}          smooths a whole instance buffer in place: nobody pops in, out or across
//   Motion.births(position, index) + Motion.GLSL   a building rises piece by piece from its foundation
//   Motion.stage(kind, p, out)              what is to be seen at p of build | clear | canal | field | village
//   Motion.show / hide / seat / count       panels, labels and numbers
//   Motion.spring, chain, meter, line       the parts these are made of
(function (root) {
  "use strict";
  const A = (root.AEON = root.AEON || {}), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const mq = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : null; let forced = null, pace = 1, now = 0; const calm = () => (forced !== null ? forced : !!(mq && mq.matches));

  /* ---------------------------------------------------------------- curves and lengths. Few on purpose: things come out quickly and settle slowly */
  const TIME = { touch: 0.09, open: 0.17, close: 0.13, panel: 0.32, word: 0.45, count: 0.5, house: 0.9, fly: 1.3 }; // seconds at normal speed
  const CSS = { out: "cubic-bezier(.2,.75,.25,1)", move: "cubic-bezier(.45,.05,.2,1)", away: "cubic-bezier(.5,0,.9,.5)" };
  const ease = {
    out: (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3), // answers to the hand
    move: (t) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }, // from rest to rest
    away: (t) => { t = clamp(t, 0, 1); return t * t; },
    settle: (t) => { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3) + 0.17 * Math.sin(Math.PI * t) * Math.pow(t, 3) * (1 - t); }, // a thing with weight sits down: 1.5 % over, once
  };
  /** Seconds a motion may take now. At higher speeds the world's motions shorten; the interface never slows down. */
  const time = (k, world) => (calm() ? Math.min(0.12, TIME[k] || k) : (TIME[k] || k) * (world ? pace : 1));

  /* ---------------------------------------------------------------- followers */
  /** Critically damped spring: x moves to `to`, never past it from rest. half = seconds until half of the way is done. */
  function spring(x, half) {
    const s = { x, v: 0, to: x, half: half || 0.12, step(dt) { const w = 1.678 / s.half, d = s.x - s.to, c = s.v + w * d, e = Math.exp(-w * dt); s.x = s.to + (d + c * dt) * e; s.v = (s.v - w * c * dt) * e; if (Math.abs(s.x - s.to) < 1e-6 && Math.abs(s.v) < 1e-5) { s.x = s.to; s.v = 0; return false; } return true; }, set(x1) { s.x = s.to = x1; s.v = 0; } };
    return s;
  }
  /** n followers in a row over `dim` numbers: starts softly, stops softly, and can be sent elsewhere at any moment without a kink in place, speed or acceleration. */
  function chain(dim, n) {
    const E = new Float64Array(dim * n), goal = new Float64Array(dim), T = new Float64Array(n); let k = 7; // E = how far each follower still is from the goal
    const c = { goal, get rate() { return k; }, over(sec) { k = (n * 2.45) / Math.max(0.05, sec); return c; }, at: (d) => goal[d] - E[d * n + n - 1], lead: (d, i) => goal[d] - E[d * n + i],
      speed: (d) => { const o = d * n + n - 1; return n > 1 ? k * (E[o] - E[o - 1]) : k * E[o]; },
      place(d, x, v) { goal[d] = x; for (let i = 0; i < n; i++) E[d * n + i] = -((n - 1 - i) * (v || 0)) / k; }, // stands at x and moves with v
      to(d, x) { const g = x - goal[d]; goal[d] = x; for (let i = 0; i < n; i++) E[d * n + i] += g; },
      step(dt) { const q = k * dt, e = Math.exp(-q); let left = 0; T[0] = 1; for (let i = 1; i < n; i++) T[i] = (T[i - 1] * q) / i; for (let d = 0; d < dim; d++) for (let i = n - 1; i >= 0; i--) { let s = 0; for (let j = 0; j <= i; j++) s += E[d * n + j] * T[i - j]; s *= e; E[d * n + i] = s; left = Math.max(left, Math.abs(s)); } return left; } };
    return c;
  }
  /** Progress as the rules tell it, in steps and jumps -> progress as the eye wants it. Never backwards, never a leap, true to within a tenth of a second. */
  function meter(p) { const s = spring(clamp(+p || 0, 0, 1), 0.09), m = { p: s.x, to(v) { v = clamp(+v || 0, 0, 1); if (v > s.to) s.to = v; }, set(v) { s.set(v); m.p = v; }, step(dt) { s.half = 0.09 + 0.2 * Math.min(1, Math.abs(s.to - s.x) * 2); s.step(dt); if (s.x > m.p) m.p = Math.min(1, s.x); if (s.to >= 1 && m.p > 0.9985) m.p = 1; return m.p; } }; return m; }

  /* ---------------------------------------------------------------- the camera: glides along the surface, rises over long ways, yields to the hand */
  function camera(C) {
    const ch = chain(3, 4), Z = (d) => Math.log(Math.max(1e-3, d - 1)), D = (z) => 1 + Math.exp(z); let on = false, hop = 0, hop1 = 0;
    const cam = { get busy() { return on; }, goal: ch.goal,
      /** lon, lat in radians, d from the middle of the globe. sec: how long it may take; omitted: by the length of the way. */
      go(lon, lat, d, sec) {
        lon = C.lon + Math.atan2(Math.sin(lon - C.lon), Math.cos(lon - C.lon)); const ang = Math.hypot((lon - C.lon) * Math.cos((lat + C.lat) / 2), lat - C.lat);
        if (calm()) { C.lon = lon; C.lat = lat; C.d = C.dt = d; C.vlon = C.vlat = 0; on = false; return; }
        const s = clamp(sec || TIME.fly * 0.8 + 0.75 * Math.sqrt(ang) + 0.22 * Math.abs(Z(d) - Z(C.d)), 0.3, 6); if (!on) { ch.over(s); ch.place(0, C.lon, C.vlon); ch.place(1, C.lat, C.vlat); ch.place(2, Z(C.d), 0); hop = -1; } ch.to(0, lon); ch.to(1, lat); ch.to(2, Z(d)); on = true; C.vlon = C.vlat = 0; hop1 = clamp(1.1 - Math.max(C.d, d) * 0.32, 0, 0.8); if (hop < 0) hop = hop1; C.dt = d;
      },
      /** true while it moves; writes C.lon, C.lat, C.d and C.dt. */
      step(dt) {
        if (!on) return false; const left = ch.step(dt); hop += (hop1 - hop) * (1 - Math.exp(-dt * 3)); C.lon = ch.at(0); C.lat = clamp(ch.at(1), -1.35, 1.35); const u = (ch.lead(0, 2) - C.lon) * Math.cos(C.lat), w = ch.lead(1, 2) - C.lat, way = Math.sqrt(u * u + w * w + 0.0025) - 0.05; // the follower in front is ahead by this much: 0 at both ends, most in the middle
        C.d = D(ch.at(2)) + hop * way * 2.6; C.dt = D(ch.goal[2]); if (left < 2e-5) { // a tenth of a pixel
          C.lon = ch.goal[0]; C.lat = ch.goal[1]; C.d = C.dt; on = false; } return on;
      },
      /** The hand is here. Turning: the globe is in the hand at once. zoomOnly: the wheel takes the height, the way along the surface runs out softly. */
      stop(coast) { if (!on) return; if (coast) { C.vlon = ch.speed(0); C.vlat = ch.speed(1); } else C.vlon = C.vlat = 0; on = false; C.dt = C.d; } };
    return cam;
  }

  /* ---------------------------------------------------------------- the troupe: people, animals, carts, piles, scaffolds in an instance buffer */
  /** t.settle(b, n, cap, dt, o) -> new n. b = {iP xyz, iQ looked-at point, iD size turn seed motion, iE slot . cell cut} as InstancedBufferAttributes, freshly filled for
   *  this frame. Whoever is new grows out of the ground, whoever is no longer listed sinks into it, whoever is suddenly elsewhere walks there; the rest is untouched. */
  function troupe(cap) {
    const F = 14, L = new Float32Array(cap * F), X = new Float32Array(cap * 8), key = new Int32Array(cap), mark = new Int32Array(cap), size = 1 << Math.ceil(Math.log2(cap * 2 + 2)), H = new Int32Array(size), bits = new Float32Array(1), word = new Int32Array(bits.buffer); let live = 0, frame = 0, first = true; // X: 0-2 offset, 3 on, 4-6 last raw step, 7 leaving
    const hash = (a, b, c) => { bits[0] = a; let h = word[0]; bits[0] = b; h = Math.imul(h ^ (word[0] >>> 3), 16777619); bits[0] = c; h = Math.imul(h ^ (word[0] >>> 5), 1540483477); h ^= h >>> 15; return h | 0; };
    function settle(b, n, room, dt, o) {
      const P = b.iP.array, Q = b.iQ.array, D = b.iD.array, E = b.iE.array, walks = !o || o.walks !== false, far = (o && o.far) || 0.02, stride = (o && o.stride) || 0.011, grow = 1 - Math.exp(-dt * 7), sink = dt * (3.2 / Math.max(0.35, pace)); frame++; H.fill(-1); // the table is made anew: at most a few hundred entries
      for (let i = 0; i < live; i++) { let h = key[i] & (size - 1); while (H[h] >= 0) h = (h + 1) & (size - 1); H[h] = i; }
      n = Math.min(n, room, cap);
      for (let i = 0; i < n; i++) {
        const p = 3 * i, d = 4 * i, k = hash(D[d + 2], E[d], E[d + 2]); let h = k & (size - 1), e = -1; while (H[h] >= 0) { const j = H[h]; if (key[j] === k && mark[j] !== frame) { e = j; break; } h = (h + 1) & (size - 1); }
        if (e < 0) { if (live >= cap) continue; e = live++; key[e] = k; const x = 8 * e; X.fill(0, x, x + 8); X[x + 3] = first || calm() ? 1 : 0.02; }
        else { const l = F * e, x = 8 * e, dx = P[p] - L[l], dy = P[p + 1] - L[l + 1], dz = P[p + 2] - L[l + 2], m = Math.sqrt(dx * dx + dy * dy + dz * dz), before = X[x + 4]; X[x + 7] = 0;
          if (m > 0.0011 + before * 2.5) { X[x] -= dx; X[x + 1] -= dy; X[x + 2] -= dz; } X[x + 4] = m; // a leap: stay where you are and walk; whoever keeps running is not leaping
          const q = Math.sqrt(X[x] * X[x] + X[x + 1] * X[x + 1] + X[x + 2] * X[x + 2]); if (q > far || calm()) { X[x] = X[x + 1] = X[x + 2] = 0; X[x + 3] = calm() ? 1 : 0.02; } else if (q > 0) { const v = walks ? Math.min(q * 5, stride / Math.max(0.35, pace)) + 0.0004 : q * 9, w = Math.max(0, q - v * dt) / q; X[x] *= w; X[x + 1] *= w; X[x + 2] *= w; } }
        mark[e] = frame; const l = F * e, x = 8 * e; for (let c = 0; c < 3; c++) { L[l + c] = P[p + c]; L[l + 3 + c] = Q[p + c]; } for (let c = 0; c < 4; c++) { L[l + 6 + c] = D[d + c]; L[l + 10 + c] = E[d + c]; }
        X[x + 3] += (1 - X[x + 3]) * grow; if (X[x + 3] > 0.995) X[x + 3] = 1; D[d] *= X[x + 3]; const ox = X[x], oy = X[x + 1], oz = X[x + 2], s = ox * ox + oy * oy + oz * oz;
        if (s > 1e-12) { P[p] += ox; P[p + 1] += oy; P[p + 2] += oz; if (walks && s > 9e-8) { Q[p] = P[p] - ox; Q[p + 1] = P[p + 1] - oy; Q[p + 2] = P[p + 2] - oz; D[d + 3] = 7; } }
      }
      let g = 0; for (let i = 0; i < live; i++) { if (mark[i] === frame) { if (g !== i) { L.copyWithin(F * g, F * i, F * i + F); X.copyWithin(8 * g, 8 * i, 8 * i + 8); key[g] = key[i]; mark[g] = mark[i]; } g++; continue; } // those who are leaving
        const x = 8 * i, l = F * i; X[x + 3] -= sink; if (X[x + 3] <= 0.02 || calm() || dt > 0.4) continue; if (n < room) { const p = 3 * n, d = 4 * n; for (let c = 0; c < 3; c++) { P[p + c] = L[l + c] + X[x + c]; Q[p + c] = L[l + 3 + c]; } for (let c = 0; c < 4; c++) { D[d + c] = L[l + 6 + c]; E[d + c] = L[l + 10 + c]; } const t = X[x + 3]; if (E[d + 3] > 0 && E[d + 3] < 90) E[d + 3] *= t; else D[d] *= t * (2 - t); n++; }
        if (g !== i) { L.copyWithin(F * g, l, l + F); X.copyWithin(8 * g, x, x + 8); key[g] = key[i]; mark[g] = mark[i]; } g++; }
      live = g; first = false; return n;
    }
    return { settle, reset() { live = 0; first = true; }, get count() { return live; } };
  }

  /* ---------------------------------------------------------------- choreography: what is to be seen at 0, 25, 50, 75 and 100 per cent */
  // Every channel runs 0..1 and is read between the marks with a soft curve; words are for people who place the calls.
  const STAGES = {
    build: { posts: [0.15, 1, 1, 1, 1], piles: [1, 0.85, 0.55, 0.2, 0], frame: [0, 0.55, 1, 1, 0], body: [0, 0.22, 0.62, 0.97, 1], roof: [0, 0, 0.05, 0.6, 1], people: [0.4, 1, 1, 0.8, 0.15], lamp: [0, 0, 0, 0, 1],
      say: ["pegs, a string, the first pile of timber", "posts stand, the base is laid, scaffold to half height", "walls between the posts, scaffold complete, a chain of people carries", "rafters and the first half of the roof, piles nearly gone", "the scaffold comes down from the top, a light goes on, people stand back and look"] },
    clear: { trees: [1, 0.78, 0.5, 0.2, 0], stumps: [0, 0.22, 0.5, 0.8, 0.45], logs: [0, 0.35, 0.8, 1, 0.3], people: [0.3, 1, 1, 0.9, 0.2], soil: [0, 0.05, 0.25, 0.6, 1],
      say: ["people reach the edge and choose the first trees", "the edge is open, trees fall away from the town one after another", "light on the ground, logs in stacks, carts on the way home", "a last group of trees in the middle, stumps are pulled", "earth in furrows, two or three old trees are left standing"] },
    canal: { trench: [0, 0.25, 0.5, 0.75, 1], water: [0, 0.17, 0.41, 0.66, 1], banks: [0, 0.3, 0.6, 0.85, 1], people: [0.5, 1, 1, 1, 0.1], green: [0, 0, 0.12, 0.35, 1],
      say: ["a line of pegs", "people dig at the head, water stands a little way behind them", "banks of earth on both sides", "the last earth wall in front of the fields", "it is pierced, the water runs through, the land beside it turns green over a year"] },
    field: { earth: [1, 0.55, 0.1, 0, 0.6], green: [0, 0.6, 1, 0.35, 0], gold: [0, 0, 0.1, 1, 0], sheaves: [0, 0, 0, 0.1, 1], people: [1, 0.2, 0.15, 0.5, 1],
      say: ["furrows, sowers", "a green breath over the earth", "full green, wind goes through it", "gold from the sunny side on", "cut in strips, sheaves stand, then earth again"] },
    village: { path: [0.3, 1, 1, 1, 1], ground: [0, 1, 1, 1, 1], walls: [0, 0.15, 0.8, 1, 1], roof: [0, 0, 0.1, 0.85, 1], smoke: [0, 0, 0, 0.1, 1], people: [0.5, 1, 1, 0.7, 1],
      say: ["feet have worn a way to an empty place", "the ground is levelled", "walls", "the roof is laid on", "first smoke from the hearth; those next door stand at the door for a moment"] },
  };
  /** Fills out (your own object, reused) with all channels of a kind at progress p. */
  const slope = (a, i) => { if (i <= 0 || i >= 4) return 0; const l = a[i] - a[i - 1], r = a[i + 1] - a[i]; return l * r <= 0 ? 0 : (2 * l * r) / (l + r); }; // passes the marks without overshooting
  function stage(kind, p, out) { const S = STAGES[kind], x = clamp(+p || 0, 0, 1) * 4, i = Math.min(3, Math.floor(x)), t = x - i, t2 = t * t, t3 = t2 * t; for (const k in S) if (k !== "say") { const a = S[k]; out[k] = (2 * t3 - 3 * t2 + 1) * a[i] + (t3 - 2 * t2 + t) * slope(a, i) + (3 * t2 - 2 * t3) * a[i + 1] + (t3 - t2) * slope(a, i + 1); } return out; }
  /** Share 0..1 of the i-th of n things when the whole stands at p: one after another, `soft` things in work at the same time. */
  const share = (p, i, n, soft) => { const w = soft || 1.6; return ease.move((clamp(p, 0, 1) * (n - 1 + w) - i) / w); };
  /** Even progress along a way -> a column that starts and stops with weight. soft: length of starting and stopping, as a share of the way (up to .45). */
  function travel(p, soft) { p = clamp(p, 0, 1); const s = clamp(soft, 0, 0.45); if (s < 1e-4) return p; const v = 1 / (1 - s); return p < s ? (v * p * p) / (2 * s) : p > 1 - s ? 1 - (v * (1 - p) * (1 - p)) / (2 * s) : v * (p - s / 2); }
  /** A finished house among others, t = seconds since it was begun: {rise, puff}. A small joy: it sits down once, and the hearth is lit. */
  const joy = (t, out) => { const T = Math.max(0.3, time("house", true)), q = t / T; out.rise = ease.settle(q); out.puff = q > 0.8 ? sstep(0.8, 1.2, q) * (1 - sstep(1.6, 3.4, q)) : 0; return out; };

  /** Finds the separate pieces of an indexed model (posts, walls, rafters, tiles: whatever hangs together) and gives each its turn: from the ground up, big before
   *  small at the same height, roofs after walls. -> Float32Array, four per vertex: begin, end, foot of the piece, 1 if it grows sideways too. For attribute aRise. */
  function births(position, index) {
    const nv = position.length / 3, up = new Int32Array(nv), at = new Map(); for (let i = 0; i < nv; i++) { up[i] = i; const k = Math.round(position[3 * i] * 2000) + "," + Math.round(position[3 * i + 1] * 2000) + "," + Math.round(position[3 * i + 2] * 2000), j = at.get(k); if (j === undefined) at.set(k, i); else up[i] = j; }
    const find = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }, tie = (a, b) => { a = find(a); b = find(b); if (a !== b) up[Math.max(a, b)] = Math.min(a, b); }; for (let i = 0; i < index.length; i += 3) { tie(index[i], index[i + 1]); tie(index[i], index[i + 2]); }
    const G = new Map(); let top = 0; for (let i = 0; i < nv; i++) { const r = find(i), y = position[3 * i + 1], x = position[3 * i], z = position[3 * i + 2]; let g = G.get(r); if (!g) G.set(r, (g = { r, a: y, b: y, x0: x, x1: x, z0: z, z1: z })); if (y < g.a) g.a = y; if (y > g.b) g.b = y; if (x < g.x0) g.x0 = x; if (x > g.x1) g.x1 = x; if (z < g.z0) g.z0 = z; if (z > g.z1) g.z1 = z; top = Math.max(top, y); }
    const l = [...G.values()]; for (const g of l) { g.big = Math.max(g.b - g.a, g.x1 - g.x0, g.z1 - g.z0); g.flat = g.b - g.a < 0.35 * Math.max(g.x1 - g.x0, g.z1 - g.z0) ? 1 : 0; g.when = g.a / (top || 1) + (g.big < 0.12 ? 0.06 : 0); } l.sort((a, b) => a.when - b.when || b.big - a.big || a.r - b.r);
    let sum = 0; for (const g of l) sum += g.w = 0.25 + Math.sqrt(g.big); let run = 0; const from = new Map(); for (const g of l) { const s = run / sum, w = g.w / sum; run += g.w; g.s = Math.min(0.96 * s, 0.9); g.e = Math.min(1, g.s + Math.max(0.1, w * 2.2)); from.set(g.r, g); } const out = new Float32Array(nv * 4); for (let i = 0; i < nv; i++) { const g = from.get(find(i)); out[4 * i] = g.s; out[4 * i + 1] = g.e; out[4 * i + 2] = g.a; out[4 * i + 3] = g.flat; } return out;
  }
  // motionRise(q, p): model space, y up. p >= 1 costs one comparison.
  const GLSL = `attribute vec4 aRise;
  void motionRise(inout vec3 q,float p){ if(p>=1.) return; float t=clamp((p-aRise.x)/max(.001,aRise.y-aRise.x),0.,1.); t=t*t*(3.-2.*t); q.y=aRise.z+(q.y-aRise.z)*t; if(aRise.w>.5) q.xz*=.35+.65*t; if(t<=0.) q=vec3(0.,-.02,0.); }
  `;

  /* ---------------------------------------------------------------- order in the crowd of motions */
  /** At most `most` things move for their own sake at a time; the weightier go first, the rest waits, shortens, or is simply done. add(key, sec, f(0..1), weight) */
  function line(most, wait) {
    const N = 24, K = new Array(N).fill(null), T = new Float32Array(N), S = new Float32Array(N), W = new Float32Array(N), Fn = new Array(N).fill(null), go = new Uint8Array(N); let on = 0, queued = 0;
    const end = (i) => { const f = Fn[i]; if (go[i]) on--; else queued--; K[i] = Fn[i] = null; go[i] = 0; f(1); };
    return { get busy() { return on + queued; }, get running() { return on; },
      add(k, sec, f, weight) { let i = K.indexOf(k); if (i >= 0) { Fn[i] = f; return; } i = K.indexOf(null); if (i < 0) { let low = 0; for (let j = 1; j < N; j++) if (!go[j] && (go[low] || W[j] < W[low])) low = j; if (go[low] || W[low] > (weight || 1)) return f(1); end(low); i = low; } K[i] = k; Fn[i] = f; S[i] = sec; W[i] = weight || 1; T[i] = 0; go[i] = 0; queued++; f(0); },
      step(dt) { const hurry = 1 + queued * 0.25; while (on < most && queued) { let b = -1; for (let i = 0; i < N; i++) if (K[i] !== null && !go[i] && (b < 0 || W[i] > W[b])) b = i; if (b < 0) break; go[b] = 1; T[b] = 0; on++; queued--; } for (let i = 0; i < N; i++) { if (K[i] === null) continue; T[i] += dt; if (!go[i]) { if (T[i] > (wait || 2.5) * pace) end(i); continue; } const t = (T[i] * hurry) / Math.max(0.05, S[i] * pace); if (t >= 1 || calm()) end(i); else Fn[i](t); } },
      clear() { for (let i = 0; i < N; i++) if (K[i] !== null) end(i); } };
  }

  /* ---------------------------------------------------------------- the interface: panels and numbers, on the real clock */
  const state = new WeakMap();
  function run(el, to, sec, curve, from, done) { const c = root.getComputedStyle(el), a = { opacity: from ? from.opacity : c.opacity, translate: from ? from.translate : c.translate, scale: from ? from.scale : c.scale }, old = state.get(el); const an = el.animate([a, to], { duration: sec * 1000, easing: curve, fill: "both" }); state.set(el, an); if (old) old.cancel(); an.onfinish = () => { if (state.get(el) !== an) return; state.delete(el); if (done) done(); an.cancel(); }; return an; }
  /** Unfolds a panel from where it is; a panel that is just closing turns round where it stands. o = {x, y: pixels it comes from, sec, delay}. */
  function show(el, o) { o = o || {}; const back = state.has(el) && !el.hidden; el.hidden = false; el.style.pointerEvents = ""; if (!el.animate) return; const q = calm(); run(el, { opacity: 1, translate: "0px 0px", scale: 1 }, q ? 0.1 : o.sec || TIME.open, CSS.out, back ? null : q ? { opacity: 0, translate: "0px 0px", scale: 1 } : { opacity: 0, translate: (o.x || 0) + "px " + (o.y || 0) + "px", scale: o.scale || 0.96 }); }
  /** Folds it away and hides it. It takes no more clicks from the first moment. */
  function hide(el, o, done) { if (typeof o === "function") { done = o; o = null; } o = o || {}; if (el.hidden) return; el.style.pointerEvents = "none"; if (!el.animate) { el.hidden = true; el.style.pointerEvents = ""; if (done) done(); return; } const q = calm(); run(el, { opacity: 0, translate: q ? "0px 0px" : (o.x || 0) + "px " + (o.y || 0) + "px", scale: q ? 1 : o.scale || 0.98 }, q ? 0.1 : o.sec || TIME.close, CSS.away, null, () => { el.hidden = true; el.style.pointerEvents = ""; if (done) done(); }); }
  /** A label that belongs to a point of the map (ax, ay) and wants to stand at x, y. It follows the point exactly, but when it changes sides it slides over.
   *  o = any object of the label's; read o.sx, o.sy. fresh: just became visible, stand there at once. */
  function seat(o, x, y, ax, ay, fresh) {
    const ux = x - ax, uy = y - ay, dt = Math.min(0.1, now - (o.st || now)); o.st = now; if (o.ux === undefined || fresh || calm()) o.ex = o.ey = 0; else if (Math.abs(ux - o.ux) + Math.abs(uy - o.uy) > 5) { o.ex += o.ux - ux; o.ey += o.uy - uy; o.evx = o.evy = 0; }
    o.ux = ux; o.uy = uy; if (o.ex || o.ey) { const w = 13, e = Math.exp(-w * dt); let c = (o.evx || 0) + w * o.ex; o.ex = (o.ex + c * dt) * e; o.evx = ((o.evx || 0) - w * c * dt) * e; c = (o.evy || 0) + w * o.ey; o.ey = (o.ey + c * dt) * e; o.evy = ((o.evy || 0) - w * c * dt) * e; if (Math.abs(o.ex) + Math.abs(o.ey) < 0.2) o.ex = o.ey = 0; } o.sx = x + o.ex; o.sy = y + o.ey; return o;
  }
  const counts = []; /** Lets the number in el run softly to v. text(v) makes the words; the element is only written when they change. */
  function count(el, v, text) { let c = null; for (let i = 0; i < counts.length; i++) if (counts[i].el === el) c = counts[i]; if (!c) { counts.push((c = { el, s: spring(v, 0.11), text, said: null, on: true })); } if (c.text !== text) c.said = null; c.text = text; c.s.to = v; c.on = true; if (calm() || c.said === null) { c.s.set(v); write(c); } }
  function write(c) { const t = c.text(c.s.x); if (t !== c.said) { c.said = t; if (c.el.textContent !== t) c.el.textContent = t; } }
  function frame(dt, rate) {
    now += dt; if (rate !== undefined) { const want = rate > 0 ? clamp(Math.pow(0.2 / rate, 0.42), 0.35, 1) : 1; pace += (want - pace) * (1 - Math.exp(-dt * 6)); }
    for (let i = 0; i < counts.length; i++) { const c = counts[i]; if (!c.on) continue; const near = Math.abs(c.s.to - c.s.x) < Math.max(0.004, Math.abs(c.s.to) * 0.0004); c.s.step(dt); if (near) { c.s.set(c.s.to); c.on = false; } write(c); if (c.el.isConnected === false) counts.splice(i--, 1); }
  }

  A.Motion = { TIME, CSS, STAGES, GLSL, ease, time, spring, chain, meter, camera, troupe, births, stage, share, travel, joy, line, show, hide, seat, count, frame, get now() { return now; }, get pace() { return pace; }, get calm() { return calm(); }, set calm(b) { forced = b; } };
})(typeof window !== "undefined" ? window : globalThis);
