// node test/muse.page.js out.html : test/muse.live.html with its scripts inside, one file to publish as an artifact that declares {sample: {}}.
const fs = require("fs"), path = require("path"), out = process.argv[2]; if (!out) { console.error("Name the file to write."); process.exit(2); }
const page = fs.readFileSync(path.join(__dirname, "muse.live.html"), "utf8").replace(/<script src="([^"]+)"><\/script>/g, (m, src) => "<script>\n" + fs.readFileSync(path.join(__dirname, src), "utf8").replace(/<\/(script)/gi, "<\\/$1") + "</script>");
fs.writeFileSync(out, page); console.log(out + ": " + Math.round(page.length / 1024) + " KB");
