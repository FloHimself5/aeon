// People shown in the art of their own time. One head, modelled in profile as a height field, is handed to the craft of the age:
// ochre and charcoal on rock, clay, bronze, stone, coin, panel, woodcut, engraving, photograph, print, light.
// Plain canvas 2D and typed arrays: no WebGL context is taken, so it works everywhere and gives the same picture on every machine.
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const okHex = (h, d) => rgb(/^#[0-9a-f]{6}$/i.test(h || "") ? h : d), lum = (c) => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
  const FW = 200, FH = 230; // the frame, in units; everything is drawn in these

  /* ---------------------------------------------------------------- curves */
  function smooth(p, closed, k = 7) { // Catmull-Rom through the points
    const o = [], n = p.length, at = (i) => (closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]);
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
    if (!closed) o.push(p[n - 1]); return o;
  }
  function even(p, n) { // the same line as n points at equal distances
    const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const o = [], T = L[L.length - 1]; let j = 1; for (let i = 0; i < n; i++) { const s = (T * i) / (n - 1); while (j < p.length - 1 && L[j] < s) j++; const t = L[j] > L[j - 1] ? (s - L[j - 1]) / (L[j] - L[j - 1]) : 0; o.push([lerp(p[j - 1][0], p[j][0], t), lerp(p[j - 1][1], p[j][1], t)]); } return o;
  }
  const trace = (c, p, move = true) => { p.forEach((q, i) => (i || !move ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); };
  const fill = (c, p, col) => { c.fillStyle = col; c.beginPath(); trace(c, p); c.closePath(); c.fill(); };
  function ribbon(c, p, w, col) { // a stroke that swells and thins: w(t) is its half width
    const n = p.length, a = [], b = []; for (let i = 0; i < n; i++) { const q = p[Math.max(0, i - 1)], r = p[Math.min(n - 1, i + 1)], dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1, h = typeof w === "function" ? w(i / (n - 1)) : w; a.push([p[i][0] - (dy / l) * h, p[i][1] + (dx / l) * h]); b.push([p[i][0] + (dy / l) * h, p[i][1] - (dx / l) * h]); }
    c.fillStyle = col; c.beginPath(); trace(c, a); trace(c, b.reverse(), false); c.closePath(); c.fill();
  }
  const swell = (w, a = 0.12, b = 0.3) => (t) => w * sstep(-0.02, a, t) * (1 - sstep(1 - b, 1.02, t) * 0.92);
  const loft = (a, b, t) => a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)]);

  /* ---------------------------------------------------------------- who it is */
  function features(p, age) {
    const f = p.portrait && typeof p.portrait === "object" ? p.portrait : {}, r = A.rng("portrait:" + (f.seed != null ? f.seed : JSON.stringify(f) + ":" + p.id + ":" + p.name)), q = Array.from({ length: 24 }, () => r());
    let i = 0; const u = (k) => { const v = f[k], d = q[i++]; return typeof v === "number" && v >= 0 && v <= 1 ? v : d; }, n = (k, m) => { const v = f[k], d = q[i++]; return Number.isInteger(v) && v >= 0 ? v % m : Math.floor(d * m); };
    const she = typeof p.she === "boolean" ? p.she : q[23] < 0.5;
    const o = { she, skin: u("skin"), face: u("face") * 2 - 1, jaw: u("jaw") * 2 - 1, brow: u("brow") * 2 - 1, nose: u("nose") * 2 - 1, curve: u("eyeGap") * 2 - 1, eye: u("eyeSize"), mouth: u("mouth") * 2 - 1, ears: u("ears"), hairColor: n("hairColor", 6), hair: n("hair", 8), beard: she ? 0 : n("beard", 6), headwear: n("headwear", 8), garment: n("garment", 6), jewel: n("jewel", 5), hue: n("hue", 12) };
    o.gaze = typeof f.gaze === "number" ? clamp(f.gaze, -1, 1) : q[20] * 2 - 1; o.smile = typeof f.smile === "number" ? clamp(f.smile, -1, 1) : q[21] * 2 - 1; o.mark = Number.isInteger(f.mark) ? f.mark : q[22] > 0.75 ? 1 + Math.floor(q[19] * 5) : 0;
    o.kid = clamp((17 - age) / 13); o.old = sstep(40, 82, age); o.grey = sstep(36 + q[18] * 14, 60 + q[18] * 16, age); if (age < 18) o.beard = 0; o.bald = she ? 0 : sstep(34, 74, age) * (q[17] > 0.45 ? 0.35 + 0.65 * q[17] : 0); o.r = q; o.age = age; return o;
  }

  /* ---------------------------------------------------------------- the head: lines in units of the head's own height, looking right */
  function sculpt(f, o) {
    const { kid, old } = f, he = f.she ? 0 : 1, m = he * (1 - kid), b = f.brow, n = f.nose, j = f.jaw, cv = f.curve, br = f.mark === 5 ? 0.016 : 0;
    const hat = o.hat, S = (hat && hat.tall ? 101 : 111) * (1 - 0.1 * kid), turn = ((f.gaze * -4.5 + old * 4 + (f.old < 0.5 ? -1.5 : 0)) * Math.PI) / 180, co = Math.cos(turn), si = Math.sin(turn), wx = 1 + 0.035 * f.face + kid * 0.03, ox = o.ox == null ? 94 : o.ox, oy = (o.oy == null ? 41 : o.oy) + (hat && hat.tall ? 16 : hat ? 5 : 0) + kid * 12;
    const at = (x, y, still) => { x *= wx; y -= 0.55; const k = still ? 0 : clamp(1 - (y - 0.45) / 0.5), c = lerp(1, co, k), s = si * k; return [ox + (x * c - y * s) * S, oy + (x * s + y * c + 0.55) * S]; }, L = (p, cl, k) => smooth(p.map((q) => at(q[0], q[1])), cl, k);
    const G = { S, at, L, f }, rec = f.bald * 0.2, lip = 0.012 * f.mouth - 0.012 * old, open = 0.002;
    const front = [[0.2, 0.04], [0.345 - m * 0.012 * b + kid * 0.02, 0.165], [0.408 - m * 0.014 * b + 0.012 * (1 - he) + kid * 0.028, 0.27], [0.424 + 0.004 * b + kid * 0.02, 0.355], [0.436 + (0.018 * b + 0.01) * m - kid * 0.008, 0.42], [0.416 - 0.012 * b * m - kid * 0.02, 0.478],
      [0.476 + 0.022 * cv + 0.012 * n - kid * 0.03 + br, 0.565 - br], [0.556 + 0.042 * n - 0.006 * cv - kid * 0.045 + old * 0.008, 0.65 + 0.018 * cv + 0.014 * old - kid * 0.012], [0.546 + 0.038 * n - kid * 0.045 + old * 0.004, 0.682 + 0.016 * cv + 0.016 * old - kid * 0.01], [0.462 + 0.01 * n, 0.712 + 0.004 * cv],
      [0.462 - old * 0.004, 0.738], [0.486 + lip, 0.768], [0.462 + lip * 0.4 - open, 0.788], [0.477 + lip * 1.1, 0.815], [0.44 + 0.006 * j, 0.853], [0.452 + 0.028 * j + 0.012 * m - 0.02 * kid + 0.012 * old, 0.92], [0.405 + 0.026 * j + 0.008 * m, 0.985 + 0.012 * j - 0.012 * old]];
    const skull = [[-0.28, 0.07], [-0.4, 0.21], [-0.44 + 0.012 * f.face, 0.38], [-0.41, 0.54], [-0.33, 0.67]];
    G.front = L(front); G.crown = L([...skull.slice().reverse(), [-0.02, 0], [0.2, 0.04]]);
    const under = [[0.29, 0.99 + 0.004 * j + old * 0.012], [0.12, 0.93 + 0.012 * j], [0.015 - 0.015 * j, 0.835 + 0.02 * j], [-0.035, 0.7]];
    G.head = L([...front, ...under, [-0.2, 0.73], ...skull.slice().reverse(), [-0.02, 0]], true); G.jaw = L([front[16], ...under]);
    const nk = 0.018 * (m * 2 - 1) - kid * 0.05, sag = old * 0.05;
    G.neck = L([[-0.1, 0.5], [0.34, 0.92], [0.27 + sag * 0.5, 1.0 + sag * 0.4], [0.165 + nk + sag, 1.05 + sag * 0.6], [0.135 + nk + sag * 0.3, 1.16], [0.15 + nk, 1.28], [0.26, 1.45], [-0.1, 1.6], [-0.5, 1.45], [-0.33 - nk - old * 0.03, 1.13], [-0.275 - nk - old * 0.02, 0.94], [-0.26, 0.74]], true);
    G.throat = L([[0.27 + sag * 0.5, 1.0 + sag * 0.4], [0.165 + nk + sag, 1.05 + sag * 0.6], [0.135 + nk + sag * 0.3, 1.16], [0.15 + nk, 1.28]]); G.nape = L([[-0.26, 0.74], [-0.275 - nk - old * 0.02, 0.94], [-0.33 - nk - old * 0.03, 1.13], [-0.47, 1.24]]); G.sinew = L([[-0.09, 0.74], [-0.01, 0.95], [0.1, 1.2]]);
    const sh = he * 0.05 - kid * 0.18; G.collarLine = [[-0.4 - nk, 1.13], [-0.3, 1.24], [-0.08, 1.32], [0.1, 1.335], [0.215 + nk, 1.27]];
    G.body = L([...G.collarLine, [0.34 + sh, 1.41], [0.5 + sh, 1.56], [0.62 + sh, 1.85], [0.6, 2.4], [-1, 2.4], [-1.02 - sh, 1.62], [-0.8 - sh, 1.37], [-0.56, 1.22 - old * 0.03]], true); G.collar = L(G.collarLine);
    // eye, nose, mouth, ear
    const ey = 0.487, eo = 0.9 + 0.35 * f.eye + kid * 0.3 - old * 0.18, gx = 0.002 * f.gaze;
    G.lid = L([[0.351, 0.47 - 0.006 * eo], [0.325, 0.461 - 0.006 * eo], [0.28, 0.474 - 0.004 * eo], [0.236, 0.5]]); G.lower = L([[0.336, 0.512 + 0.003 * eo], [0.3, 0.517 + 0.003 * eo], [0.236, 0.5]]); G.ball = L([[0.349, 0.468 - 0.006 * eo], [0.354, 0.49], [0.336, 0.512 + 0.003 * eo], [0.3, 0.517 + 0.003 * eo], [0.236, 0.5], [0.28, 0.474 - 0.004 * eo], [0.325, 0.461 - 0.006 * eo]], true);
    G.iris = L([[0.349, 0.466], [0.336 + gx, 0.488], [0.338, 0.51]]); G.crease = L([[0.365, 0.452], [0.32, 0.442 - 0.004 * eo], [0.262, 0.456], [0.222 - old * 0.01, 0.49 + old * 0.012]]); G.bag = L([[0.33, 0.533], [0.292, 0.545 + old * 0.008], [0.245, 0.53]]);
    const bh = 0.41 - 0.01 * b * -1; G.browHair = L([[0.428 + 0.012 * b * m, bh + 0.012], [0.385, bh - 0.012], [0.3, bh - 0.022 + 0.006 * b], [0.205, bh + 0.02]]);
    G.wing = L([[0.452 + 0.008 * n, 0.642], [0.422 + 0.004 * n, 0.66], [0.418 + 0.002 * n, 0.692], [0.44, 0.708], [0.465, 0.703]]); G.nostril = L([[0.462, 0.7], [0.488 + 0.012 * n, 0.694 + 0.008 * cv], [0.512 + 0.022 * n, 0.692 + 0.012 * cv]]);
    const sm = -0.012 * f.smile + 0.006 * old; G.mouth = L([[0.466 + lip * 0.4, 0.788], [0.432, 0.785], [0.395, 0.792], [0.362 - 0.008 * f.mouth, 0.794 + sm]]); G.lipTop = L([[0.486 + lip, 0.768], [0.44, 0.768], [0.372, 0.79 + sm * 0.7]]); G.lipLow = L([[0.474 + lip, 0.822], [0.43, 0.826], [0.378, 0.8 + sm]]);
    G.fold = L([[0.408, 0.648], [0.372, 0.7], [0.342, 0.768], [0.336, 0.82 + old * 0.02]]); G.jowl = L([[0.33, 0.86], [0.312, 0.92], [0.33, 0.97]]);
    const es = 0.86 + 0.34 * f.ears + old * 0.12, ex = -0.035, eT = 0.565, E1 = (x, y) => [ex + x * es - (y * es) * 0.18, eT + y * es]; G.ear = L([E1(0.035, -0.035), E1(0.03, -0.085), E1(-0.012, -0.108), E1(-0.055, -0.08), E1(-0.058, -0.02), E1(-0.03, 0.04), E1(-0.008, 0.095), E1(0.026, 0.085), E1(0.03, 0.03)], true); G.helix = L([E1(0.022, -0.045), E1(0.012, -0.08), E1(-0.014, -0.088), E1(-0.04, -0.066), E1(-0.042, -0.018), E1(-0.018, 0.035)]); G.concha = L([E1(0.012, -0.03), E1(-0.016, -0.04), E1(-0.022, -0.005), E1(0, 0.028), E1(0.018, 0.022)]); G.lobe = at(...E1(0.008, 0.1)); G.earAt = at(ex, eT);
    G.wrinkles = [L([[0.41, 0.3], [0.33, 0.295], [0.25, 0.32]]), L([[0.418, 0.335], [0.34, 0.328], [0.255, 0.35]]), L([[0.395, 0.26], [0.32, 0.255], [0.25, 0.275]])]; G.crow = [L([[0.222, 0.49], [0.19, 0.478], [0.168, 0.48]]), L([[0.22, 0.502], [0.188, 0.506], [0.165, 0.52]]), L([[0.225, 0.515], [0.2, 0.532], [0.18, 0.555]])];
    G.scar = L([[0.345, 0.36], [0.315, 0.45], [0.3, 0.56], [0.265, 0.64]]);
    // soft forms: x, y, wide, high, how much
    G.forms = [[0.29, 0.49, 0.07, 0.045, -4.4], [0.3, 0.492, 0.034, 0.028, 2.6 + f.eye], [0.36, 0.415, 0.075, 0.026, 1.6 + 1.2 * b * m], [0.21, 0.585, 0.085, 0.045, 2.6 + old], [0.24, 0.73, 0.075, 0.08, -1.4 - 2.6 * old + 2.4 * kid], [0.46, 0.665, 0.034, 0.034, 2.2], [0.4, 0.79, 0.045, 0.035, 1.8], [0.38, 0.925, 0.06, 0.05, 1.6 + j], [0.05, 0.8, 0.06, 0.07, 1.2 + j], [0.14, 0.4, 0.07, 0.09, -1.6 - old], [0.33, 0.28, 0.1, 0.09, 1.2], [0.335, 0.72, 0.03, 0.05, -0.8 - old]];
    // hair: a lock runs from the brow to the nape between an upper and a lower line
    const h = f.hair, th = [0.03, 0.05, 0.05, 0.035, 0.032, 0.115, 0.008, 0.028][h] * (1 - 0.4 * f.bald), up = (x, y, t) => { const d = Math.hypot(x, y - 0.42) || 1; return [x + (x / d) * t, y + ((y - 0.42) / d) * t]; };
    const line = [[0.35 - rec, 0.165 - rec * 0.5], [0.255 - rec, 0.225], [0.235 - rec * 0.8, 0.33], [0.1 - rec * 0.3, 0.385], [0.072, 0.5]], over = [[-0.05, 0.445], [-0.115, 0.54], [-0.1, 0.66]], top = [[0.35 - rec, 0.165 - rec * 0.5], up(0.2, 0.04, th * 0.9), up(-0.02, 0, th), up(-0.28, 0.07, th), up(-0.4, 0.21, th), up(-0.44, 0.38, th)];
    const H = (G.hair = { style: h, thick: th }); let a, z; const wv = (f.r[16] - 0.5) * 0.06;
    if (h === 1) { a = [...top, [-0.49, 0.56], [-0.5 + wv, 0.78], [-0.53, 1.0], [-0.52 - wv, 1.22], [-0.45, 1.4]]; z = [...line.slice(0, 4), [-0.02, 0.44], [-0.075, 0.6], [-0.085 + wv, 0.8], [-0.11, 1.0], [-0.1 - wv, 1.2], [-0.2, 1.36], [-0.4, 1.42]]; }
    else if (h === 2) { a = [...top, [-0.49, 0.56], [-0.5, 0.74], [-0.45, 0.9], [-0.36, 0.95]]; z = [...line.slice(0, 4), [0.06, 0.5], [0.04, 0.66], [0.02, 0.8], [-0.06, 0.9], [-0.2, 0.95], [-0.34, 0.955]]; }
    else if (h === 5) { a = [...top, [-0.545, 0.52], [-0.52, 0.68], [-0.43, 0.8], [-0.32, 0.83]]; z = [...line.slice(0, 4), [0.06, 0.47], [-0.02, 0.52], [-0.09, 0.62], [-0.16, 0.74], [-0.3, 0.82]]; }
    else if (h === 3) { a = [...top, [-0.44, 0.44]]; z = [...line, ...over, [-0.24, 0.64], [-0.36, 0.56], [-0.44, 0.47]]; }
    else if (h === 4 || h === 7) { a = [...top, [-0.42, 0.55], [-0.36, 0.68]]; z = [...line, ...over, [-0.2, 0.73], [-0.33, 0.72]]; }
    else { a = [...top, [-0.42, 0.54], [-0.35, 0.68], [-0.28, 0.82]]; z = [...line, ...over, [-0.15, 0.74], [-0.24, 0.82]]; }
    H.a = even(L(a), 40); H.z = even(L(z), 40); H.on = h !== 6 || f.r[15] > 0.5; if (h === 6) H.shorn = true;
    if (h === 5) { const N = 26, c = H.a; H.lobes = []; for (let i = 1; i < N; i++) { const p = c[Math.floor((i / N) * 39)], e = H.z[Math.floor((i / N) * 39)]; const dx = p[0] - e[0], dy = p[1] - e[1], l = Math.hypot(dx, dy) || 1; H.lobes.push([p[0] - (dx / l) * 3, p[1] - (dy / l) * 3, 4 + 2.4 * f.r[i % 20]]); } }
    if (h === 3) { const hi = f.r[14] > 0.5, c = hi ? at(-0.34, 0.02) : at(-0.5, 0.42); H.knot = [c[0], c[1], S * 0.115, hi]; }
    if (h === 4) H.braid = even(L([[-0.36, 0.66], [-0.41, 0.82], [-0.4, 1.0], [-0.3, 1.16], [-0.18, 1.34], [-0.13, 1.56], [-0.14, 1.72]]), 13); if (h === 7) H.tail = [L([[-0.35, 0.62], [-0.46, 0.7], [-0.53, 0.88], [-0.54, 1.1]]), L([[-0.33, 0.7], [-0.37, 0.78], [-0.42, 0.94], [-0.53, 1.12]])];
    // beard: hairs run across, from the cheek to the free edge
    const bd = f.beard; if (bd) {
      const cheek = [[0.055, 0.56], [0.09, 0.67], [0.17, 0.755], [0.27, 0.775], [0.335, 0.745], [0.4, 0.728], [0.462, 0.74]], jw = 0.02 * j, len = [0, 0.02, 0.07, 0.3, 0.2, 0.1][bd];
      let e = bd === 1 ? [[-0.03, 0.6], [-0.02, 0.76], [0.03, 0.87], [0.15, 0.96], [0.3, 1.015], [0.42 + jw, 1.005], [0.475 + jw, 0.92]] : bd === 2 ? [[-0.035, 0.62], [-0.03, 0.8], [0.04, 0.93], [0.16, 1.04], [0.31, 1.075], [0.45 + jw, 1.03], [0.505 + jw, 0.92]] : bd === 3 ? [[-0.035, 0.62], [-0.04, 0.82], [0.03, 1.02], [0.13, 1.22], [0.27, 1.33], [0.43, 1.22], [0.525 + jw, 0.95]] : bd === 4 ? [[-0.03, 0.62], [-0.015, 0.8], [0.09, 0.94], [0.24, 1.06], [0.44, 1.24], [0.5 + jw, 1.08], [0.505 + jw, 0.92]] : [[0.2, 0.84], [0.21, 0.88], [0.24, 0.93], [0.29, 1.02], [0.4, 1.09], [0.475 + jw, 1.03], [0.5 + jw, 0.92]];
      const c2 = bd === 5 ? [[0.27, 0.83], [0.28, 0.83], [0.3, 0.83], [0.33, 0.83], [0.37, 0.835], [0.4, 0.838], [0.44, 0.852]] : cheek; G.beard = { a: even(L(c2), 34), z: even(L(e), 34), len, chinOnly: bd === 5 };
      G.mouthHole = L([[0.5, 0.772], [0.44, 0.768], [0.372, 0.788], [0.355, 0.8], [0.38, 0.815], [0.43, 0.838], [0.5, 0.84]], true); G.tash = L([[0.485 + lip, 0.752], [0.44, 0.742], [0.38, 0.765], [0.335, 0.82], [0.315, 0.87]]);
    }
    // what the head carries
    G.band = L([[0.418 - m * 0.012 * b, 0.262], [0.33, 0.245], [0.15, 0.225], [-0.08, 0.232], [-0.3, 0.27], [-0.455 - th * 0.8, 0.33]]); G.th = th; G.up = up; return G;
  }

  /* ---------------------------------------------------------------- motifs: the mark of a people, wrapped along any line */
  function motif(c, line, w, kind, step, col, lw) { // draws the pattern of the people along a band of half width w
    const n = Math.max(3, Math.round(((line.len = line.len || even(line, 2) && length(line)) / step))), p = even(line, n * 4 + 1), N = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const P = (u, v) => { const x = clamp(u * 4, 0, p.length - 1), i = Math.min(p.length - 2, Math.floor(x)), t = x - i; return [lerp(p[i][0], p[i + 1][0], t) + lerp(N[i][0], N[i + 1][0], t) * v * w, lerp(p[i][1], p[i + 1][1], t) + lerp(N[i][1], N[i + 1][1], t) * v * w]; };
    c.strokeStyle = c.fillStyle = col; c.lineWidth = lw; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); const mv = (u, v) => c.moveTo(...P(u, v)), ln = (u, v) => c.lineTo(...P(u, v)), dot = (u, v, r) => { const q = P(u, v); c.moveTo(q[0] + r, q[1]); c.arc(q[0], q[1], r, 0, 7); }; let solid = false;
    for (let i = 0; i < n; i++) switch (kind) {
      case "bands": mv(i, 0); ln(i + 0.62, 0); break; case "checks": mv(i, i % 2 ? 0.5 : -0.5); ln(i + 1, i % 2 ? 0.5 : -0.5); break; case "zigzag": mv(i, 0.65); ln(i + 0.5, -0.65); ln(i + 1, 0.65); break; case "lozenge": mv(i + 0.05, 0); ln(i + 0.5, -0.75); ln(i + 0.95, 0); ln(i + 0.5, 0.75); ln(i + 0.05, 0); break;
      case "waves": mv(i, 0.4); ln(i + 0.25, -0.35); ln(i + 0.5, -0.4); ln(i + 0.75, 0.3); ln(i + 1, 0.4); break; case "posts": mv(i + 0.5, -0.65); ln(i + 0.5, 0.65); break; case "braces": mv(i, -0.6); ln(i + 0.5, 0.6); mv(i + 0.5, 0.6); ln(i + 0.5, -0.6); break; case "dots": dot(i + 0.5, 0, w * 0.36); solid = true; break;
      case "steps": mv(i, 0.6); ln(i + 0.33, 0.6); ln(i + 0.33, 0); ln(i + 0.66, 0); ln(i + 0.66, -0.6); ln(i + 1, -0.6); break; case "scales": mv(i, -0.6); ln(i + 0.15, 0.2); ln(i + 0.5, 0.6); ln(i + 0.85, 0.2); ln(i + 1, -0.6); break; case "combs": mv(i, -0.6); ln(i + 1, -0.6); mv(i + 0.25, -0.6); ln(i + 0.25, 0.6); mv(i + 0.75, -0.6); ln(i + 0.75, 0.6); break;
      default: mv(i, -0.65); ln(i + 1, 0.65); mv(i, 0.65); ln(i + 1, -0.65);
    }
    solid ? c.fill() : c.stroke();
  }
  function length(p) { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; }

  /* ---------------------------------------------------------------- headdress: shapes over the band, in the manner of the people */
  function headdress(G, kind) { // -> {masses: [closed lines], ridges: [lines], band: line}
    const { at, L, th, f } = G, o = { masses: [], ridges: [], studs: [] }, h = Math.max(th, 0.03) + 0.02, bw = 0.036, B = G.band; o.band = B; o.bw = bw * G.S;
    const bandPt = (t) => B[Math.round(t * (B.length - 1))];
    if (kind === "cap" || kind === "tall") { const k = kind === "tall" ? 0.23 : 0.045; const m = [[0.425, 0.27], [0.38, 0.12 - k * 0.7], [0.2, -0.02 - k], [-0.06, -0.045 - k * 1.25], [-0.32, 0.03 - k * 0.7], [-0.47, 0.18 - k * 0.2], [-0.5, 0.34]]; const top = L(m); o.masses.push([...top, ...B.slice().reverse()]); for (const t of [0.25, 0.5, 0.75]) o.ridges.push(loft(even(top, 24), even(B.slice().reverse(), 24).reverse(), t)); }
    if (kind === "brim") { o.masses.push([...L([[0.4, 0.23], [0.34, 0.06], [0.12, -0.05], [-0.14, -0.05], [-0.36, 0.05], [-0.47, 0.28]]), ...B.slice().reverse()]); o.masses.push(L([[0.68, 0.315], [0.46, 0.225], [0.1, 0.185], [-0.3, 0.225], [-0.66, 0.36], [-0.44, 0.335], [0, 0.255], [0.42, 0.28]], true)); o.noBand = false; }
    if (kind === "hood") { const a = [[0.455, 0.255], [0.4, 0.09], [0.2, -0.05], [-0.06, -0.085], [-0.34, 0], [-0.53, 0.2], [-0.56, 0.46], [-0.53, 0.75], [-0.58, 1.05], [-0.72, 1.34]], z = [[0.375, 0.265], [0.3, 0.2], [0.18, 0.26], [0.09, 0.42], [0.05, 0.62], [0.02, 0.85], [0.03, 1.05], [-0.02, 1.24], [-0.2, 1.4], [-0.5, 1.5]]; const x = even(L(a), 40), y = even(L(z), 40); o.masses.push([...x, ...y.slice().reverse()]); for (const t of [0.18, 0.38, 0.6, 0.82]) o.ridges.push(loft(x, y, t)); o.hem = y; o.noBand = true; o.covers = true; }
    if (kind === "crest") { const a = L([[0.33, 0.1], [0.27, -0.07], [0.1, -0.16], [-0.14, -0.17], [-0.38, -0.08], [-0.55, 0.12], [-0.6, 0.36]]), z = L([[0.33, 0.12], [0.2, 0.005], [0, -0.04], [-0.24, -0.005], [-0.4, 0.13], [-0.47, 0.3], [-0.56, 0.4]]); o.masses.push([...a, ...z.slice().reverse()]); const x = even(z, 26), y = even(a, 26); for (let i = 1; i < 25; i++) o.ridges.push([x[i], [lerp(x[i][0], y[i][0], 0.5) + 0.6, lerp(x[i][1], y[i][1], 0.5)], y[i]]); }
    if (kind === "fan") for (let i = 0; i < 6; i++) { const b = bandPt(0.16 + i * 0.125), an = -1.05 - i * 0.27, l = G.S * (0.3 + 0.05 * Math.sin(i * 1.3 + 1)), e = [b[0] + Math.cos(an) * l, b[1] + Math.sin(an) * l], nx = -Math.sin(an) * l * 0.13, ny = Math.cos(an) * l * 0.13, mid = [lerp(b[0], e[0], 0.66), lerp(b[1], e[1], 0.66)]; o.masses.push(smooth([b, [mid[0] + nx, mid[1] + ny], e, [mid[0] - nx, mid[1] - ny]], true)); o.ridges.push([b, mid, e]); }
    if (kind === "hoop") { const c = at(-0.06, 0.16), r = G.S * 0.47, ring = []; for (let i = 0; i <= 40; i++) { const a = -0.12 - (i / 40) * 2.86; ring.push([c[0] + Math.cos(a) * r * 1.02, c[1] + Math.sin(a) * r * 0.82]); } o.ring = ring; o.ringW = G.S * 0.024; }
    return o;
  }

  /* ---------------------------------------------------------------- canvases, textures, blur */
  const doc = root.document, make = (w, h) => { const c = doc.createElement("canvas"); c.width = w; c.height = h; return c; }, pool = {};
  function pad(name, W, H) { // a reused drawing surface that is read back often, so it stays in main memory
    const p = pool[name] || (pool[name] = { c: make(4, 4) }); if (!p.g) p.g = p.c.getContext("2d", { willReadFrequently: true }); if (p.c.width !== W || p.c.height !== H) { p.c.width = W; p.c.height = H; } const g = p.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(W / FW, 0, 0, W / FW, 0, 0); return g;
  }
  const bufs = {}, buf = (k, n) => { const b = bufs[k]; return b && b.length >= n ? b : (bufs[k] = new Float32Array(n)); };
  const TN = 512; let T = null;
  function textures() { // three tiles of noise, made once: clouds, grain, cracks
    if (T) return T; const r = A.rng("portrait:tiles"), clouds = new Float32Array(TN * TN), fine = new Float32Array(TN * TN), cr = new Float32Array(TN * TN), layer = (out, cells, amp) => { const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = r() - 0.5; const s = cells / TN; for (let y = 0; y < TN; y++) { const fy = y * s, y0 = fy | 0, ty = fy - y0, uy = ty * ty * (3 - 2 * ty), a = (y0 % cells) * cells, b = ((y0 + 1) % cells) * cells; for (let x = 0; x < TN; x++) { const fx = x * s, x0 = fx | 0, tx = fx - x0, ux = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells; const p = g[a + x0] + (g[a + x1] - g[a + x0]) * ux, q = g[b + x0] + (g[b + x1] - g[b + x0]) * ux; out[y * TN + x] += amp * (p + (q - p) * uy); } } };
    for (const [c, a] of [[4, 0.9], [9, 0.7], [19, 0.5], [41, 0.34], [83, 0.22]]) layer(clouds, c, a); for (const [c, a] of [[128, 0.5], [256, 0.8], [512, 0.7]]) layer(fine, c, a);
    const N = 9, px = [], py = []; for (let i = 0; i < N * N; i++) { px.push(((i % N) + r()) / N); py.push((Math.floor(i / N) + r()) / N); }
    for (let y = 0; y < TN; y += 2) for (let x = 0; x < TN; x += 2) { const w = clouds[y * TN + x] * 0.035, w2 = clouds[((y + 97) % TN) * TN + ((x + 211) % TN)] * 0.035, u = (x / TN + w + 1) % 1, v = (y / TN + w2 + 1) % 1, cx = Math.floor(u * N), cy = Math.floor(v * N); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = ((cy + j + N) % N) * N + ((cx + i + N) % N); let dx = Math.abs(px[q] - u), dy = Math.abs(py[q] - v); if (dx > 0.5) dx = 1 - dx; if (dy > 0.5) dy = 1 - dy; const d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const e = (b - a) * N; cr[y * TN + x] = cr[y * TN + x + 1] = cr[(y + 1) * TN + x] = cr[(y + 1) * TN + x + 1] = e; }
    return (T = { clouds, fine, cr });
  }
  function blur(a, b, w, h, r) { // two box passes each way, in place; b is scratch
    r = Math.max(1, Math.round(r)); const k = 1 / (2 * r + 1);
    for (let n = 0; n < 2; n++) {
      for (let y = 0; y < h; y++) { const o = y * w; let s = a[o] * (r + 1); for (let i = 1; i <= r; i++) s += a[o + Math.min(i, w - 1)]; for (let x = 0; x < w; x++) { b[o + x] = s * k; s += a[o + (x + r + 1 < w ? x + r + 1 : w - 1)] - a[o + (x - r > 0 ? x - r : 0)]; } }
      for (let x = 0; x < w; x++) { let s = b[x] * (r + 1); for (let i = 1; i <= r; i++) s += b[Math.min(i, h - 1) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s * k; s += b[(y + r + 1 < h ? y + r + 1 : h - 1) * w + x] - b[(y - r > 0 ? y - r : 0) * w + x]; } }
    }
  }

  /* ---------------------------------------------------------------- the head as a relief: heights and what lies where */
  function relief(G, W, H, o) {
    const n = W * H, f = G.f, k = W / FW, M = pad("m", W, H), D = pad("d", W, H), Q = pad("q", W, H), r = A.rng("strands:" + f.r[0]), D1 = G.dress; for (const c of [M, D, Q]) c.globalCompositeOperation = "lighter";
    const R = "#f00", V = "#0f0", B = "#00f", hi = (a) => `rgba(255,0,0,${a})`, lo = (a) => `rgba(0,255,0,${a})`;
    // masks: M = union of all that belongs to the head, garment, neck; Q = hair, beard, headdress
    const U = pad("u", W, H); const heads = [G.head], hairM = [];
    if (G.hair.on && !D1.covers) { const h = G.hair; hairM.push([...h.a, ...h.z.slice().reverse()]); if (h.tail) hairM.push([...h.tail[0], ...h.tail[1].slice().reverse()]); }
    const disc = (c, x, y, q, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); }, all = (c, col) => { const h = G.hair; for (const p of hairM) fill(c, p, col); if (hairM.length) { if (h.lobes) for (const l of h.lobes) disc(c, l[0], l[1], l[2], col); if (h.knot) disc(c, h.knot[0], h.knot[1], h.knot[2], col); if (h.braid) h.braid.forEach((p, i) => disc(c, p[0], p[1], G.S * (0.056 - i * 0.0022), col)); } };
    if (o.body !== false) fill(M, G.body, V); fill(M, G.neck, B); fill(U, G.head, "#fff"); all(U, "#fff"); if (G.beard) fill(U, [...G.beard.a, ...G.beard.z.slice().reverse()], "#fff"); for (const m of D1.masses) fill(U, m, "#fff"); if (D1.ring) ribbon(U, D1.ring, D1.ringW, "#fff");
    M.setTransform(1, 0, 0, 1, 0, 0); M.globalCompositeOperation = "lighter"; U.globalCompositeOperation = "source-in"; U.fillStyle = R; U.fillRect(-9, -9, 999, 999); M.drawImage(U.canvas, 0, 0);
    Q.globalCompositeOperation = "source-over"; all(Q, R); if (G.beard) { fill(Q, [...G.beard.a, ...G.beard.z.slice().reverse()], V); if (!G.beard.chinOnly) { Q.globalCompositeOperation = "destination-out"; fill(Q, G.mouthHole, "#000"); Q.globalCompositeOperation = "source-over"; } ribbon(Q, G.tash, swell(G.S * 0.024, 0.2, 0.5), V); }
    if (!D1.covers || true) { Q.globalCompositeOperation = "destination-out"; if (!(f.hair === 1 || f.hair === 2) || D1.covers) fill(Q, G.ear, "#000"); Q.globalCompositeOperation = "source-over"; }
    for (const m of D1.masses) fill(Q, m, B); if (D1.ring) ribbon(Q, D1.ring, D1.ringW, B); if (D1.band && !D1.noBand && o.crown) ribbon(Q, D1.band, D1.bw, B); if (D1.hem && o.crown) ribbon(Q, D1.hem, D1.bw * 0.8, B);
    // drawn detail: red raises, green cuts
    const hides = (f.hair === 1 || f.hair === 2) && !D1.covers, cut = (p, w, a) => ribbon(D, p, swell(w), lo(a)), rise = (p, w, a) => ribbon(D, p, swell(w), hi(a)), old = f.old;
    rise(G.lid, 1.15, 0.9); cut(G.crease, 0.75, 0.75); rise(G.lower, 0.8, 0.55); cut(G.lower.map((p) => [p[0], p[1] - 1.3]), 0.5, 0.5); ribbon(D, G.iris, 0.7, lo(0.6)); cut(G.wing, 1, 0.8); ribbon(D, G.nostril, swell(1.3, 0.3, 0.4), lo(0.95)); cut(G.mouth, 1.05, 1); rise(G.lipTop, 0.9, 0.4); rise(G.lipLow, 1.2, 0.35); cut(G.fold, 0.9 + old, 0.12 + 0.6 * old); if (old > 0.25) { cut(G.jowl, 1.2, old * 0.45); cut(G.bag, 0.9, old * 0.65); for (const c of G.crow) cut(c, 0.6, old * 0.7); for (const c of G.wrinkles) cut(c, 0.7, old * 0.6); }
    for (let i = 0; i < 16; i++) { const p = G.browHair[Math.floor((i / 16) * (G.browHair.length - 1))]; D.strokeStyle = i % 2 ? hi(0.75) : lo(0.5); D.lineWidth = 0.9; D.beginPath(); D.moveTo(p[0] + 1, p[1] + 1.6); D.lineTo(p[0] - 2.6, p[1] - 1.2 + i * 0.1); D.stroke(); } ribbon(D, G.browHair, swell(1.5 + 0.7 * (1 - +f.she), 0.2, 0.5), hi(0.45));
    cut(G.sinew, 1.6, 0.25); if (f.mark === 1) { ribbon(D, G.scar, swell(0.9), lo(0.8)); ribbon(D, G.scar.map((p) => [p[0] + 1.4, p[1]]), swell(0.7), hi(0.6)); } if (f.mark === 3) disc(D, ...G.at(0.27, 0.7), 1.4, hi(0.9));
    if (!hides && !D1.covers) { fill(D, G.ear, B); rise(G.helix, 1, 0.7); cut(G.concha, 1.5, 0.9); }
    if (hairM.length) { const h = G.hair, N = h.shorn ? 0 : f.hair === 7 ? 15 : 26; if (h.style === 5) { const c = h.a, z = h.z; for (let i = 0; i < 95; i++) { const u = r(), v = Math.sqrt(r()), q = Math.floor(u * 39), x = lerp(z[q][0], c[q][0], v), y = lerp(z[q][1], c[q][1], v), s = 1.7 + r() * 1.9, a0 = r() * 7; D.lineWidth = 1; D.strokeStyle = hi(0.75); D.beginPath(); D.arc(x, y, s, a0, a0 + 4.4); D.stroke(); D.strokeStyle = lo(0.75); D.beginPath(); D.arc(x + 0.4, y + 0.6, s * 0.45, a0, a0 + 5); D.stroke(); D.beginPath(); D.arc(x, y, s + 1.1, a0 + 1, a0 + 4); D.stroke(); } }
      else for (let i = 1; i < N; i++) { const t = i / N, l = loft(h.a, h.z, clamp(t + (r() - 0.5) * 0.02)), s = Math.floor(r() * 5), e = 40 - Math.floor(r() * 6), w = f.hair === 7 ? 1.4 : 0.55 + r() * 0.6, wob = f.hair === 1 || f.hair === 2 ? 0.9 : 0.35, ph = r() * 7; const q = l.slice(s, e).map((p, j) => [p[0] + Math.sin(j * 0.55 + ph + t * 5) * wob, p[1] + Math.cos(j * 0.5 + ph) * wob * 0.6]); ribbon(D, q, swell(w, 0.15, 0.3), i % 2 ? lo(0.8) : hi(0.7)); }
      if (h.tail) for (let i = 1; i < 9; i++) ribbon(D, loft(even(h.tail[0], 16), even(h.tail[1], 16), i / 9), swell(0.8), i % 2 ? lo(0.8) : hi(0.7));
      if (h.knot) for (let i = 0; i < 7; i++) { const [x, y, q] = h.knot; D.lineWidth = 1.1; D.strokeStyle = i % 2 ? hi(0.7) : lo(0.85); D.beginPath(); D.ellipse(x, y, q * (0.95 - i * 0.02), q * (0.9 - i * 0.14), h.knot[3] ? 0.9 : 0.3, 0.3, 5.6); D.stroke(); }
      if (h.braid) h.braid.forEach((p, i) => { const q = h.braid[Math.min(i + 1, 12)], a = Math.atan2(q[1] - p[1], q[0] - p[0]), s = G.S * 0.05; for (const d of [-1, 1]) { D.lineWidth = 1.1; D.strokeStyle = lo(0.9); D.beginPath(); D.moveTo(p[0] + Math.cos(a) * s * 0.9, p[1] + Math.sin(a) * s * 0.9); D.lineTo(p[0] + Math.cos(a + d * 1.9) * s, p[1] + Math.sin(a + d * 1.9) * s); D.stroke(); } }); }
    if (G.beard) { const b = G.beard, N = b.chinOnly ? 26 : 46; for (let i = 0; i < N; i++) { const t = clamp((i + r()) / N) * 33, q = Math.floor(t), a = b.a[q], z = b.z[Math.min(33, q + 1)], s = r() * 0.5, e = 0.75 + r() * 0.27, c = (b.len * 14 + 1.5) * (r() - 0.35), p = []; for (let j = 0; j <= 8; j++) { const v = lerp(s, e, j / 8); p.push([lerp(a[0], z[0], v) + Math.sin(v * 3.1) * c, lerp(a[1], z[1], v) + Math.sin(v * 6 + i) * 0.5]); } ribbon(D, p, swell(0.5 + r() * 0.5), i % 2 ? lo(0.85) : hi(0.75)); } cut(G.mouth, 1, 0.9); cut(G.tash.map((p) => [p[0] + 0.5, p[1] + 2.6]), 0.8, 0.7); rise(G.tash, 1.4, 0.7); }
    for (const l of D1.ridges) ribbon(D, l, swell(0.9, 0.1, 0.1), lo(0.75)); if (o.crown && !D1.noBand && D1.band) { for (const s of [-1, 1]) D.strokeStyle = lo(0.9), D.lineWidth = 0.8, D.beginPath(), trace(D, off(D1.band, s * D1.bw)), D.stroke(); motif(D, D1.band, D1.bw * 0.72, o.motif, G.S * 0.085, hi(1), 1.15); } if (D1.hem && o.crown) motif(D, D1.hem, D1.bw * 0.6, o.motif, G.S * 0.09, hi(1), 1.1);
    if (o.body !== false) { const g = f.garment, S = G.S; for (let i = 0; i < 9; i++) { const a = G.collar[Math.floor(((i + 0.5) / 9) * (G.collar.length - 1))], e = G.at([-0.95, -0.75, -0.55, -0.36, -0.18, 0, 0.18, 0.36, 0.5][g % 2 ? i : 8 - i], 1.9, true); const mid = [(a[0] + e[0]) / 2 + (r() - 0.5) * 6 - 4, (a[1] + e[1]) / 2 + 5]; ribbon(D, smooth([a, mid, e]), swell(1.4 + r()), i % 2 ? lo(0.55) : hi(0.4)); } ribbon(D, G.collar, S * 0.034, hi(0.55)); motif(D, G.collar.map((p) => [p[0], p[1]]), S * 0.025, o.motif, S * 0.09, lo(1), 1.1); if (f.jewel > 2) for (let i = 0; i < 7; i++) { const p = G.collar[Math.floor((0.35 + i * 0.09) * (G.collar.length - 1))]; disc(D, p[0] + 2, p[1] + S * 0.075, S * 0.016, hi(1)); } }
    if (f.jewel % 2 && !hides && !D1.covers) { D.lineWidth = 1.3; D.strokeStyle = hi(1); D.beginPath(); D.arc(G.lobe[0], G.lobe[1] + 2.6, 2.8, 0, 7); D.stroke(); }
    const m = M.getImageData(0, 0, W, H).data, q = Q.getImageData(0, 0, W, H).data, d = D.getImageData(0, 0, W, H).data;
    // swell every mass at half size, where a wide blur costs little
    const w2 = W >> 1, h2 = H >> 1, n2 = w2 * h2, a1 = buf("a1", n2), a2 = buf("a2", n2), a3 = buf("a3", n2), a4 = buf("a4", n2), a5 = buf("a5", n2), sc = buf("sc", n); for (let y = 0, i = 0; y < h2; y++) for (let x = 0; x < w2; x++, i++) { const p = (y * 2 * W + x * 2) * 4; a1[i] = m[p] / 255; a2[i] = Math.max(m[p + 1], m[p + 2]) / 255; a3[i] = q[p] / 255; a4[i] = q[p + 1] / 255; a5[i] = q[p + 2] / 255; }
    const kk = k / 2; blur(a1, sc, w2, h2, 7.5 * kk); blur(a2, sc, w2, h2, 7 * kk); blur(a3, sc, w2, h2, 2.4 * kk); blur(a4, sc, w2, h2, 2.4 * kk); blur(a5, sc, w2, h2, 1.6 * kk);
    const Z = buf("z", n), dome = (t) => { t = 1 - clamp(t * 2 - 1); return Math.sqrt(1 - t * t); }; const h1 = buf("h1", n2), hb = buf("hb", n2), hq = buf("hq", n2);
    for (let i = 0; i < n2; i++) { h1[i] = 7 + 15 * dome(a1[i]); hb[i] = 10 * dome(a2[i]); hq[i] = 0; }
    for (const [x, y, sx, sy, amp] of G.forms) { const c = G.at(x, y), cx = c[0] * kk, cy = c[1] * kk, rx = sx * G.S * kk, ry = sy * G.S * kk; for (let yy = Math.max(0, (cy - ry * 2.6) | 0); yy < Math.min(h2, cy + ry * 2.6); yy++) for (let xx = Math.max(0, (cx - rx * 2.6) | 0); xx < Math.min(w2, cx + rx * 2.6); xx++) { const u = (xx - cx) / rx, v = (yy - cy) / ry; h1[yy * w2 + xx] += amp * Math.exp(-0.5 * (u * u + v * v)); } }
    const part = buf("part", n * 5); // skin, hair, beard, headdress, garment
    for (let y = 0, i = 0; y < H; y++) { const fy = Math.min(h2 - 1.001, y / 2), y0 = fy | 0, ty = fy - y0; for (let x = 0; x < W; x++, i++) { const fx = Math.min(w2 - 1.001, x / 2), x0 = fx | 0, tx = fx - x0, j = y0 * w2 + x0, w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty, p = i * 4, u = m[p] / 255, bo = m[p + 1] / 255, nk = m[p + 2] / 255, any = bo > nk ? bo : nk; let z = 0;
      if (any > 0) z = any * (hb[j] * w00 + hb[j + 1] * w10 + hb[j + w2] * w01 + hb[j + w2 + 1] * w11 + bo * 2.4); if (u > 0) z += u * (h1[j] * w00 + h1[j + 1] * w10 + h1[j + w2] * w01 + h1[j + w2 + 1] * w11 - z);
      const ha = q[p] / 255, be = q[p + 1] / 255, he = q[p + 2] / 255; if (ha > 0) z += ha * (1.4 + (a3[j] * w00 + a3[j + 1] * w10 + a3[j + w2] * w01 + a3[j + w2 + 1] * w11) * 2.4); if (be > 0) z += be * (0.6 + (a4[j] * w00 + a4[j + 1] * w10 + a4[j + w2] * w01 + a4[j + w2 + 1] * w11) * 2.6); if (he > 0) z += he * (1.6 + (a5[j] * w00 + a5[j + 1] * w10 + a5[j + w2] * w01 + a5[j + w2 + 1] * w11) * 2);
      z += (d[p + 2] / 255) * 2.6 + (d[p] - d[p + 1]) * (o.deep || 1) * 0.0065; Z[i] = z; const e = i * 5; part[e] = Math.max(u, nk) ; part[e + 1] = ha; part[e + 2] = be; part[e + 3] = he; part[e + 4] = bo * (1 - u); } }
    return { Z, part, W, H, k };
  }
  function off(p, d) { return p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - ((b[1] - a[1]) / l) * d, q[1] + ((b[0] - a[0]) / l) * d]; }); }
  function shade(Z, W, H, L, reach, rise) { // hollows and thrown shadow, half size: [open sky 0..1, lit 0..1]
    const w2 = W >> 1, h2 = H >> 1, n2 = w2 * h2, a = buf("oa", n2), b = buf("ob", n2), s = buf("os", n2), sc = buf("sc", W * H), k = W / FW; for (let y = 0, i = 0; y < h2; y++) for (let x = 0; x < w2; x++, i++) a[i] = b[i] = Z[y * 2 * W + x * 2];
    blur(a, sc, w2, h2, 2.6 * k); const l = Math.hypot(L[0], L[1]), dx = L[0] / l, dy = L[1] / l; for (let y = 0, i = 0; y < h2; y++) for (let x = 0; x < w2; x++, i++) { let m = 0; const z = b[i]; for (let t = 1.5; t < reach * k * 0.5; t *= 1.45) { const u = (x + dx * t) | 0, v = (y + dy * t) | 0; if (u < 0 || v < 0 || u >= w2 || v >= h2) break; const e = b[v * w2 + u] - z - (t * 2 / k) * rise; if (e > m) m = e; } s[i] = m > 2 ? 0 : 1 - m / 2; a[i] = b[i] - a[i]; }
    blur(s, sc, w2, h2, 1); return { cav: a, lit: s, w2, h2 };
  }
  A.Portrait = { _: { smooth, even, ribbon, features, sculpt, relief, shade, headdress } };
  E_MEDIA
})(typeof window !== "undefined" ? window : globalThis);
