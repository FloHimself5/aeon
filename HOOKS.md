# Hooks between modules (agreed; owners of the called side keep names stable)

## Armies in js/render.js (accepted). Without AEON.Armies everything stays as it is.
1. After the setPlayer/arrow setup, once surfR, U, HEAD, scene, cityScale and techs exist:
```js
let troops = null;
if (A.Armies) try {
  troops = A.Armies.create({ THREE, uniforms: U, glsl: HEAD, palette, low,
    surface: { radius: surfR, elevation: world.elevationAt, pos, // surfR(x,y,z) -> drawn radius
      town(cell) { const c = cities.findIndex((q) => q.id !== -1 && q.cell === cell); return c < 0 ? 0 : 0.052 * (cityScale[c] || 1); } }, // siege radius, 0 = no town
    people(civ) { const c = history.civs[civ]; return c && { color: c.color, sigilSeed: c.sigilSeed, traits: c.traits, name: c.name, tech: techs[civ] || techW }; } });
  scene.add(troops.group);
} catch (e) { troops = null; if (A.Render.debug) console.error(e); }
```
   js/armies.js relies on lit(), fin(), dayAt(), behind(), sat(), h11() and the uniforms uSun uCam uTime uNear uFar uPix uDark uLife uPlayer
   tN. people() must read `history` live, because setHistory() swaps it.
2. First line of tickWar(dt), and skip the old army texture block when `troops` is set:
```js
if (troops) { troops.set(has("armies") ? history.armies(year) || [] : [], year); troops.update(paused ? 0 : dt, cam); for (const m of warMeshes) m.visible = false; }
```
   The battle loop stays, but calls
```js
troops ? troops.clash(Object.assign({ a: w.a, b: w.b, war: w.id }, b)) : pulse(b.cell, "clash", b.size || 3)
```
3. dispose(): `if (troops) troops.dispose();` before renderer.dispose().
Optional fields from Realm on each history.armies() entry (fallbacks exist): force:[{unit, share}], supply 0..1, morale 0..1, stance
'raid'|'siege'|'hold'|'peace', mode 'march'|'camp'|'line'|'siege'|'landing'|'rout'|'home'.

## Styles in js/render.js (accepted, with the condition below). Without AEON.Style everything stays as it is.
The roof is a profile of numbers, not a type: no branch per shape in the shader, and mixed styles are real in-between shapes.
1. Data texture `tStyle`, 256 x 12, RGBA float, NearestFilter. 64 people slots, 4 columns each: 0 house of the current age, 1 house of the
   next age, 2 old quarter (never newer than age 3), 3 great buildings. `AEON.Style.pack(style, age, Float32Array, slot, 64)` fills it;
   upload again only when an age or a mix has moved visibly. Rows:
   0 roof mid ring sx, sz, h, roundness | 1 upper ring sx, sz, h, overhang | 2 top ring sx, sz, pitch, eave lift | 3 sag, lean, wall taper,
   top h | 4 waist h, below, above, stilts | 5 width, length/width, height/width, extra height in the core | 6 wall rgb, share of openings |
   7 trim rgb, opening shape | 8 roof rgb, motif kind | 9 accent rgb, motif scale | 10 people rgb, glass | 11 size jitter, roof pattern,
   twist, soot. Linear RGB; sizes in house widths (render multiplies by its .006 to .008).
2. One indexed building mesh: 9 rings of 8 vertices, about 72 vertices and 134 triangles; normals from dFdx.
3. One more row in tCity = {slot A, slot B, share of B, age}. A building takes slot B if hash(seed) < share, and column 1 instead of 0 if
   hash2(seed) < fract(age). `AEON.Style.quarters({founder, owner, since, year, guests})` gives A, B and share.
4. `AEON.Style.layout(style, {seed, n, river?, dry?}) -> {houses:[{x, y, turn, rank, size, kind, lift, scale}], walls, fields}` in units of the
   town radius replaces the spiral in layout(c); kinds keep their numbers (0 house, 5 keep, 6 landmark). FOUNDER's style; rank rises
   along the plan.
5. Openings, motif and roof courses come from the position along the wall, no UVs. Stilts are a discard below the waist.
The full shader will be in test/style.html, ready to copy.
CONDITION (lead): the detailed mesh only for towns near the camera. Far towns keep a simple box-and-roof mesh (about 18 triangles) that
uses rows 2, 5, 6 and 8, so silhouette and colours still differ from orbit. No visible jump between the two. Phones may stay on the
simple mesh. The shadow pass uses the simple mesh. Target: no more than 1.5 ms per frame above today on an M1.

