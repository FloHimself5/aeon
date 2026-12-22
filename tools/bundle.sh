#!/bin/sh
# tools/bundle.sh [page.html] [outdir]: assembles a publishable folder (default play.html -> site/) and checks the hosting rules.
# Copies exactly the files the page loads. Publishes nothing. Ends with exit code 1 if a rule is broken.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
exec node - "$root" "${1:-play.html}" "${2:-site}" <<'JS'
const fs = require("fs"), path = require("path"), [root, page, outArg] = process.argv.slice(2), out = path.resolve(root, outArg);
const bad = [], note = [], fail = (f, t, line) => bad.push(f + (line ? ":" + line : "") + "  " + t), warn = (f, t, line) => note.push(f + (line ? ":" + line : "") + "  " + t);
if (out === root || !out.startsWith(root + path.sep)) { console.error("The output folder must lie inside the project."); process.exit(2); }
const src = path.join(root, page); if (!fs.existsSync(src)) { console.error(page + " does not exist yet."); process.exit(2); }
const html = fs.readFileSync(src, "utf8"), MB = 1024 * 1024;
const HOSTS = [/^https:\/\/cdnjs\.cloudflare\.com\//, /^https:\/\/cdn\.jsdelivr\.net\/npm\//, /^https:\/\/unpkg\.com\//, /^https:\/\/fonts\.googleapis\.com(\/|$)/, /^https:\/\/fonts\.gstatic\.com(\/|$)/];
const outside = (u) => /^(https?|wss?):|^\/\//i.test(u), inline = (u) => /^(data|blob|about|mailto|tel):|^#|^$/i.test(u);
const files = new Map(), lineOf = (s, i) => s.slice(0, i).split("\n").length;
function add(ref, base, from) { // a relative reference -> a file of the site
  const clean = decodeURI(ref.split(/[?#]/)[0]); if (!clean) return; if (clean.startsWith("/")) return fail(from, "absolute path " + ref + " (must be relative)");
  const rel = path.normalize(path.join(base, clean)); if (rel.startsWith("..")) return fail(from, "leaves the project: " + ref); if (files.has(rel)) return;
  const abs = path.join(root, rel); if (!fs.existsSync(abs)) return fail(from, "missing file " + rel); files.set(rel, abs); scan(rel, fs.readFileSync(abs));
}
function use(u, base, from) { if (inline(u)) return; if (outside(u)) { if (!HOSTS.some((h) => h.test(u))) fail(from, "outside host not allowed: " + u); return; } add(u, base, from); }
// JavaScript without comments, strings kept, same line numbers
function bare(s) { let o = "", i = 0; while (i < s.length) { const c = s[i], d = s[i + 1]; if (c === "/" && d === "/" && s[i - 1] !== ":" && s[i - 1] !== "\\") { while (i < s.length && s[i] !== "\n") i++; continue; } if (c === "/" && d === "*") { const e = s.indexOf("*/", i + 2), t = s.slice(i, e < 0 ? s.length : e + 2); o += t.replace(/[^\n]/g, ""); i += t.length; continue; } if (c === '"' || c === "'") { let j = i + 1; while (j < s.length && s[j] !== c && s[j] !== "\n") j += s[j] === "\\" ? 2 : 1; o += s.slice(i, j + 1); i = j + 1; continue; } o += c; i++; } return o; }
function script(s, f, base) {
  const t = bare(s), each = (r, fn) => { for (const m of t.matchAll(r)) fn(m, lineOf(t, m.index)); };
  each(/(?<![\w$.])(?:(?:window|self|globalThis|root)\s*\.\s*)?(alert|confirm|prompt)\s*\(/g, (m, l) => { const own = new RegExp("function\\s+" + m[1] + "\\b|\\b(?:const|let|var)\\s+" + m[1] + "\\b").test(t); (own ? warn : fail)(f, m[1] + "() is not available in the frame" + (own ? " (a function of the same name is defined here: check)" : ""), l); });
  each(/serviceWorker/g, (m, l) => fail(f, "service workers are not allowed", l)); each(/\.download\s*=|setAttribute\(\s*["']download["']/g, (m, l) => fail(f, "downloads are not allowed", l));
  each(/window\s*\.\s*print\s*\(|window\s*\.\s*open\s*\(/g, (m, l) => fail(f, m[0] + ") does not work in the frame", l)); each(/clipboard\s*\.\s*read/g, (m, l) => fail(f, "clipboard reads are refused", l));
  each(/(?<![\w$.])(?:(?:window|self|root)\s*\.\s*)?(fetch\s*\(|new\s+(?:XMLHttpRequest|WebSocket|EventSource)\b|navigator\s*\.\s*sendBeacon)\s*(["'`][^"'`]*["'`])?/g, (m, l) => { const u = m[2] && m[2].slice(1, -1); if (/^fetch/.test(m[1]) && u && !outside(u) && !/\$\{/.test(u)) return use(u, "", f); fail(f, "network call " + m[0].slice(0, 60), l); });
  each(/["'`]((?:https?|wss?):\/\/[^"'`\s]+)/g, (m, l) => { if (/^https?:\/\/www\.w3\.org\//.test(m[1])) return; if (!HOSTS.some((h) => h.test(m[1]))) fail(f, "outside address " + m[1], l); });
  each(/["'`](?:\.\/)?((?:js|css|img|assets|data)\/[\w./-]+\.\w+)(?:\?[^"'`]*)?["'`]/g, (m) => add(m[1], "", f)); // loaded later by script
  each(/["'`](play|index)\.html/g, (m, l) => (m[1] === "index" && page === "play.html" ? fail : warn)(f, "names " + m[1] + ".html, which is this page or missing in the site", l));
  each(/\b(localStorage|sessionStorage|indexedDB)\b/g, (m, l) => warn(f, m[1] + ": must sit in try/catch", l)); each(/\.innerHTML\s*=|insertAdjacentHTML|outerHTML\s*=|document\.write/g, (m, l) => warn(f, m[0] + " (markup from text?)", l));
}
function css(s, f, base) { s = s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, "")); for (const m of s.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)|@import\s+(['"])([^'"]+)\3/g)) use(m[2] || m[4], base, f + ":" + lineOf(s, m.index)); }
function scan(rel, buf) { const e = path.extname(rel); if (e === ".js" || e === ".mjs") script(buf.toString(), rel, path.dirname(rel)); else if (e === ".css") css(buf.toString(), rel, path.dirname(rel)); }
// the page
if (!/^<!DOCTYPE html>/i.test(html)) fail(page, "must begin with <!DOCTYPE html>");
const title = (/<title>([^<]*)<\/title>/i.exec(html) || [])[1]; if (!title || !title.trim()) fail(page, "no <title>");
const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]), attr = (t, a) => { const m = new RegExp("\\b" + a + "\\s*=\\s*(\"([^\"]*)\"|'([^']*)')", "i").exec(t); return m ? (m[2] !== undefined ? m[2] : m[3]) : null; };
const search = metas.find((m) => attr(m, "name") === "claude:search"); if (!search) fail(page, 'no <meta name="claude:search">'); else { const n = attr(search, "content").length; if (!n || n >= 600) fail(page, "claude:search has " + n + " characters (1 to 599 allowed)"); }
const vp = metas.find((m) => attr(m, "name") === "viewport"); if (!vp || !/width=device-width/.test(attr(vp, "content") || "")) fail(page, "no width=device-width viewport");
const plain = html.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ""));
for (const m of plain.matchAll(/<(script|link|img|source|audio|video|iframe|object|embed|a|form)\b([^>]*)>/gi)) { const tag = m[1].toLowerCase(), l = page + ":" + lineOf(plain, m.index);
  if (/\sdownload(\s|=|>|$)/.test(m[2]) && tag === "a") fail(l, "a download link"); if (["iframe", "object", "embed"].includes(tag)) fail(l, "<" + tag + "> is not for this page"); if (tag === "form" && attr(m[2], "action")) fail(l, "a form with an address");
  const u = tag === "link" ? attr(m[2], "href") : tag === "a" ? null : attr(m[2], "src"); if (u) use(u, "", l); if (tag === "a") { const h = attr(m[2], "href"); if (h && !outside(h) && !inline(h)) fail(l, "links to a page that is not in the site: " + h); }
  if (tag === "img" && u && outside(u)) fail(l, "remote images do not load: " + u); if (tag === "script" && u && outside(u) && !/\d+\.\d+\.\d+|\/r\d+\//.test(u)) warn(l, "library without a pinned version: " + u); }
for (const m of plain.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) if (!/\bsrc=/.test(m[1])) script(m[2], page + " (inline)", ""); for (const m of plain.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) css(m[1], page + " (style)", "");
for (const m of plain.matchAll(/\son\w+\s*=\s*"([^"]*)"/gi)) script(m[1], page + ":" + lineOf(plain, m.index), "");
// write
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, "index.html"), html);
for (const [rel, abs] of files) { fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true }); fs.copyFileSync(abs, path.join(out, rel)); }
let sum = 0; for (const rel of ["index.html", ...files.keys()]) { const n = fs.statSync(path.join(out, rel)).size; sum += n; if (n > 16 * MB) fail(rel, (n / MB).toFixed(1) + " MB, more than 16 MB"); console.log("  " + (n / 1024).toFixed(0).padStart(6) + " KB  " + rel); }
console.log(files.size + 1 + " files, " + (sum / 1024).toFixed(0) + " KB in " + path.relative(root, out) + "/"); const uniq = (l) => [...new Set(l)];
if (note.length) console.log("\nTo check by eye:\n  " + uniq(note).join("\n  ")); if (bad.length) { console.log("\nRules broken:\n  " + uniq(bad).join("\n  ")); process.exit(1); } console.log("\nAll hosting rules kept. Nothing was published.");
JS
