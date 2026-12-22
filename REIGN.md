# Aeon, the immortal ruler (binding; replaces GOD.md and the core loop of GAME.md)
You are the ruler of one nation, and you do not die. No heirs, no turns, no work shares, no reports. No miracles either: you cannot make rain or
fire from the sky. Everything you do, you do by giving orders to your people, and they carry them out where you can watch.

## The loop (seconds to a few minutes)
See something on the map -> point and give an order -> people set out and do it before your eyes -> it changes the land, the town and the
neighbours -> that brings the next thing to decide.
1. TIME FLOWS at a pace at which you can follow what people do: at normal speed about 5 seconds a year. Pause and two faster speeds. Orders also
   work while paused. Something serious slows time to normal by itself; it never stops the game with a page.
2. ORDERS ON THE MAP. Tap a place, a town, an army or a people, and the few things that make sense there appear beside it, three to five at most:
   settle here | clear this forest, dig a canal, open a mine | build walls, granary, harbour, temple, market | march (draw the path), besiege,
   hold, come home | send traders, a gift, a threat, an offer. Each says in a few words what it takes and what it is good for.
3. THE PEOPLE SEE TO THE REST. They farm, build houses, have children, trade and learn by themselves, following need and what you have built.
4. FOUR THINGS TO WATCH: people, food, gold, loyalty. Loyalty falls through hunger, lost wars and broken promises. Too low, and towns break away.
5. PETITIONERS. Now and then somebody comes to you, shown at the place concerned, with one sentence and two or three answers. Unanswered, they
   act on their own after a while. Since you do not die, people remember you for centuries: what you did to their grandparents counts.
6. YOUR WORD. Type any order in your own words. Claude or simple keywords turn it into orders of the same kind.
7. OTHER NATIONS grow, trade, scheme and fight under the same rules. Their rulers are mortal and change; you are the one who stays.
Chain reactions are the heart: every order leaves something in the world that acts on. Disasters come from causes, often your own orders (cleared
slopes slide, full granaries bring rats). You see signs early and can still act.
You lose when your last town is gone. There is no fixed way to win; you may set out to unite, outlast, enrich or enlighten.

## Screen
The globe, full size. Four numbers, your word, pause and speed. Nothing else is open by default. News is one short sentence at the place where it
happens. Details only on tapping. No panel covers the map.

## First build: fifteen minutes that are fun (reign.html)
Your camp of 40, two rivals. Settle, clear, build (granary, walls, market), march, trade or threaten, petitioners, your word. The first order
within 10 seconds, people visibly at work within 15, a second village within 2 minutes, the first chain within 4, the first conflict or bargain
with a rival within 7. There is always something worth doing next, and never more than three things at once.
Nothing more is added before the user has played this and likes it.

## Modules
js/reign.js (rules author): `AEON.Reign.create(world, seed, {cell, name}) -> reign`; `reign.tick(dtYears)`, no step above 4 ms; `reign.options(target)
 -> [{key, label, takes, good, order, ok, reason?}]` for a cell, town, army or people; `reign.act(order) -> {ok, reason?}`, begun at once;
 `reign.events()` new things since the last call [{at: cell, text, kind, because}]; `reign.petitions`; `reign.stats`; `reign.works` = running works
 [{kind, from, path, cell, progress, people}] so that they can be drawn; `reign.history` = what js/render.js reads. Hazards from js/hazards.js.
js/lead.js + reign.html + css/reign.css (interface author): time, orders beside the target, drawing paths, petitioners, word, sound.
js/render.js: `view.works(list)`: columns of settlers with carts, felling, building sites that rise, canals, traders on the road; showMarks for traces.
js/armies.js: marching, camps, sieges and battles along the drawn path.

## The look (approved by the user on 22 Dec 2026)
shots/reference/detail-city.png and detail-camp.png are the reference: warm light, straw, slate and clay, painted model world, rich but calm. Styles,
models, armies and marks must fit into these pictures. Compare every visual change with them before it goes in.
