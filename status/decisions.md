# Decisions (js/choices.js), stopped 22 Dec 2026
js/choices.js md5 3f4d73d6515d8a57e64b537e7c310edb, run against js/reign.js md5 1d13c3af75c6989339677c6b5d40899e. Mine: js/choices.js, test/choices.*, and the older
js/stories.js (dropped version; it parses, has no test). All checks ran in node. I never saw a decision in the browser, and nobody but me has judged them.
NOT CONNECTED YET: reign.html does not load js/choices.js. It needs `<script src="js/choices.js"></script>` before js/reign.js.

## The twelve
| key | question | needs | leads to |
|---|---|---|---|
| lead | who leads the second village: the one who asks nobody, or the one who asks you everything | a second village | seal |
| seal | that village has written its own law and wants your mark | lead: the bold one, 24 years later | |
| grove | the wood over the graves of the first winter: plough it or keep it for ever | too few fields | beams |
| beams | a neighbour arms, and the only oaks for a gate stand in the wood you promised to leave | grove kept, an angry neighbour | |
| well | one spring, two of your villages | two villages near each other, one short of land | |
| nine | the last people of a dying village ask for bread | a small, shrinking village | |
| river | your canal turned the neighbour's river to mud | a canal you ordered | |
| seed | bread for nine days, or seed for the spring | an empty store | debt |
| debt | the lender comes for the price | seed: borrowed | |
| plenty | your full granary, a starving neighbour, a valley for grain | exactly that | |
| tablets | a lender owns the fields of a street since the hungry year | a town that went hungry | |
| loom | refugees with a loom and a front door | a neighbour in hunger or war | (cousins, draft) |

## How it works
start, facts, next, answer, step, link as in REIGN.md. No dice. A sign on the map comes at least 2.5 years before a question; only questions that follow from
an order or an earlier answer skip it. 22 years between decisions at least, none forced. Every answer leaves a named place on the map and comes back once or
twice; the return depends on the state at that time (hungry, loyal, angry, stronger). Silence does what the card says.

## Checked
- `node test/choices.test.js`: all rules hold. 534 states from 10 reigns; every answer, silence, every return in 5 changed worlds: same state same end, lasting change,
  a return, no answer better in everything (by my own rough count of effects), word limits, no broken text, none twice, sign first, different answers lead to different reigns.
- `node test/choices.play.js <seed> [minutes]` prints a reign for three players. I read about ten; test/choices.reigns.txt holds twelve (4 worlds x 3 players):
  3 to 6 decisions and 5 to 11 returns in 15 minutes. In two 30-minute reigns 6 and 7.
- test/reign.test.js still passes with the file present. Longest tick in one 15-minute reign 1.3 ms. A save with decisions in it loads.

## Weak or unknown
- nine and debt never came up in a printed reign. nine fits 2 of the 534 real states and was otherwise tested in made-up ones; debt was tested in states moved 40 years on.
- lead opens every reign at 0:52, and well and grove come in nearly all. The first ten minutes are too alike between reigns.
- Late game is thin: in one 30-minute reign nothing was asked between 11 and 25 minutes.
- The reviewer's nine questions were not gone through one by one. Not done: his test that no way of answering is always best, and removing the causing order for all but river.
- "The price hurts now" is enforced only partly: grain and gold costs scale with what there is, some conditions ask for scarcity; not every answer was measured against a fifth.
- Texts are longer than the interface asked: in one sample 3 of 14 over 160 letters (up to 168), 7 of 70 gives/costs lines over 45 (up to 51). My test allows 215 and 58.
- Some returns tell of things the rules do not contain (a frost, a storm). Their effects are real, the weather is not. The herd signs can come twice before the question.
- answers of two orders may be refused by js/reign.js (clearing with no hands free); the place and the soil still change.

## Next, in order
1. Load the file in reign.html and play it: is each card worth a pause? Cut what is not. 2. Shorten the long lines. 3. More openings beside lead, so that reigns differ
early. 4. Finish cousins, oath and chair (drafts), they give the late game its threads. 5. The rest of the drafts, a few at a time, each through the test. 6. The reviewer's list.

## Drafts: test/choices.drafts.js (written, never run, not loaded; its first lines say what to change)
cousins: the refugees' relatives march on you, and their grandchild offers to talk. oath: a dying ruler wants your word, since only you will still be here. chair: the word falls due.
copper: a neighbour pays to watch your smiths for a day. passage: an army asks for three nights in your barns. wedding: a bride takes a field across the border.
thief: the best builder has a second door in the granary. furrow: the price of a death is seven goats. receipt: a rich man brings the goats in advance.
voice: a priest says what you meant, only kinder. spears: soldiers come home and their fields are sown. valley: smoke where you never settled anyone.
bakery: the council of a conquered town still meets at night. wall: the potters' street would stay outside. vein: the ore goes on under the houses.
forty: the last of the first camp wants to lie under your market. fever: shut the street or nobody. slope: a crack above the houses, on the hill you had cleared.
