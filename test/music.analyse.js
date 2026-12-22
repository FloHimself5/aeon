// node test/music.analyse.js file.wav... : levels, stereo, and click hunting on the float WAVs from music.render.js
// A click is a burst above 7 kHz lasting about a millisecond that stands far above both its own surroundings and an audible floor.
const fs = require("fs");
process.argv.slice(2).forEach((f) => {
  const b = fs.readFileSync(f), sr = b.readUInt32LE(24), d = new Float32Array(b.buffer.slice(b.byteOffset + 58, b.byteOffset + b.length)), n = d.length / 2;
  let pk = 0, e = 0, lr = 0, l2 = 0, r2 = 0, bad = 0, jump = 0, dc = 0; const hp = new Float32Array(n), w = 2 * Math.PI * 7000 / sr, al = Math.sin(w) / 1.414, c = Math.cos(w), a0 = 1 + al;
  for (let i = 0; i < n; i++) { const l = d[2 * i], r = d[2 * i + 1]; if (!isFinite(l + r)) bad++; pk = Math.max(pk, Math.abs(l), Math.abs(r)); e += (l * l + r * r) / 2; lr += l * r; l2 += l * l; r2 += r * r; dc += l; if (i) jump = Math.max(jump, Math.abs(l - d[2 * i - 2])); hp[i] = (l + r) / 2; }
  for (let pass = 0; pass < 2; pass++) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const x = hp[i], y = ((1 + c) / 2 * x - (1 + c) * x1 + (1 + c) / 2 * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; hp[i] = y; } }
  const B = Math.floor(sr / 1000), m = Math.floor(n / B), p = new Float32Array(m), clicks = [];
  for (let k = 0; k < m; k++) for (let i = k * B; i < (k + 1) * B; i++) p[k] = Math.max(p[k], Math.abs(hp[i]));
  for (let k = 30; k < m - 30; k++) { const near = Array.from(p.subarray(k - 30, k + 31)).sort((x, y) => x - y)[30]; if (p[k] > 0.0012 && p[k] > 12 * near && p[k] >= Math.max(p[k - 1], p[k + 1])) clicks.push([(k / 1000).toFixed(2), p[k]]); }
  const db = (x) => (20 * Math.log10(x + 1e-12)).toFixed(1);
  console.log(f.split("/").pop().padEnd(32), "peak", db(pk), "rms", db(Math.sqrt(e / n)), "corr", (lr / Math.sqrt(l2 * r2)).toFixed(2), "dc", (dc / n).toExponential(0), "jump", jump.toFixed(3), bad ? "NaN " + bad : "", "clicks", clicks.length, clicks.sort((x, y) => y[1] - x[1]).slice(0, 3).map((x) => x[0] + "s " + db(x[1])).join(", "));
});
