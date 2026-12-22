# python3 test/motion.patch.py [--write]   Puts the calls of js/motion.js into reign.html, css/reign.css, js/lead.js and js/render.js.
# Without --write it only checks that every place is still found exactly once. For the owners of those files; nothing is written if a place is missing.
import os, sys
d = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = {}; miss = 0
def ed(f, l):
    global miss
    p = os.path.join(d, f); s = out.get(p) or open(p).read()
    for a, b in l:
        n = s.count(a)
        if n != 1: miss += 1; print("place found", n, "times in", f, ":", a[:100]); continue
        s = s.replace(a, b)
    out[p] = s
if 'js/motion.js' not in open(d+'/reign.html').read(): ed('reign.html',[('<script src="js/world.js"></script>','<script src="js/motion.js"></script>\n<script src="js/world.js"></script>')])
ed('js/render.js',[
 # 1 pulses
 ("float R=.24*vT.y; vec3 p=normalize(up+(e*aQ.x*cos(aQ.y)","float R=.24*vT.y*(vT.w==20.?1.:mix(1.,.2,uNear)); vec3 p=normalize(up+(e*aQ.x*cos(aQ.y)"),
 ("vec3 c=k*k*i*1.4*vF; gl_FragColor=fin(c,al*vF); }`;","float nr=ty==20.?1.:mix(1.,.3,uNear)*smoothstep(0.,.05,t); vec3 c=k*k*i*1.4*vF*nr; gl_FragColor=fin(c,al*vF*nr); }`;"),
 # 2 camera
 ("const touched = () => { C.idle = 0; fly = null; };","const glide = A.Motion ? A.Motion.camera(C) : null, rest = (coast) => { if (fly && fly === glide) glide.stop(coast); fly = null; }; const touched = () => { C.idle = 0; rest(true); };"),
 ("pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); C.vlon = C.vlat = 0;","pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); rest(); C.vlon = C.vlat = 0;"),
 ("const d = clamp(o.distance || Math.min(C.dt, 1.9), DMIN, dmax()); C.vlon = C.vlat = 0; C.idle = 0;","const d = clamp(o.distance || Math.min(C.dt, 1.9), DMIN, dmax()); C.idle = 0; if (glide && !reduced) { if (fly !== glide) glide.stop(); glide.go(lon, lat, d, o.ms ? o.ms / 1000 : 0); fly = glide.busy ? glide : null; return; } C.vlon = C.vlat = 0;"),
 ("C.idle += dt; if (fly) {","C.idle += dt; if (fly && fly === glide) { if (!glide.step(dt)) { fly = null; C.idle = 0; } } else if (fly) {"),
 # 3 nobody pops
 ("for (const k in B) { const o = B[k], v = any && o.n > 0; o.g.instanceCount","for (const k in B) { const o = B[k]; if (A.Motion && o.n + (o.crew ? o.crew.count : 0)) { if (!o.crew) { o.crew = A.Motion.troupe(o.cap); o.how = { walks: /person|porter|cart|cattle|sheep/.test(k) }; } o.n = o.crew.settle(o.b, o.n, o.cap, dt, o.how); } const v = o.n > 0; o.g.instanceCount"),
 ("w.on += ((w.seen === seen ? 1 : 0) - w.on) * qf; if (w.seen !== seen && w.on < 0.03) { list.delete(id); continue; }","if (A.Motion) { w.on += (1 - w.on) * qf; if (w.seen === seen) w.gone = 0; else if ((w.gone = (w.gone || 0) + dt) > 0.45 || builtNow.some((b) => b.cell === w.cell && (b.what === w.what || b.what === w.kind))) { list.delete(id); continue; } } else { w.on += ((w.seen === seen ? 1 : 0) - w.on) * qf; if (w.seen !== seen && w.on < 0.03) { list.delete(id); continue; } }"),
])
ed('js/lead.js',[
 ('const dt = Math.min(0.05, raw); clock += dt; if (!view) return;','const dt = Math.min(0.05, raw); clock += dt; if (A.Motion) A.Motion.frame(dt, S.rate); if (!view) return;'),
 ('const info = fill(t, l), b = $("choices"); b.hidden = true; void b.offsetWidth; b.hidden = false; S.box = null; seat();','const info = fill(t, l), b = $("choices"); b.hidden = false; S.box = null; seat(); A.Motion.show(b, { x: S.box && S.box.left ? 14 : -14 });'),
 ('S.target = null; S.opts = []; $("choices").hidden = true;','S.target = null; S.opts = []; A.Motion.hide($("choices"));'),
 ('if (shown[k] === key) continue; const old = shown[k]; shown[k] = key; b.className','if (!b.firstChild) { b.append(el("small", "", STAT[k]), el("b", "")); b.insertAdjacentHTML("beforeend", svg("M5 12h14")); } A.Motion.count(b.children[1], +s[k] || 0, WORDS[k]); if (shown[k] === key) continue; const old = shown[k]; shown[k] = key; b.className'),
 ('b.replaceChildren(el("small", "", STAT[k]), el("b", "", v)); b.insertAdjacentHTML("beforeend", svg(d > 0 ? "M5 15l7-8 7 8" : d < 0 ? "M5 9l7 8 7-8" : "M5 12h14"));','b.querySelector("path").setAttribute("d", d > 0 ? "M5 15l7-8 7 8" : d < 0 ? "M5 9l7 8 7-8" : "M5 12h14");'),
 ('  function tally() {','  const WORDS = { people: short, gold: short, food: stock, loyalty: (v) => String(Math.round(v)) };\n  function tally() {'),
 ('s.e.style.transform = "translate(" + z[0].toFixed(1) + "px," + z[1].toFixed(1) + "px)"; } s.e.classList.toggle("on", on);','A.Motion.seat(s, z[0], z[1], p.x, p.y, !s.on1); s.e.style.transform = "translate(" + s.sx.toFixed(1) + "px," + s.sy.toFixed(1) + "px)"; } s.on1 = on; s.e.classList.toggle("on", on);'),
 ('S.name = name; $("naming").hidden = true;','S.name = name; A.Motion.hide($("naming"));'),
])
ed('css/reign.css',[
 ('animation:open .22s cubic-bezier(.2,.9,.3,1);transform-origin:0 50%}@keyframes open{from{opacity:0;scale:.92}}','transform-origin:0 50%}'),
 ('pointer-events:none;transition:opacity .8s;text-shadow:var(--halo)}','pointer-events:none;transition:opacity .8s,visibility 0s;text-shadow:var(--halo)}'),
 ('#opening{opacity:0;visibility:hidden}','#opening{opacity:0;visibility:hidden;transition:opacity .5s,visibility 0s .5s}#time,#stats{animation:rise .7s ease-out}'),
])
print("missing places:", miss)
if "--write" in sys.argv and not miss:
    for p, s in out.items(): open(p, "w").write(s)
    print("written:", ", ".join(os.path.relpath(p, d) for p in out))
