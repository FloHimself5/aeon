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

## Decisions (the user, 22 Dec 2026: "a big driver of fun would be the decisions you have to take. That they're unique and impactful but not random")
This is the heart of the game and part of the first build. js/choices.js (story author) makes them, js/reign.js offers and carries them out.
A decision is only offered if all of this holds:
1. CAUSED. It grows out of something true in this reign that the player could have seen: an order they gave, a place, a person, a debt, a running
   chain, an earlier decision. The first sentence shows the cause. Never "suddenly".
2. TWO GOOD REASONS. Two or three answers, each of which a sensible ruler could defend, each giving up something the player cares about right now. No
   right answer, no joke answer, no free middle way. What is scarce in this moment decides what is at stake.
3. NOT RANDOM. The outcome follows from the state of the world and can be traced afterwards. The same choice in the same situation ends the same way.
   Where something is truly uncertain, the text says so and says what it depends on, and the player can influence it beforehand.
4. IT CHANGES THE WORLD FOR GOOD. A place, a custom, a law, a border, a person's fate, what a neighbour thinks of you: visible on the map within a
   minute. No answer that only moves a number.
5. IT COMES BACK. At least once, minutes or generations later, in a form that follows from the answer. You are immortal: grandchildren come with it.
6. ONLY ONCE. A decision is never offered twice in a reign. It names real people and places of this world, and could not happen in another in the
   same way. Earlier answers open, close and change later ones, so that two reigns grow apart.
Rhythm: one weighty decision every 2 to 3 minutes. Time slows, it does not stop; waiting is an answer too, and says what will happen then. Small requests
may come between them, but they look smaller.
After the choice the player sees at once that it was heard: people move, a gate closes, somebody leaves. "Why?" on any later event leads back to it.
`AEON.Choices.next(tale, facts) -> {tale, decision|null}`; `AEON.Choices.answer(tale, id, key, facts) -> {tale, text, effects, marks, later}`;
`AEON.Choices.step(tale, facts, dt) -> {tale, returns:[...]}`; `facts` = what js/reign.js knows (people with names, towns, stores, works, neighbours and what
they remember, chains, orders given, earlier answers). Plain JSON, deterministic. Claude may write further ones later through js/muse.js, by the same rules.

## Motion (the user: "animations to make things smooth, and also the progress and transitions")
Nothing appears, disappears or jumps. js/motion.js (motion author) holds the shared timing, easing, springs, camera moves and the choreography of
transitions; js/render.js, js/armies.js and js/lead.js use it, their owners put the calls in.
- PROGRESS is seen on the thing itself, not on a bar: scaffolds and walls rise with the work, a forest thins tree by tree, a canal fills behind the diggers,
  fields turn from earth to green to gold, a village grows house by house, a path is worn in by feet.
- TRANSITIONS: borders creep, seasons and light glide, a new age arrives house by house, ruins sink in, sums at the top count softly.
- MOVEMENT has weight: people and carts start, slow down and turn; companies ripple; the camera glides, never cuts, and always yields to the player's hand.
- ANSWER: every touch is answered within 100 ms, choices unfold in under 200 ms, and nothing makes the player wait.
- At higher speed motions shorten or blend, they never pile up. With reduced motion set in the system: short fades instead of travel.

## Armies and sieges (the user: siege machinery; more unit types like archers, horsemen, spears, knights)
First build: spears, slingers or archers, and riders where there are horses. js/reign.js supplies `force: [{unit, share}]` per army with keys from
js/ages.js. Which types a nation can raise follows from its land, its buildings and what it has learned (horses from the plains, archers from the
forest, knights from horses, iron and a village that keeps them), never from a list to tick. Each type is good against one and weak against
another, and the choice says so in plain words. After the first build: knights, siege engines built on the spot, a breach or a surrender as a decision.

## Buildings (the user: "I like the after but I think we could make it look better. You don't have to just do basic cube houses")
Close up, no house is a box with a lid. js/houses.js (architect) makes real small buildings for each nation, seen from the player's usual distance: composed
of several volumes, with a base, a body, a roof with depth and an edge, a way in, and signs of the people who live there. Far away the simple mesh stays.
Bar: a screenshot of any town at close range could be the cover picture of the game. The approved light, colours and calm stay as they are.

## Corrections after the independent review (22 Dec 2026; these override earlier passages)
1. THE CLOCK IS ONLY A CEILING. Times such as "first conflict within 7 minutes" or "a decision every 2 to 3 minutes" say how much is allowed, never that
   something must happen. Quarrels and decisions fire from tensions that grow out of true things: a border that touches, a well shared, hunger next door,
   a broken promise. A ruler who gives, trades and keeps their distance can have peace. If tension is missing, the world is set up with more of it at the
   start (closer neighbours, scarcer land); nothing is set by a script during play.
2. SCARCITY FIRST. The four numbers must bind before decisions are written on top. Hands, food, gold and loyalty each run short in every reign at some
   time, a ruler who does nothing gets into visible trouble within 5 minutes, and clearing, settling and building take something that is missed.
3. NO SINGLE TRICK WINS. Settling only, building only, giving only, fighting only: each must do clearly worse than a varied reign. New villages strain
   food, loyalty and the reach of the ruler's word; the limit is felt, not forbidden.
4. NEVER TWICE is replaced by: what is scarce at this moment makes a decision unique. If a kind of situation returns, it returns openly as an echo and
   quotes the earlier answer ("Last time you shut the gate. Year 34.").
5. A CAUSE MUST HAVE BEEN SHOWN. First a sign on the map, then the decision; it may cite only what the player was really shown.
6. CHANCE IS SPOKEN. The temper of a neighbour's ruler is visible in plain words when you tap them ("proud, short of bread, has not forgotten the ford").
   Strength and timing of an attack follow from what the scouts can tell. A sign says what it depends on.
7. Rivals live by the same rules as far as the player can tell. Remaining exceptions (no attack before a certain year, towns that cannot be lost early)
   are protection for the beginning: written down here, and to be replaced by causes, for instance a rival that is still too weak.
