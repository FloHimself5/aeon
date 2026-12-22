// node test/forge.live.build.js out.html: the live test page as one file, with the project's scripts inside. Publishes nothing.
const fs = require("fs"), path = require("path"), out = process.argv[2]; if (!out) { console.error("Where to? node test/forge.live.build.js out.html"); process.exit(2); }
const html = fs.readFileSync(path.join(__dirname, "forge.live.html"), "utf8").replace(/<script src="(?!https:)([^"]+)"><\/script>/g, (m, f) => "<script>\n" + fs.readFileSync(path.join(__dirname, f), "utf8").replace(/<\/script/gi, "<\\/script") + "\n</script>");
fs.writeFileSync(out, html); console.log(out + ", " + Math.round(html.length / 1024) + " KB");
