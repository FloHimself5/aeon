# Aeon, the ruler game: contract (binding; owned by the lead)

The player founds one people and rules it as a dynasty. Every other nation runs on its own mind under the same rules.
Read CONTRACT.md first: its technical rules still hold (plain scripts, no build, deterministic logic, node-testable logic,
own files only, 60 fps, no remote assets, no HTML from text). Look: warm, natural, oil-lamp and brass. User's choices:
found your own people (place, name, temperament) | honest difficulty: fair rivals, you can lose everything | buttons for
the basics, typing for the rest | while away: one turn per real day, at most 3, led by a regent, then the world waits.

One turn = 30 years = 3 ticks of the existing simulation. Order -> 30 years play out on the globe -> report -> next order.
Every turn, from the first one on, must offer a real decision. First contact with a rival by about turn 4.
Never: hidden bonuses for rivals, scripted fates (no planned dark ages or endings in game mode), unexplained losses.

## js/realm.js  (sim agent) — the rules
`AEON.Realm.sites(world, seed) -> [{cell, title, text, food, water, safety, trade}]` 8-12 good places (scores 0..1)
`AEON.Realm.canFound(world, cell) -> {ok, reason?}`
`AEON.Realm.create(world, seed, setup, log = []) -> realm`; setup = {cell, name, temper: 'warlike'|'seafaring'|'devout'|
'inventive'|'mercantile', color?, house?}. log = [{turn, orders}]: creating with a log replays it to the same state.
- `realm.now` (year), `turn`, `player` (civ id), `over`: null | {kind, title, text}
- `realm.history`: the full history API of CONTRACT.md for years 0..now, so Render and the timeline work unchanged.
  It grows in place; the past never changes. Queries beyond now clamp to now.
