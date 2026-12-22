// Loads common + world + culture (real files when present, stubs otherwise or with STUBS=1) + history.
const fs = require("fs"), path = require("path"), js = (f) => path.join(__dirname, "..", "js", f);
require(js("common.js")); const real = [];
if (!process.env.STUBS) for (const f of ["world", "culture"]) if (fs.existsSync(js(f + ".js"))) { try { require(js(f + ".js")); if (globalThis.AEON[f === "world" ? "World" : "Culture"]) real.push(f); } catch (e) { console.log("cannot load " + f + ".js: " + e.message); } }
require("./history.stubs.js"); require(js("history.js"));
module.exports = { A: globalThis.AEON, real };
