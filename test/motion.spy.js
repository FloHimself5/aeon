// Injected by test/motion.record.mjs before anything else: a clock that only moves when asked (page, rAF, timers, CSS transitions and Web Animations),
// and a probe that follows every drawn figure, every panel and the camera from frame to frame. window.SPY = {step(ms), probe(), tap, drag...}.
(() => {
  "use strict";
  let T = 1000, id = 1, raf = [], timers = []; const D0 = 1.7e12; let seed = 12345;
  performance.now = () => T; Date.now = () => D0 + T; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  window.requestAnimationFrame = (f) => { raf.push([id, f]); return id++; }; window.cancelAnimationFrame = (i) => { raf = raf.filter((q) => q[0] !== i); };
  window.setTimeout = (f, ms, ...a) => { timers.push({ id, at: T + (+ms || 0), f, a }); return id++; }; window.setInterval = (f, ms, ...a) => { timers.push({ id, at: T + (+ms || 0), f, a, ev: Math.max(4, +ms || 4) }); return id++; };
  window.clearTimeout = window.clearInterval = (i) => { timers = timers.filter((q) => q.id !== i); };
  const scenes = new Set(); let hooked = false; const hook = () => { const O = window.THREE && window.THREE.Object3D; if (!O || hooked) return; hooked = true; const add = O.prototype.add; O.prototype.add = function (...k) { if (this.type === "Scene") scenes.add(this); return add.apply(this, k); }; };
  const seenAnim = new WeakSet(); let cssOn = true;
  function css(dt) { for (const a of document.getAnimations()) { if (!seenAnim.has(a)) { seenAnim.add(a); a.pause(); a.currentTime = 0; continue; } const end = a.effect ? a.effect.getComputedTiming().endTime : 0, t = (+a.currentTime || 0) + dt; if (t >= end) a.finish(); else a.currentTime = t; } }
  function step(ms) { hook(); T += ms; let g = 0; for (;;) { timers.sort((a, b) => a.at - b.at || a.id - b.id); const q = timers[0]; if (!q || q.at > T || g++ > 500) break; timers.shift(); if (q.ev) { q.at += q.ev; timers.push(q); } typeof q.f === "function" && q.f(...q.a); } const l = raf; raf = []; for (const q of l) q[1](T); css(ms); }
  const alpha = (e) => { let o = 1; for (let q = e; q && q.nodeType === 1; q = q.parentElement) { const s = getComputedStyle(q); if (s.display === "none" || s.visibility === "hidden") return 0; o *= +s.opacity; } return o; };
  const ids = new WeakMap(); let nid = 0; const idOf = (e) => { if (!ids.has(e)) ids.set(e, ++nid); return ids.get(e); };
  const SEL = { choices: "#choices", said: ".said", ask: ".ask:not(.weighty)", plea: ".plea", answers: ".answers", name: ".name", hush: "#hush", hint: "#hint", foot: "#foot", opening: "#opening", naming: "#naming", stats: "#stats", time: "#time", end: "#end" };
  const R = (v, k) => Math.round(v * k) / k;
  function probe(figs) {
    const o = { t: T, ui: [], num: [...document.querySelectorAll(".stat b")].map((b) => b.textContent), year: (document.getElementById("year") || {}).textContent }, L = window.AEON && AEON.Lead, v = L && L.view;
    for (const k in SEL) for (const e of document.querySelectorAll(SEL[k])) { const r = e.getBoundingClientRect(), a = alpha(e); o.ui.push([k + "#" + idOf(e), R(r.x, 10), R(r.y, 10), R(r.width, 10), R(r.height, 10), R(a, 1000), a ? e.textContent.slice(0, 40) : ""]); }
    if (v && v._dbg) { const C = v._dbg.C; o.cam = [C.lon, C.lat, C.d]; o.rate = L.S.rate; if (figs) o.figs = figures(v); }
    return o;
  }
  function figures(v) {
    const U = v._dbg.U, cam = U.uCam.value, pix = U.uPix.value * (v._dbg.counts().dpr || 1), out = [], kinds = v._dbg.kinds(), by = new Map(); for (const k in kinds) by.set(kinds[k].g.attributes.position, k);
    const px = (x, y, z) => 1 / Math.max(1e-6, Math.hypot(x - cam.x, y - cam.y, z - cam.z) * pix), front = (x, y, z) => x * cam.x + y * cam.y + z * cam.z > x * x + y * y + z * z;
    const seen = new Set(); for (const s of scenes) s.traverse((m) => {
      const g = m.geometry, a = g && g.attributes; if (!a || !m.visible) return;
      if (a.iP && a.iQ && a.iD && a.iE && g.instanceCount !== Infinity && !seen.has(g)) { seen.add(g); const name = by.get(a.position); if (!name) return; const P = a.iP.array, D = a.iD.array, E = a.iE.array, n = Math.min(g.instanceCount, P.length / 3), c = {}; if (kinds[name] && kinds[name].g === g) return;
        for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (!front(x, y, z)) continue; const q = px(x, y, z), k0 = name + ":" + D[4 * i + 2].toFixed(5) + ":" + E[4 * i], j = (c[k0] = (c[k0] || 0) + 1); out.push([k0 + ":" + j, R(x, 1e6), R(y, 1e6), R(z, 1e6), R(D[4 * i] * q, 100), R(E[4 * i + 3], 1000), R(q, 1)]); } }
      const u = m.material && m.material.uniforms, t = u && (u.tFig || u.tF); if (t && t.value && t.value.image && !seen.has(t.value)) { seen.add(t.value); const F = t.value.image.data; for (let i = 0; i < F.length / 16; i++) { if (!(F[16 * i + 3] > 0)) continue; const x = F[16 * i], y = F[16 * i + 1], z = F[16 * i + 2]; if (!front(x, y, z)) continue; const q = px(x, y, z); out.push(["army:" + i, R(x, 1e6), R(y, 1e6), R(z, 1e6), R(F[16 * i + 3] * q, 100), 0, R(q, 1)]); } }
    }); return out;
  }
  const at = (x, y) => document.elementFromPoint(x, y) || document.body, ev = (e, type, x, y, b) => e.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", button: type === "pointermove" ? -1 : 0, buttons: b, isPrimary: true })); let grip = null;
  const hand = { down(x, y) { grip = at(x, y); ev(grip, "pointerdown", x, y, 1); }, move(x, y) { ev(grip || at(x, y), "pointermove", x, y, grip ? 1 : 0); }, up(x, y) { ev(grip || at(x, y), "pointerup", x, y, 0); const e = at(x, y); if (e === grip && e.closest) { const b = e.closest("button"); if (b) b.click(); } grip = null; }, wheel(x, y, d) { at(x, y).dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: d })); } };
  window.SPY = { step, probe, hand, get T() { return T; }, run(n, ms, figs) { const o = []; for (let i = 0; i < n; i++) { step(ms); o.push(probe(figs)); } return o; } };
})();
