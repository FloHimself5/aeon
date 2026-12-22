// Writes a contact sheet of 40 sigils as HTML: node test/culture.sheet.js out.html
const path = require("path"), js = path.join(__dirname, "..", "js");
require(path.join(js, "common.js")); require(path.join(js, "culture.js"));
const C = globalThis.AEON.Culture, cols = "#c8553d #3d7ea6 #588157 #d4a017 #7b4b94 #2a9d8f #b56576 #8d6b48 #4a5fc1 #a3b18a".split(" ");
let h = '<body style="margin:16px;background:#14161c;display:grid;grid-template-columns:repeat(8,1fr);gap:14px;width:1240px">';
for (let i = 0; i < 40; i++) { const s = C.sigil((process.argv[3] || "s") + i, cols[i % 10]); h += '<div style="display:flex;align-items:end;gap:6px"><div style="width:108px">' + s + '</div><div style="width:24px">' + s + "</div></div>"; }
require("fs").writeFileSync(process.argv[2], h);
