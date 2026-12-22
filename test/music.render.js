// node test/music.render.js OUTDIR [query] : renders test/music.html in headless Chrome, collects WAVs, cleans up after itself.
const http = require("http"), fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const root = path.join(__dirname, ".."), out = path.resolve(process.argv[2]), query = process.argv[3] || "full=1&seeds=ember";
const profile = path.join(out, "chrome-profile"); fs.mkdirSync(profile, { recursive: true });
let chrome; const quit = (code) => { srv.close(); srv.closeAllConnections(); if (chrome) chrome.kill(); setTimeout(() => process.exit(code), 600); };
const FILES = { "/test/music.html": "text/html", "/js/common.js": "text/javascript", "/js/music.js": "text/javascript" };
const srv = http.createServer((q, s) => {
  const u = q.url.split("?")[0];
  if (q.method === "POST" && u.startsWith("/out/")) {
    const parts = []; q.on("data", (d) => parts.push(d)); q.on("end", () => { s.end("ok"); const f = path.basename(u); if (f === "done") return quit(0); fs.writeFileSync(path.join(out, f), Buffer.concat(parts)); if (f === "report.json") console.log(Buffer.concat(parts).toString()); });
  } else if (FILES[u]) { s.setHeader("content-type", FILES[u]); s.end(fs.readFileSync(path.join(root, u))); } else { s.statusCode = 404; s.end(); }
}).listen(0, "127.0.0.1", () => {
  chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--user-data-dir=" + profile, "--no-first-run", "--mute-audio", "--autoplay-policy=no-user-gesture-required", `http://127.0.0.1:${srv.address().port}/test/music.html?auto=1&${query}`], { stdio: "ignore" });
});
setTimeout(() => { console.log("timed out"); quit(1); }, 400000);
