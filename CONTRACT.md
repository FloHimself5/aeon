# Aeon: a tiny planet with 10,000 years of history

A viewer types a seed word. A planet grows; peoples settle it, speak invented languages, found cities,
trade, fight, write myths and collapse. The viewer spins the globe, scrubs or plays time (year 0..10000),
follows a chronicle, inspects any place or people, and hears music that follows the age. Same word, same world.

Feel: a treasured antique orrery crossed with a nature documentary. Wonder first. Not a strategy-game HUD.

## Technical rules (all modules)
- Plain browser scripts, no build, no ES modules, no npm. Each file is an IIFE that adds to the global `AEON`
  (`window` in browsers, `globalThis` in node). Copy the wrapper in js/common.js.
- common/world/history/culture must run in node with no DOM. Only render, music and app touch the browser.
- Deterministic: all randomness through `AEON.rng(seed + ":purpose")`. Never Math.random or Date in
  world/history/culture. Each function makes its own stream, so call order never changes results.
- External: only three.js r128 UMD, https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js, and Google Fonts.
  No remote images, textures, sounds or fetches: everything is procedural. No alert/prompt/confirm, no downloads.
- It will run in a sandboxed iframe: wrap any storage in try/catch; audio starts only from a click.
- Budget on an M1 laptop: World.create < 1.5 s, History.create < 2.5 s, 60 fps rendering, usable on a phone.
- Edit ONLY the files you own, plus your own files under test/. Others are being written in parallel.
  If another module is missing, test against a small stub you write in test/. Report contract problems; do not
  change this file.

## World: js/world.js
`AEON.World.create(seed: string) -> world`
- `seed`, `n` = 10242 (icosphere, 5 subdivisions), `pos` Float32Array(3n) unit vectors, y is north
- `nbr` Int32Array(6n), padded with -1 (12 cells have 5 neighbours)
- `elev` Float32Array(n): -1..1, sea level 0; `temp` 0..1; `moist` 0..1; `river` 0..1 (flow strength, 0 on sea)
- `biome` Uint8Array(n), index into `AEON.World.BIOMES` = [{id,name,color:'#rrggbb'}], in this order:
  deep ocean, shallow sea, ice, tundra, boreal forest, temperate forest, grassland, desert, savanna, rainforest, mountain, wetland
- `fertility` Float32Array(n) 0..1, 0 on sea
- `riverPaths`: array of arrays of cell indices, source to mouth (the most notable, max 120)
- `elevationAt(x,y,z) -> number`: continuous, same scale as elev, for finer meshes; elev[i] ~= elevationAt(pos[i])
- `nearestCell(x,y,z) -> i` fast
- `regions`: [{id, kind:'continent'|'island'|'ocean'|'range'|'desert', cells:Int32Array, center:cell}]
Land should be 25-45% of cells, in several interesting landmasses.

## Culture: js/culture.js
`AEON.Culture.createLanguage(seed, parent?) -> lang` (parent gives a daughter language by regular sound change)
- `lang.name`, `lang.word(meaning) -> string` (stable per meaning), `lang.placeName(key, hint?)`, `lang.personName(key)`,
  `lang.peopleName(key)`, `lang.phonology` (short human-readable description)
- hint for places: 'river'|'coast'|'mountain'|'forest'|'desert'|'plain'|'ocean'|'range'|'continent'|'island'
`AEON.Culture.sigil(seed, color) -> string` SVG markup, viewBox 0 0 64 64, abstract heraldic mark
`AEON.Culture.myth(ctx) -> {title, text}`: ctx = {seed, lang, people, biomeName, coastal, year, traits}
`AEON.Culture.describe(event, ctx) -> {title, text}`: ctx = {civ, other, city, lang, otherLang, year, seed};
  any ctx field but year and seed may be undefined. 1-3 sentences of prose, varied, dry wit and pathos welcome.
Prose never contains HTML. No real peoples, places, religions or slurs; check invented words against an ugly-word list.

## History: js/history.js
`AEON.History.create(world, seed) -> history`. Uses AEON.Culture for names and languages.
- `years` = 10000, `step` = 10
- `civs`: [{id, name, color:'#rrggbb', lang, parent: id|null, born, died: year|null, capital: cell, traits:
  {warlike, seafaring, devout, inventive, mercantile} each 0..1, sigilSeed, myth:{title,text}}]. 18-40 in all, usually 3-9 alive.
- `cities`: [{id, civ (founder), name, cell, founded, died: year|null, peak}] (60-220)
- `events`, sorted by year: [{id, year, type, civ, other?, city?, cell?, weight 1..5, title, text}] (250-700). types:
  birth, city, war, conquest, peace, plague, famine, discovery, wonder, voyage, schism, golden, collapse, prophet, disaster, trade
- `discoveries`: [{year, civ, name, key}] keys in rough order: fire, farming, bronze, writing, sail, iron, philosophy, print, steam, electricity, flight, space
- `ownerAt(year, out?: Int16Array(n)) -> Int16Array`: civ id per cell, -1 for none. Fast in any order (keyframes + deltas)
- `cityPop(cityId, year) -> number`; `civStats(civId, year) -> {cells, pop, cities, owner-independent tech 0..11}`
- `worldPop(year)`, `era(year) -> {name, mood:'dawn'|'growth'|'golden'|'strife'|'dark'|'industrial'|'stellar', tension 0..1, tech 0..11}`
- `routes(year) -> [{a: cityId, b: cityId, kind:'land'|'sea'}]` (max 60)
The arc must read as a story: rises, falls, successor states, one or two near-total dark ages, and a different ending per
seed (reaches space, quiet garden, empty ruins, one great city, and so on): `history.ending = {kind, title, text}`.