- `realm.view(civ) -> View`: everything that nation can know (no peeking: others' numbers are estimates, with `sure` 0..1)
- `realm.submit(orders) -> [{order, ok, reason?}]` checks and keeps the player's orders for this turn (replaces earlier ones)
- `realm.advance() -> Report`: all nations decide (rivals through AEON.Minds), then 3 ticks run
- `realm.why(eventId) -> [{year, text, eventId?}]` causes, nearest first, up to 6 steps, only true links
- `realm.save() -> {v, seed, setup, log}` small JSON; `AEON.Realm.load(world, save)`; `realm.fork()` for tests
- `realm.away(turns, standing) -> [Report]`: turns led by the regent (AEON.Minds.regent)
Target: advance < 60 ms, load of 100 turns < 1.5 s, save < 100 KB after 300 turns.

View = {civ, name, year, turn, ruler, heirs, people, grain, gold, jobs:{farm,craft,army,mind,faith} (tenths, sum 10),
 harvest (last), army, unrest 0..100, unity 0..1, tech, learning 0..1, nextDiscovery, climate:{now, trend}, laws:[key],
 resources:[{key, cell, used}] (copper, iron, horses, salt, timber, stone, coal), faith:{name, spread},
 classes:{land, craft, court, poor} each {share, mood -1..1}, cities:[{id,name,pop,state,tier}], building:[...],
 neighbours:[{civ,name,ruler,trust 0..100,fear 0..100,people,army,sure,border,war:null|warId,treaties:[key],kin,
 grievances:[{text,year,weight}],kindness:[...]}], offers:[Offer], options:{found:[cell],targets:[{civ,city,odds:'poor'|
 'even'|'good',supply:'short'|'fair'|'far'}],build:[key],laws:[key]}, recent:[eventId]}

Orders (same for every nation): {do:'jobs',jobs} | {do:'policy',to,stance:'friendly'|'neutral'|'cold'|'rival'} |
{do:'war',to,city?,stance:'raid'|'siege'|'hold'} | {do:'stance',war,stance:'raid'|'siege'|'hold'|'peace',terms?} |
{do:'offer',to,give:[Term],want:[Term]} | {do:'answer',offer,accept} | {do:'found',cell} | {do:'build',city,what:'walls'|
'granary'|'harbour'|'temple'|'school'|'market'|'wonder'} | {do:'law',law,on} | {do:'heir',id} | {do:'gift',to,gold} |
{do:'scheme',to,kind:'spy'|'rumour'|'back heir'|'sabotage'} | {do:'break',to,treaty}
Term = {kind:'gold'|'grain'|'treaty'|'marriage'|'city'|'peace'|'tribute'|'hostage'|'tech', amount?, treaty?:'trade'|
'passage'|'defence'|'nonaggression', city?, years?}. Offer = {id, from, to, give, want, text, until}
Laws: 'open gates','closed gates','land reform','old privileges','levy','free guilds','temple tithe','schools for all'.
Each law and building helps one thing and costs another, visibly.

Report = {from, to, events:[id], news:[{id,title,text,weight,why:bool}] best 3-6, changes:[{key,before,after,because}],
 rulerDied, ruler, heirs, offers, answers:[{to,accept,reason}], battles, won:[city], lost:[city], over}

Losing: conquest or revolt sends the house into exile, vassalage or life as a minority; the player goes on with little
power and can return. `over` only when nobody carries the name. War strength comes from soldiers, supply distance, season,
tech, unity and terrain. Famine, plague and migration follow from grain, crowding and routes, never from a dice table alone.

## js/minds.js  (mind agent) — pure functions, no access to the realm
`AEON.Minds.decide(view, temper, rng) -> {orders, reasons:[{about, text}]}` for rivals. Weighs need, fear, trust, memory, chance.
`AEON.Minds.answer(view, offer, temper, rng) -> {accept, reason, counter?: {give, want}}`
`AEON.Minds.regent(view, standing) -> {orders}`: cautious; never starts a war, breaks a treaty, or gives away a city
`AEON.Minds.styles` = {farmer, trader, conqueror, scholar, zealot, passive}: player bots for balance tests
Dynasty and court, same file: `ruler({seed, civ, n, lang, parent?, year}) -> {id,name,born,skills:{war,talk,build,learn}
0..10,quirk,flaw,portrait:{...seeded features}}`, `heirs(...) -> 1..4`, `counsel(view, report) -> [{role:'Steward'|
'Marshal'|'Chancellor'|'Priest'|'Scholar', name, text, urge 0..1, orders?: [Order]}]` only when there is something to say.

## js/envoy.js  (lead) — words in, orders out, through Claude, with a keyword fallback
`AEON.Envoy.order(text, view, world) -> Promise<{orders, reply, source}>`
`AEON.Envoy.talk({realm, civ, text, talk:[{who,text}]}) -> Promise<{text, offer?: Offer terms, mood}>`: the ruler speaks; only
Minds.answer can agree to anything.

## js/city.js  (render agent) — the capital from the street, a scene of its own with a cloud dive from the globe
`AEON.City.create(canvas, world, data) -> scene` {enter(ms), leave(ms), setYear, resize, dispose, on}. First: one city, one age.
## js/render.js additions (render agent): `showSites(sites|null)`, `setPlayer(civ)` (own land and banners stand out quietly),
`arrow(fromCell, toCell, kind|null)` for a planned war or settlement.

## play.html, css/play.css, js/play.js  (app agent) — the game's interface. index.html stays the old viewer.
Loads three, common, world, culture, history, minds, realm, render, music, envoy, play. Founding -> turn -> years pass -> report.

## Clarifications 1 (binding)
- Units: grain, harvest and need share one unit. `harvest` = food grown last turn, `need` = food eaten per turn, `income` = gold per
  turn after pay. View must contain: temper, lang, need, income.
- Neighbour also has: policy (my current stance to them), theirPolicy (as far as known), warSince (turn), wars:[civ] they are known
  to be fighting. `options.cost` = {build key: gold}, plus {found, war} where they cost something.
- Offers: `give` is always what the SENDER of that offer or counter-offer gives, `want` what the sender asks for. So in a counter,
  give is what the answering nation gives.
- Peace: {do:'stance', war, stance:'peace', terms:{give:[Term], want:[Term]}}; without terms it means peace as things stand.
- Minds.decide() already returns {do:'answer'} orders for offers in view.offers. Realm calls Minds.answer() only for offers made
  during the turn (for example the player's), never for the same offer twice.
- reasons: [{about: civ id | topic, text, told, order?}]. `text` addresses the other nation as "you" (talks, reports), `told` is the
  same in the third person (chronicle, why()).

## js/stories.js  (story agent) — people, scenes and consequences (binding)
Goal: stories the player retells. They grow out of named people with wants, meeting true situations, and return years later.
- A cast of 6-10 named people at the player's court and in its cities (heir, sibling, marshal, priest, merchant, builder, rebel,
  foreign spouse ...): age, traits, skills, one want, one secret, loyalties, bonds and grudges between them. They age, change, die.
- Scenes with 2-4 choices, none obviously right. Each choice shows an honest hint of cost and risk, never the outcome.
- Threads: a scene plants something that returns 1-6 turns later (a spared rebel, an unpaid debt, a hidden child, a cursed mine).
  At most 3 threads open at once. Every thread ends.
- Only true causes: a scene may appear only when the View or the tale supports it. Luck decides which possible scene comes, and how
  a risky choice turns out, within the odds hinted at. No loss out of nowhere.
- Storytellers, chosen at the founding, shape the rhythm: 'Chronicler' (rising arcs with time to recover), 'Trickster' (anything,
  any time), 'Mourner' (hard, slow, tragic, meaningful). Same possible scenes, other weights and spacing.
All pure functions on a plain JSON `tale`, kept and replayed by Realm:
`AEON.Stories.start({seed, setup, lang, teller}) -> tale`
`AEON.Stories.step(tale, view, report, rng) -> {tale, scenes:[Scene], effects:[Effect]}` once per turn, after the 3 ticks; 0-2 scenes
`AEON.Stories.choose(tale, sceneId, choiceId, view, rng) -> {tale, text, effects}`
`AEON.Stories.cast(tale) -> [Person]`, Person = {id, name, role, born, died?, traits:[key], want, bonds:[{to, kind, text}], portrait}
Scene = {id, thread, title, text (60-120 words), cast:[id], city?, weight, choices:[{id, text, hint, cost?:{gold?,grain?}}]}
Effect = {kind, amount?, target?, turns?, because} with kind: gold | grain | army | unrest | unity | learning | faith | mood (target:
class) | trust (target: civ) | grievance | kindness (target: civ, because) | cityPop (target: city) | wall | migrants | skill (target:
ruler or heir) | heir (target: person) | death (target: person) | treaty | offer | raid (small, from or to a civ that has a reason)
Realm bounds every effect (a scene moves at most about 15% of a stock; a thread's finale 30%) and records it as a cause for why().
A choice is an order: {do:'choose', scene, choice}. Unanswered scenes resolve by the ruler's own character at advance().
setup gains `teller`. Report gains `scenes`. realm.tale is readable. Rivals get the same net variance, without the text.

## js/hazards.js  (hazard agent) — disasters as chain reactions (binding)
Disasters are processes, not events: they start for a reason, spread by rules, meet other things, and leave traces for later.
Hazards: drought, flood, fire, storm, hard winter, eruption + ash, quake, blight, locusts, cattle sickness, plague, mine collapse,
poisoned water, stampede, wreck, strange finds (few, unexplained, consistent). Links, e.g.: drought -> dry forest -> fire -> bare slopes
-> flood + silt -> marsh -> fever; full granary -> rats -> sickness; dead cattle -> hungry wolves; ash -> failed harvest, then rich soil.
Pure functions on a plain JSON `peril`, replayed by Realm, for all nations alike:
`AEON.Hazards.start({seed}) -> peril`; `AEON.Hazards.step(peril, land, rng) -> {peril, effects:[Effect + {civ}], links:[{from, to, because}],
signs:[{civ, text, about, turns}], marks:[{cell, kind, until}]}` per tick. `land` = compact facts by civ and city from Realm: climate, forest,
crowding, stores, herds, walls, water, trade links, buildings, laws, season.
- Signs come first: something odd is noticed 1-2 turns ahead, so a careful player can act. Preparation, buildings and laws help.
- Player decisions are part of the chains (felled forest, full granary, open gates). `links` feed why(), so the chain can be drawn.
- Chains may surprise by going well. Chains end; at most 2 large ones at once; none kills a healthy, prepared realm alone.
Extra effect kinds: forest | soil | herd | building (target: city, what) | disease (target: city) | route. `marks` are shown on the globe.

## js/muse.js  (muse agent) — Claude as storyteller (binding)
`AEON.Muse.ready() -> Promise<bool>`; `AEON.Muse.dream({realm, tale, peril, avoid}) -> Promise<Scenario|null>`; `AEON.Muse.check(raw, facts)
-> Scenario|null`. Claude gets true facts (people, wants, secrets, open threads, running chains, grudges, last choices) and invents a
scenario that connects at least two of them. Scenario = {title, premise, beats: 1-3 of {after: turns, scene: Scene with choices, and per
choice: text and outcomes:[{chance, text, effects}]}}. Only known effect kinds, ids, bounds and hints that match the odds.
- The game never waits for it: it is dreamt in the background while the years play. No answer, no consent, bad answer: Stories go on alone.
- Accepted scenarios are stored in the order log ({do:'dream', scenario}), so replay never asks again. Realm hands them to
  `AEON.Stories.adopt(tale, scenario) -> tale`, which plays them like its own threads.
- About one call every 3 turns, set by the player (off | sometimes | often), since it uses their Claude allowance. The page says so.

## js/ages.js  (ages agent) — inventions, units and the look of each age (binding)
The 12 old discoveries stay as the spine and go on to 16: fire, farming, bronze, writing, sail, iron, philosophy, print, steam,
electricity, flight, space, computing, fusion, thinking machines, starfaring. In game mode `tech` therefore runs 0..15 (0..11 keeps its
old meaning everywhere). Around the spine there are 60-80 smaller inventions, with branches, so that no two peoples develop alike.
`AEON.Ages.LIST` = [{key, spine: 0..15, name, needs:[key], wants:[resource|law|building|coast|...], gives:{...plain modifiers}, cost, text}]
`AEON.Ages.options(view) -> [{key, name, text, gives, cost, why}]` 2-4 sensible next steps, from what the people do, own and suffer
`AEON.Ages.learn(state, view, rng) -> {state, found:[key]}` per turn; `AEON.Ages.spread(...)` through trade, war, marriage, spies
`AEON.Ages.UNITS` = [{key, from: needs, land|sea|air|orbit, attack, defence, speed, supply, pay, wants:[resource], good:[key], bad:[key]}]
`AEON.Ages.army(view) -> [{unit, share}]` what this people can field now, from inventions, resources, terrain and temper
`AEON.Ages.look(view) -> {age: 0..7, roof, wall, light, traffic, sky}` keys for the renderer
Ages: 0 camps, 1 bronze, 2 iron, 3 print and powder, 4 steam, 5 electricity and flight, 6 orbit and computing, 7 stars.
New order: {do:'study', key}. View gains `inventions:[key]`, `study`, `options.study`, `force:[{unit, share, count}]`. Every invention costs
something too (steam: smoke and unrest; thinking machines: idle hands). Late ages bring their own chains and endings: a warming
climate, a nuclear standoff, machines that disagree with you, a colony that wants independence. The game does not end with space.

## js/armies.js  (army agent) — how forces look and fight on the globe (binding)
`AEON.Armies.create({THREE, uniforms, surface, palette}) -> layer` {group, set(list, year), update(dt, camera), clash(battle), dispose()}.
render.js provides the context and calls it in place of its own army drawing (kept as fallback). list = history.armies(year) entries
plus {force:[{unit, share}], colour, name, supply 0..1, morale 0..1}. Formations by unit and stance (march, camp, line, siege ring, rout),
siege engines, baggage, camps at night, banners. Readable from orbit, rewarding close up. Toy-like, dignified, no gore.

## Clarifications 2: hazards and Realm (binding)
Realm calls `AEON.Hazards.step(peril, land, rng)` once per tick (3 per turn). ? = optional with safe defaults.
land = {year, turn, climate?:{wet -1..1, warm -1..1}, civs:[{civ, name, people, grain, need, gold, army, jobs, laws, atWar?}] (units as in
View), cities:[{id, civ (owner now), name, pop, site, room? (people housed well), buildings:[key], routes?:[cityId], besieged?: civ|null,
uses?:[resource], forest? 0..1}] (living cities only)}. `site` = `AEON.Hazards.site(world, cell)`, computed once per city.
Returns {peril, effects, links, signs, marks, happenings:[{id, year, civ, city, cell, kind, title, text, weight, good, quiet}]}. links join
happening ids, stable on replay. Realm makes history events of those with quiet:false; quiet ones are steps for why() only, through
`AEON.Hazards.why(peril, id) -> [{id, year, text, because}]`, nearest first. Signs also carry city and help:[text].
Units: grain, gold, army, cityPop, migrants are signed whole amounts; unrest is points; unity, learning, faith, mood, forest, soil, herd,
disease are signed parts of 0..1; building {target: city, what} = lost; wall, route {target: city, amount -1, turns} = out of use so long.
Every effect has civ and because. Realm applies the bounds.

## js/music.js additions (done; binding for play.js)
setPeople({seed, temper}|null), setGuest(seed|{seed, temper}|null), setPhase('founding'|'court'|'years'|'report'|'envoy'|'exile'|null).
New cues: turn, offer, treaty, betrayal, heir, funeral, loss, return; 'city' adds the player's tune. A new music object per world. Keep
calling setState during 'years'. Send 'turn' together with setPhase('years'). Cues sent too early are dropped, not queued: leave at least
5 s between report cues and twice that between equal ones (for example funeral, then heir after 8 s).

## js/style.js  (style agent) — every people looks like itself (binding)
`AEON.Style.of({seed, civ, biome, coastal, temper, parent?, resources}) -> Style`, plain JSON, deterministic:
{plan: 'ring'|'grid'|'terrace'|'riverfront'|'cluster'|'star'|'spine', roof: {shape, pitch, overhang, colour}, wall: {material, colour, trim},
 proportions: {height, width, taper}, openings, motif (pattern seed), landmark: recipe seed, dress: {hat, cloak, shield}, hull, banner,
 palette: 5 colours}. Styles come from place and material (reed, timber, clay, stone, felt, snow), temper and descent.
`AEON.Style.age(style, age) -> Style`: the same people in a later age is still recognisable: its roof line and motif live on in brick,
 iron and glass. `AEON.Style.meet(style, other, kind:'trade'|'conquest'|'marriage'|'migration', years) -> Style`: styles mix slowly;
 a conquered city keeps its old quarter. Changes come as history events, so replay gives the same look.
Two neighbours must be told apart from orbit, and by silhouette alone up close. No copying of real cultures' sacred or national forms.

## js/forge.js  (forge agent) — models from recipes, also ones Claude invents (binding)
Recipe = plain JSON, at most 60 parts: {name, size, parts:[{shape:'box'|'cylinder'|'cone'|'sphere'|'dome'|'torus'|'prism'|'arch'|'lathe'|
'sail'|'beam'|'tree', at:[x,y,z], turn:[x,y,z], scale:[x,y,z], paint:'wall'|'roof'|'trim'|'metal'|'glass'|'glow'|'people'|'wood'|'cloth',
repeat?:{kind:'ring'|'row'|'grid'|'stack'|'mirror', n, step}, move?:{kind:'spin'|'swing'|'bob'|'smoke'|'blink', speed}, profile?:[[r,y]]}]}
`AEON.Forge.check(raw) -> Recipe|null` untrusted data in, bounded recipe out. NEVER evaluate code or shaders from an answer.
`AEON.Forge.build(recipe, style, {THREE, detail:0..2}) -> {geometry, moves, size}` under 5 ms; colours come from the people's Style, so one
 invention looks different in every country. `AEON.Forge.library[key]` = hand-made recipes for every wonder and major invention.
`AEON.Forge.imagine({thing, age, style, facts}) -> Promise<Recipe|null>` through Claude in the background; the library or a seeded
 variation stands in until it arrives and if it never does.
Accepted recipes are stored in the order log ({do:'model', key, recipe}), as with dreams. Render: `placeModel({cell, geometry, moves, size, civ})`.

## Inventions by Claude (muse + ages)
`AEON.Muse.invent({view, facts}) -> Promise<Invention|null>`: at most one per 5 turns, when a people has both a pressing need and the
practice for it. An Invention has the shape of an Ages.LIST entry plus {look: one sentence for Forge.imagine}. `AEON.Ages.adopt(inv) ->
Invention|null` checks it: known modifiers only, within the usual budget of its age, always with a cost. Rivals can learn it like any other.

## js/letters.js (usable; binding for play.js and Realm)
letter() -> {from, role, place, year, text, topic, spoken}|null; spoken = true before writing: show it as "told by". ruin() -> {title, found,
theory, truth}. farewell, returning, opening, exile -> plain strings. returning() also takes realm. Reports from realm.away() carry the
regent's orders as `report.orders`. exile() cause is a string or {kind, civ}.

## js/portrait.js  (portrait agent) — people shown in the art of their own time (binding)
The user likes the court screen except for the flat cartoon faces. A portrait is an object that this people could have made in its age:
0 camps: ochre and charcoal on rock | 1 bronze: clay or bronze relief | 2 iron: worn coin or carved stone profile | 3 print: painted panel,
then woodcut | 4 steam: engraving, early photograph | 5 electricity: grainy black-and-white photograph | 6 orbit: colour print | 7 stars: light.
`AEON.Portrait.draw(person, {age, year, tech, color, style, crown, dead, size}) -> HTMLCanvasElement`, cached, deterministic, under 12 ms once.
Same person = same features in every medium and at every age of life; children resemble parents (person.portrait). No emoji-like faces.
play.js replaces the body of its face() with this and keeps the old one only for the case that the module is missing.
