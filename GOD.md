# Aeon, the god game (binding; replaces the core loop of GAME.md)
You are the god of one people. There are no turns, no work shares, no heirs, no reports, no court. Time flows, you act on the globe, and you
see the result within seconds. Rulers, jobs and inventions still exist, but the people see to them by themselves.

## The loop (seconds to a minute)
See something -> act on it with your hand or a word -> the world answers visibly -> that sets off the next thing.
1. TIME FLOWS and follows the view: from orbit years rush by, close to a town days pass and people walk. Space pauses; you can act while paused.
2. YOUR HAND. A few powers, used directly on the map, by holding or dragging: Rain, Sun, Grow, Fire, Quake, Lead (draw a path: people settle,
   move or march there), Spark (give a town an idea). Each is physical and combines with the world: rain on a slope makes a flood, fire
   clears forest and leaves good soil. No power is simply good or bad.
3. DEVOTION is the only currency. It grows from people who believe, prayers answered and wonders seen; fear gives it fast and rots. Powers cost it.
4. PRAYERS rise from places on the globe ("Our well is dry", "Strike the Kove"). Answer with any power, answer wrongly, or stay silent: they
   draw their own conclusions about you, and that shapes their customs, buildings and temper.
5. YOUR WORD. Type a commandment in your own words ("Build a city on that bay", "Never eat fish"). The people obey, as they understand it.
6. OTHER PEOPLES grow, trade, pray to others and make war without you. War is seen on the map; you turn it with powers, Lead and words.
Chain reactions are the heart: every action leaves something in the world that acts on.
You lose when nobody is left who believes in you. There is no fixed way to win.

## Screen
The globe, full size. Devotion, a small row of powers, a line for your word, pause. Nothing else is open by default. Text on the globe is one
short sentence at the place where it happens. Details only on tapping a town. No panel ever stops time unless the player asks for it.

## First build: ten minutes that are fun (god.html)
One people of 40 at a fire, two rivals, Rain, Fire, Grow, Lead, prayers, your word (keywords; Claude when available). Within 10 seconds the first
act, within 60 seconds the first visible consequence, within 3 minutes the first chain, within 8 minutes the first conflict.
Nothing more is added before the user has played this and likes it.

## Modules
js/god.js (rules author): `AEON.God.create(world, seed, {cell, name}) -> god`; small steps of simulated time, never blocking for more than 4 ms;
 `god.tick(dtYears)`; `god.act({power, cell, strength}|{lead: [cells]}|{word: Command}) -> {ok, cost, reason?}`, effective at once;
 `god.events()` new things since the last call [{at: cell, text, kind, because}]; `god.prayers`; `god.devotion`; `god.history` = the interface
 that js/render.js reads (cityState, armies, territoryAt ...). Reuses js/hazards.js, and from js/realm.js and js/history.js what fits.
js/hand.js + god.html + css/god.css (interface author): time by zoom, powers under the cursor, prayers, word, sound.
js/render.js: `view.effect(kind, cell, strength)` for rain, sun, growth, fire, quake, light; showMarks for burnt, flooded, green and ash.