## Render: js/render.js
`AEON.Render.create(canvas, world, history) -> view`
- `setYear(y)` (called every frame while playing; must be cheap), `setMode('living'|'peoples'|'climate')`
- `flyTo(cell, opts?:{distance,ms})`, `select({type:'civ'|'city'|'cell', id}|null)`, `resize()`, `dispose()`
- `on('pick', cb({cell, city: id|null, civ: id|null}))`, `on('hover', cb(same|null, x, y))`
- `project(cell) -> {x, y, visible}` in CSS pixels, for labels; `on('frame', cb(dt))`; `pulse(cell, type)` for an event effect
- `setPaused(bool)`, `reducedMotion` honoured

## Music: js/music.js
`AEON.Music.create(seed) -> music`: `start()`, `stop()`, `setVolume(0..1)`, `setState({mood, tension, tech, pop01, year})`
(called often; glide, never click), `cue(eventType, weight)` for a short musical gesture, `setLanguageSeed(seed)` shifts the motif.

## App: index.html, css/app.css, js/app.js
Loads three, common, world, culture, history, render, music, app, in that order. Owns all interface and state.

## Addendum: a civilisation you can watch (added by the lead; binding)
The user wants a civilisation sim: cities that visibly grow, wars that visibly break out. History supplies the facts,
Render shows them on the globe, App paces playback so they can be seen. All existing API stays unchanged.

### History adds (cheap to call every frame, same determinism rules)
- `wars`: [{id, a, b, start, end, winner: civId|null, name, eventId, battles:[{year, cell, winner: civId|null, size 1..5,
  city: id|null}]}], sorted by start. a is the attacker. A war lasts 10-80 years, with 2-8 battles spread over it.
- `warsAt(year) -> [war]`
- `front(warId, year) -> Int32Array` cells on both sides of the contested border, or along the coast for a sea war
- `armies(year) -> [{id, war, civ, from: cell, to: cell, t: 0..1, size 1..5, kind:'land'|'sea', path: Int32Array}]`, max 40.
  Smooth for fractional years. Armies set out from cities and arrive at battle cells in the battle's year.
- `cityState(cityId, year) -> {pop, tier 0..5, owner: civId|null, state:'unfounded'|'growing'|'stable'|'shrinking'|
  'besieged'|'burning'|'ruined', walls: bool, wonder: bool, capital: bool, port: bool}`
  tier: 0 camp, 1 village, 2 town, 3 city, 4 great city, 5 metropolis
- Territory follows the war: land changes hands around battles during the war, not all at once at its end.

### Render adds
- Cities by `cityState`: each tier visibly larger and different in shape, buildings rising one by one, fields and roads
  around them, walls, harbours, wonders as landmarks; architecture changing with tech; siege rings, smoke, fire, ruins.
- Wars: marching columns and fleets with banners in civ colours, clashes at battles, a smouldering front, borders that push.
- `setTimeRate(yearsPerSecond)`: so effects last a readable time on screen at any playback speed.
- `focusWar(warId|null)`: frames the front and highlights both sides.

### App adds
- Playback paced for watching: a default near 8 years/s, slowing by itself for wars and turning points, speeding through quiet.
- Wars in the interface: who fights whom, both sigils, battles so far, and "Watch this war"; followed cities with growth.

## Addendum 2: nudges (added by the lead; binding)
The user types what should happen ("a plague hits the largest empire"). js/nudge.js (owned by the lead) turns the text into
nudges with Claude, or with a keyword parser when Claude is unavailable. History replays with them, Render carries on.

A nudge: {year, type, civ?, other?, city?, cell?, key?, trait?, delta?, kind?, strength 1..3, years?, text}. Types:
war (civ attacks other) | peace (civ, other) | alliance (civ, other) | unite (civ absorbs other peacefully) | schism (civ) |
revolt (city) | golden (civ) | decline (civ) | plague (city or civ) | famine (civ) | bounty (civ) | disaster (cell, kind:
eruption|quake|flood|comet) | climate (kind: warmer|colder|wetter|drier) | discovery (civ, key from discoveries) |
prophet (civ) | trait (civ, trait, delta -1..1) | grow (city) | raze (city) | wonder (city) | found (civ, cell) |
voyage (civ, cell) | birth (cell)

### History
- `AEON.History.create(world, seed, nudges = []) -> history`. Deterministic for (seed, nudges). Everything before the first
  nudge's year is IDENTICAL to the history without it: events (ids, texts), ownership, cities, wars finished by then. After it,
  the simulation runs on for real, so consequences are not scripted. A nudge must show within 0-20 years.
- `history.nudges`: the input plus {applied: bool, reason?: short plain text, eventId?}. Impossible nudges are skipped with a
  reason ("The Banuruk have no ships yet"), never thrown. Resulting events carry `nudge: index`.
### Render
- `setHistory(history)`: swap the history without rebuilding terrain, camera or clouds, and without a visible cut. dispose() not needed.
### Nudge: js/nudge.js (lead)
- `AEON.Nudge.ask(text, world, history, year) -> Promise<{nudges, reply, source:'claude'|'words'}>`; reply is one line to show.
### App
- A prompt field replaces the example words. The world's name moves to a small "New world" control. Nudges are listed and can be undone.