## Ages in js/realm.js (accepted). Without AEON.Ages Realm keeps its own simple versions. All functions pure, plain JSON state per nation.
STATE `ages = AEON.Ages.start({temper})`; a daughter nation copies the parent's. Per turn and nation `Ages.learn(ages, view, rng) -> {state,
found:[key]}`. ages.known = inventions in order; ages.tech = 0..15 with fraction and replaces history's own drift.
Order {do:'study', key} -> `Ages.study(ages, key, view) -> {state, ok, reason?}` (key null = follow habits).
Contact: `Ages.spread(ages, {known, tech, name}, how, view, rng) -> {state, found, key, text}`, how = trade|war|marriage|spy|gift|migrants, at
most about once per partner and turn; {kind:'tech'} terms use 'gift'.
Late crises: `Ages.step(ages, view, rng) -> {state, scenes, effects, links}`, Stories shape, scene ids begin with "ages:"; {do:'choose'} for
those goes to `Ages.choose(ages, sceneId, choiceId|null, view, rng) -> {state, text, effects}`.
VIEW adds: inventions, study, habit, off, options.study = Ages.options(view), force = Ages.army(view) + count, land = {coast, river, plain,
hill, mountain, forest, desert, cold} shares 0..1 of own cells, built:[{city, what}], resources incl. {key, used, traded}, sick? 0..1,
neighbours[].tech and .force as estimates.
EFFECTS `Ages.effects(view)`: fractions harvest, store, craft, trade, army, siege, wall, sea, move, supply, learning, unity, health, faith,
crowd, pay (value * (1 + e)); points per turn unrest, forest, smoke.
BATTLE `Ages.clash(a, b, ground) -> {odds that a wins, a:{power, loss}, b:{power, loss}, because:[text]}`; Realm rolls; b defends.
side = {count, force:[{unit, share}], supply, unity, morale 0..1, war 0..10, mods: Ages.effects(view)}; ground = {land:'plain'|'hill'|'mountain'|
'forest'|'marsh'|'desert'|'coast'|'sea'|'city', walls 0..1, winter}. Supply: 1 near home, falling with distance * sum(share * unit.supply) /
(1 + mods.supply + mods.move). Gold per turn = army/100 * sum(share * unit.pay) * (1 + mods.pay).
Optional order {do:'drill', arm:'foot'|'horse'|'shot'|'engine'|'sea'|'air'|null}, passed as view.drill.
`because` goes into the battle report and why(), so that a defeat can always be explained.

## Facts from js/render.js for styles (binding)
1. tCity becomes 256x5. Rows 0-2 as before; row 3 = {slot A, slot B, share of B, age}; row 4 = {near flag, camp kind, 0, 0} (render's own).
   Lookup: cs(i,r) = texture2D(tCity, vec2((i+.5)/256., (r+.5)/5.)).
2. Row 4 .x = 1 for the few towns drawn by the near layer: the simple mesh hides itself there, the detailed mesh draws only those. Both use
   iP, iC, iD, iE; width, height and roof height must come from the same lines of GLSL in both, so nothing jumps.
3. Kinds in iE.x: 0 building, 1 wonder, 2 wall, 3 wall tower, 4 pier, 5 keep, 6 landmark, 7 siege tent, 8 free. iE.y = size factor for kind 0,
   year for kind 1, length for kind 2.
4. A town grows by iD.y (rank 0..1) against the size in row 0. layout() must apply dry() to every place and depends on the founder only,
   because layouts are cached per map cell.

## Models from js/forge.js in js/render.js (accepted; render owns building and swapping). Without AEON.Forge nothing changes.
`view.placeModel({cell, recipe, style, size, civ, key?, turn?, year?}) -> id`, `view.removeModel(id)`. Render calls
`AEON.Forge.build(recipe, style, {THREE, detail})` itself: detail 0 closer than about 1.35 radii, 1 to about 2, 2 beyond; it swaps when crossing,
disposes the old geometry, and builds at most one model per frame. When a style changes visibly, it builds again.
GEOMETRY: one indexed BufferGeometry, no textures; y up, stands on y=0, centred, largest extent 1; world scale = size * .0075 (1 house, 3
landmark, 6 wonder) times the city's K. Attributes: position, normal, color vec3 (linear albedo, soft shading baked: feed to lit(color, N, up,
cloudSh(up), 1.)), aLook vec3 = (glow, shine, phase), aPivot vec4 = (pivot, kind), aAxis vec4 = (axis, speed).
SHADER: `AEON.Forge.GLSL` holds the attributes and forgeMove(q, m, uTime). Vertex:
  uniform vec3 iP; uniform vec2 iS; // scale, rotation
  vec3 q=position, m=normal; forgeMove(q,m,uTime); vec3 up=normalize(iP), e=east(up), n=cross(up,e); float c=cos(iS.y), s=sin(iS.y);
  mat3 B=mat3(e*c+n*s, up, e*s-n*c); vec3 p=iP+B*q*iS.x; vN=B*m; vPw=p; vUp=up; vCol=color; vLook=aLook; // plus the uShadow branch of bldV
Fragment: c=lit(vCol,N,vUp,cloudSh(vUp),1.); c+=vCol*vLook.x*vForgeGlow*(.35+2.2*night); c+=uSunCol*vLook.y*pow(max(0.,dot(N,H)),40.)*day;
Hide with behind(up).
LIMITS (lead): at most 6 models at detail 0 (9000 triangles each) and 40 in all, the most important ones per city first. Models stand on dry
ground in or beside their city, clear of its houses, and keep their place for good. Models of dead cities stay as ruins if ruins exist.

## js/muse.js (usable; prompts not yet tried against the live model)
play.js: `AEON.Muse.mode('off'|'sometimes'|'often')` is 'off' until the player chooses at the founding (or later in the settings). From the End turn
click call `Muse.dream({realm, tale, peril, avoid, language})`, then `Muse.invent({view, language})`; both decide themselves whether it is time and
never reject. The first call opens the consent dialog. `Muse.cancel()` when another world is loaded. `Muse.status()` -> {mode, state, reason, nextTurn}.
Stories: Muse reads tale.cast (Person + secret), tale.threads [{id, title, text, cast, done}], tale.choices [{title, text}], tale.dreams [{title,
premise}]. A beat's `after` counts turns since the previous beat (the first: since adoption). beat.needs = {people, nations, cities}: skip the beat or
end the story when one is gone. Choices carry risk 'safe'|'low'|'even'|'high'|'price'. A beat may have `if: [choiceId, ...]` (choice made in the previous
beat): Stories supports it and sets `AEON.Stories.branches = true`.
Hazards: Muse reads peril.chains [{id, kind, civ, city, text, links:[{because}]}] and peril.signs [{civ, text}].
Ages: Invention = LIST entry + look, side, because; modifier names and sizes come from numeric LIST[].gives.

## Fields of a Style (settled, binding; js/style.js)
Colours are '#rrggbb'; "colours" lists go from main to minor.
dress {hat: bare|hood|brim|crest|cap|tall|fan|hoop, cloak .3..1, cut: straight|split|wrap|cape|panels|half, shield: round|tower|oval|hexagon|
 lobed|notched, colours:[accent, trim, people]}
hull {length .7..1.5, beam .2..0.5 (share of length), prow .1..1, stern .05..0.9, oars 0..14, sail: square|lug|fan|wing|twin|leaf,
 sailWidth .5..1.2, colours:[timber, trim, people]}
banner {shape: square|swallowtail|pennon|hanging|streamer|stepped, division: bend|field|border|slant|lozenge|thirds|comb|corner, device: motif
 kind, colour, colours:[people, accent, trim]}
motif {seed, kind: bands|checks|zigzag|lozenge|waves|posts|braces|dots|steps|scales|combs|nets, scale .5..2, force .2..1}
palette [wall, roof, trim, accent, people]; wall {material, colour, trim, glass}; openings {kind: slit|square|tall|wide|arcade|round, share}
roof {shape, cover, pitch, overhang 0..0.45, pattern, colour}; pitch = roof height / house width (.1..2.4), not degrees; shapes: gable hip spire
 parapet dome hive vault shed lantern step mansard tent vale horn whale
Style.of also takes `color` (the civ's colour) and `near`: [styles of living neighbours], so that a new people chooses ways unlike theirs.
js/render.js creates the styles: once per civ at its birth in the order of civ ids, with `near` as of that year, so that replay gives the same
look. It keeps them and offers `view.style(civ)`; js/armies.js gets them through people(civ).style.

## js/letters.js (finished)
letter({seed, realm, view, report, past}): past = earlier letter objects of this game, oldest first. play.js keeps them in the save (last 80 are
enough) and passes them every time; without them openings repeat far more often. null = no letter this turn.
Kinds and fields of realm.js that readers of events rely on (keep stable): treaties come as `peace`, town growth as `city`, repelled sieges as
`war`, coups as `schism`; view.need, view.landless, view.under, view.exile, report.oldRuler; report.orders in away() reports (still to come).

## New in js/realm.js (binding for play.js, minds.js, envoy.js)
Order {do:'join', to} (ask to become part of a bigger neighbour); {do:'break'} with treaty 'vassal' ends an oath, from either side. View: lord,
vassals, options.settlers {people, grain}. options.cost.found and .war are 0: they cost people, grain and unrest, not gold; say so on the button.
`realm.check(civ, order)` tells why an order is refused. Event kinds under `peace`: vassal, tribute, union, free; under `city`: daily (weight 1).

## Releases
releases/v1 = first playable, artifact slug 709cc21d-d89d-49f0-8801-c01995169169 (private), 22 Dec 2026. Frozen: never edit. Saves made with it exist
from now on: a later version must either load them or say plainly that an old reign cannot be continued. It must never fail silently.

## Heavy commands: tools/solo.sh (binding for everybody)
The user plays on this machine. Every browser test, screenshot run and simulation over 5 seconds goes through `tools/solo.sh <command...>`: at
most 3 run at once, at low priority. For measuring times: `SLOTS=1 tools/solo.sh ...`. One browser per run, several pages in it. Close what you start.

## Building shaders of js/style.js (finished; nothing to copy)
`AEON.Style.GLSL.vertex(near)`, `.fragment(near)`, `.mesh()` -> {position, aR, index} (detailed: 72 vertices, 118 triangles). Simple mesh = render's own box and
roof with aK; shadows = vertex(false) with uShadow = 1. Expects HEAD, CLOUD, civ(), east(), cs() with 5 rows, tN, uShadow, uYear, uCity, uNear, tStyle.
New attribute in both: iS vec4 = (length, width, height, lift): [h.scale[0]*h.size, h.scale[1]*h.size, h.scale[2]*(h.kind ? h.size : 1),
h.lift*(h.kind ? h.size : 1)] for a layout house h, else 1,1,1,0. Row 4 .x of tCity may be eased 0..1 over half a second. Wiring: build() and set() in
test/style.html. The people's colour appears only in trim of great buildings, cloth and banners.

## js/forge.js finished: additions
For js/render.js: take MODEL_V and MODEL_F from test/forge.shader.js instead of the fragment lines given earlier (windows are lit at night only).
aLook.z = 2 marks roof surfaces. `Forge.library`, `Forge.SHOWS[inventionKey]` -> library key, `Forge.standIn({thing, age, seed})` at once, `imagine()` in the
background (recipe with from: 'claude' | 'library', null only when cancelled). First build of the game: granary, walls, market, harbour, temple from the library.

## js/style.js finished: decision
The detailed building mesh gets its own small instance buffer with the near towns only (+0.19 ms instead of +1.38 ms). Pass `near` to Style.of.
Later: last age too uniform (pale blue, mint), turf roofs vanish on green land, trade and marriage change styles too little to notice.

## Live armies (js/armies.js finished; for js/reign.js and js/render.js)
Entries of history.armies() may carry x (exact place on the path, fraction), men, mode, and fight {foe (civ or army), civ, men, lead -1..1, won?}. A new path
under the same id is accepted at any time. A battle lasts as long as the rules want and ends when `won` arrives. js/render.js skips troops.clash()
for battles with live: true. `troops.pick(x, y, z)` -> army id for tapping (not tested yet).

## js/ages.js finished (for later versions of js/reign.js; not in the first build)
Call learn(), spread() and step() once per 30 years of a nation's life; no menus needed. clash() also returns ifA and ifB, the reasons to show when the
attacker or the defender won. Pace: space after about 285 steps of 30 years = 8,550 years, 12 hours at 5 seconds a year: decide the pace before use.
Open: contact makes peoples too alike (64 to 80% shared side inventions), late crises hardly react to the player's answers. For js/muse.js: use Ages.BAD (more
`crowd` is good) and `age` instead of `spine` for side inventions.
