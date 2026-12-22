# Aeon, review part 1: the design and the rules

Reviewer: independent, took no part in the work. Tested js/reign.js in these versions (time, bytes):
23:28:34 128697 (read in full) | 23:30:44 147380 | 23:32:52 144867 | 23:35:28 147932 | 23:36:31 149467 | **23:38:04 152245 (final re-run of every script)**.
js/choices.js did not exist at any time during part 1. js/lead.js read only in excerpts (23:38:25, 60272). No browser test was run.

All scripts are in /private/tmp/claude-501/s/673218213181/scratchpad/review/ and run with `node <file>` (I ran them through tools/solo.sh).
Seeds: ember, moth, salt, 42, north. Normal play is simulated as tick(0.2/60 years, 1/60 s).

"PROVEN" = reproduced by a script on the final version unless marked "fixed". "JUDGEMENT" = my opinion, with the numbers it rests on.

---------------------------------------------------------------------------------------------------------------------------

## A. The design (REIGN.md): five points

### A1. A rhythm by the clock and "CAUSED" cannot both be kept. The code already shows what happens: the cause is made up.
REIGN.md asks for "one weighty decision every 2 to 3 minutes" and "the first conflict or bargain with a rival within 7". It also asks
that nothing comes "suddenly". When no true cause is ripe at the wanted minute, the game must either miss the rhythm or invent a cause.
reign.js chose to invent: the first quarrel is switched on at year 64 (minute 5.3) whatever the player did (fault P1 below).
Proposal: the clock is a ceiling, never a quota. Decisions come from *tensions* that the rules accumulate from true things (a town founded
near a neighbour, a debt, a promise, a cleared slope, a crowded town, a neighbour's hunger). Each tension is visible on the map while it
grows and fires when ripe. The scheduler may only hold a ripe one back (not two weighty ones within 2 minutes); it may never create one.
The pace test should then measure "ripe tensions per 15 minutes" for several kinds of player, and the rules are tuned until normal play
produces five to seven. If a quiet player gets fewer, that is correct: a quiet reign has fewer dilemmas.

### A2. The rule that cannot be kept in practice is rule 6: "could not happen in another [reign] in the same way", together with "never twice".
A hand-written library is finite. With names filled in, the same template returns in the next reign, and within one long reign the
library runs dry (15 minutes need 5 to 7, an hour needs 25). What works instead:
- Uniqueness comes from the *stakes*, not from the story: the same situation template is a different decision when what is scarce differs.
  So: a template states which goods it can put at stake, and the engine picks the two that are scarce *now* (measured), and refuses the
  template when nothing is scarce.
- "Only once" per reign for the template *with the same people/place*; a template may return with other people only as an explicit echo
  ("the Lallwen ask what the Tato asked your people in year 40"), where the earlier answer is quoted and binds: that is rule 5, not a repeat.
- Across reigns the promise is "two reigns grow apart", which is checkable: play the same seed with two answer policies and require that
  the sets of later decisions differ by more than half.

### A3. Nothing is scarce, so no answer can "hurt at this moment" (rule 2). This is the largest risk for fun.  JUDGEMENT, with numbers.
- A player who never does anything is never in danger in 180 years (15 minutes): 229 to 270 people, 2 or 3 towns, 33 to 43 unspent gold,
  on all 5 seeds (t5_more.js, rows G). Unanswered petitioners settle by themselves ("Nobody told them no").
- A player who gives one kind of order only (settle) gets 2 to 4 times what a varied player gets (fault P2).
- Clearing the forest beside the town, the first order the game suggests and the answer to hunger, adds about 4 fields to 85 (t8_clear.js).
  A town's fields saturate at 150 whatever is built. Works do not take people out of the town.
- Any order to a town raises its loyalty by about 0.16 over 30 years, walls, well and tower alike, because the only thing that moves is
  the "no word from you" penalty (t7_promise.js).
So food, gold and loyalty rarely bind, and people grow back. A decision then has nothing to charge. Decisions will read as stories with
price tags that do not matter. Proposal: before more decisions are written, make the four numbers bind in ordinary play: hands that are
away do not farm; a new town is fed by its mother for some years; loyalty falls with every town beyond the reach of the seat; gold has
standing uses. Acceptance test: no single-order player beats a varied one by more than a quarter; a player who does nothing meets a
crisis he can lose by minute 8; at the moment a decision is offered, at least one of its prices is more than a fifth of what the player has.

### A4. "Not random" and "foreseen but not expected" pull against each other. If every outcome is stated exactly, a decision is arithmetic.
Rule 3 says the outcome follows from the state and the same choice ends the same way. Read strictly, the player reads two price tags and
takes the cheaper. Proposal, three layers of what the answer says:
1. the price now: exact, in the four numbers or a named thing (a granary, 20 people, the road to X);
2. the lasting change: stated in kind, with who or what will carry it (a person, a place, a neighbour's memory);
3. the return: not stated, but derivable from 2 and later traceable by "Why?".
Uncertainty only as a named condition on something the player can see and change ("holds if the granary is full when winter comes"),
never as a die. The author of reign.js has already moved this way during my review (threats, tolls, peace and battles no longer roll).

### A5. The cause must have been *shown*, not only true. The screen rules work against that.
"One short sentence at the place", nothing open by default, and the news queue: release() drops sentences that waited more than 12 s
behind heavier ones, and repeats within 25 years are suppressed. A cause can be true and earlier and still never have reached the eye.
A decision also needs more words than the screen rule allows (cause, 2 to 3 answers with price and gain, what waiting does).
Proposal: two beats. First an omen at the place, on the map, at least half a minute before (smoke, a fence, a queue at the granary);
then the decision, whose first line is a link that flies to the cause. reign.js marks every event that was really released to the
player, and Choices may only cite marked events. Test: every decision's cause event was released, and is older than 20 seconds.
Related, seen in lead.js: the decision card shows `back` (one earlier thing) and "Without an answer: ..."; it does not use reign.why(),
so only one step back is shown, not the chain. Not verified in a browser.

Smaller contradictions in REIGN.md:
- Deadlines count in years. A weighty decision lives 70 years (5.8 min at normal speed, 35 s at the fastest); an attack petition lives
  for the march, a few years (about 20 s at normal, 2 s at the fastest). lead.js slows to normal at heavy news, which covers most of it.
  The rule should say that deadlines of decisions count in seconds of the player's time, or that time cannot be fast while one is open.
- "Other nations ... under the same rules" is not true and should not be claimed (see C3); "the same orders, with stated protections".

---------------------------------------------------------------------------------------------------------------------------

## B. Correctness of js/reign.js

### Proven faults that are still open on 23:38:04 / 152245

**P1 (serious; breaks Decisions 1 and 3). The first quarrel is scripted and its cause is false.**  `node t5_more.js`, rows F.
envoy(): `if (!S.quarrel && S.year > 64 && P > 0.5)` sets the neighbour's anger to 0.95. A player who sent 11 gifts, has trust 0.79 to
0.88 and never marched sees anger jump 0.00 -> 0.95 at year 65.3 on ember, moth and north (year 74.3 on 42; on salt no quarrel),
with the sentence "X has been counting your roofs" <- "You have more of them than last year". Then a demand for gold at year 72 and
an army at year 96. Gifts and trust cannot prevent it.

**P2 (serious; one simple trick). Settling from every town is all a player needs.**  `node t6_settle.js`.
"Settle whenever a town has 40 people", nothing else: 929 to 2094 people in 13 to 30 towns at year 180, no town lost (one in one reign),
loyalty 47 to 64. The varied player: 390 to 706 people in 3 to 7 towns. Rivals are held by `l.length < 2 + S.year / 32` and by
26 towns in the world; the player by nothing (so here the rivals do not follow the same rules, to the player's advantage).

**P3 (low). Orders that promise more than they do.**  `node t7_promise.js`, `node t8_clear.js`.
- "Fill the stores: food for bad years" without a granary: food 1.20 -> 1.20. live() clamps stores to 1.2; the order is still offered.
- Harbour: "fish, and trade by sea". Fish yes (fields 99 -> 111); there is no trade by sea.
- "Clear this forest: room for fields": +3.5 to +4.8 fields on about 85; on two of ten cases 0 or negative (ember year 25: 92.9 -> 93.0;
  salt year 25: 81.7 -> 80.5).
- Well: no measurable effect in 30 years without a drought; correct by its text, but the player cannot see that it did anything.

**P4 (low). Residual dependence on the frame rate.**  `node t1_rate.js`.
After the fix all rates are alive. Results still differ by rate because the random stream is consumed per step: at year 80 the player has
159 to 192 people depending on the rate (salt at 23 frames: 138 against 163). No longer a fault of principle, but "the same reign at
another speed" is not the same reign. A fixed inner step (always the same length, remainder carried over) would make it exact.

### Proven faults that were fixed during the review (confirmed fixed on the final version)

- **F1 (was serious).** step() ran towns / hazards / politics as one if-else chain; at steps of 0.08 to 0.09 years (fastest speed at
  22 to 25 frames a second) rivals, petitions and hazards stopped for good, at 30 frames politics ran at half pace. Fixed: steps cut to 0.034.
- **F2 (was serious, a winning trick).** Answers that cost gold were checked only when the petition appeared; spend the gold, then answer
  "Pay them to go": army went home for nothing and the rival received 4 gold from nowhere. Same in demand>pay, hunger>buy, border>gift.
  Fixed: checked when the answer is given (t4_tricks.js A: "answer accepted false").
- **F3.** The pause after a battle counted in real seconds: 0.65 years at normal speed, 6.4 years at the fastest. Fixed: 0.67 at both.
- **F4.** A decree could never be lifted, and "never stop fishing" became the law "nobody eats fish". Fixed: `{do:"law", what, end:true}`,
  the words "you may cut trees again" lift it (t4d_lift.js; costs 0.03 loyalty), "never stop fishing" is no law any more.
  Still true: "do not dig here" without a pointed cell becomes the law "nobody digs" for the whole nation; "no more war with the Muda"
  is read as a law, not as peace (t4_tricks.js D). The option to lift a decree is not among the options of a town.
- **F5.** Save and load: queue, lastOut and the borders lived outside the saved state; 43 of 48 loaded games differed from the running
  one in news and ids, 1 of 48 in people and random numbers. Fixed: 0 of 48 differ (t2_save.js; saves at 8 moments in 6 reigns, with
  works, armies, open battles and petitions under way, each continued for 15 years).

### Checked and found sound (final version)

- People: in 8 scripted reigns of 180 years (t3_sums.js) no order changed the player's total of townspeople + settlers on the road +
  soldiers; settlers and soldiers leave and arrive in equal numbers; no NaN, no negative people or gold, food within 0..3, loyalty 0..1.
  Remaining drops in one tick are hazards and battle deaths. 16 drops of 2 to 6 people came with no event at all (quiet or softened
  hazards); I did not trace each to its hazard.
- Gold: transfers match (raid, gift, paid demand). Gold appears from nowhere by design in toll (+2), selling grain (+5), captives at work,
  threats that succeed (+1 to +4, shown as "takes: your good name"); none of these repeats fast enough to matter.
- No army stuck: none stayed in "line" without a battle, none was out for 60 years. Calling an army home in the middle of a field
  battle leaves no frozen enemy (t4_tricks.js C).
- Causes: in every event the cause (`from`) has a lower id and an earlier or equal year. No heavy event of the player's lacked a cause.
- Odd orders: 11992 random and malformed orders and option requests (wrong types, NaN, foreign ids, water, own towns as targets):
  0 exceptions, 0 bad numbers (t5_more.js H).
- Pause: tick(0) does nothing; orders given while paused are carried out.
- Measured as promised: granary (stores 1.2 -> 3.0), market (gold in 30 years 4.8 -> 9.7), temple (loyalty 0.46 -> 0.75), feast, walls
  (by reading: defenders x2 against x1.1), threat (the option text now says beforehand whether it will work).
- Battles: no dice any more; the side with more strength wins. The march option shows "about N defend it".

### C3. Do rivals follow the same rules? By reading, not all executed.
Same: growth, food, gold, building costs (without the player's surcharge for large towns), marching, sieges, battles, trade.
Different, in the player's favour: a rival may not attack before year 95 unless the player began; its force against the player is capped
near the garrison (0.75 to 1.2 times, see chance); the player's towns cannot be taken whole before year 135 (only raided) unless the
war has had more than 2 battles; hazards against the player are softened to a fifth except one in 38 to 60 years; rivals' settling is
capped (P2). Different, against the player: only the player's towns break away for low loyalty; only the player has the absence penalty.
Rival sieges storm by themselves after 5 years; the player's wait for an order.

### Could the player get stuck?
Not found. A lone town cannot break away; a town cannot be emptied by settling or marching (floors of 26 and 24 people).
The game ends only when the last town is gone and no settlers are on the road.

---------------------------------------------------------------------------------------------------------------------------

## C. Chance: every random number that matters to the player and is not explained (final version, line numbers of 152245)

1. **The temper of each rival ruler** (line 111, drawn at each succession; also the length of the reign, 18 to 48 years). Temper decides
   whether a threat works, whether a toll is refused, whether peace is accepted, and how fast anger grows. The player is told only by
   allusion in the succession sentence. lead.js does not show the temper (the word does not occur in it). This is the most important one:
   say the temper plainly at the town of the ruler, and make it follow from something (the heir was raised in the war you fought).
2. **The size of an attack on the player** (line 211): 0.75 to 1.20 times the garrison, growing after year 130. It decides whether an
   unanswered attack takes or fails. The number is shown in the petition, but not that it was drawn.
3. **When a rival strikes during a war** (line 207, 60% per look) and **when a refused demand or failed threat brings the army**
   (lines 253, 342: 3 to 6 years). Timing only.
4. **Which rival town acts, and whether it builds or clears** (lines 203, 204). Decides how fast neighbours grow; the player sees only results.
5. **Weather and hazards** (js/hazards.js): rain, cold and wind are drawn per region; a hazard fires after its sign with a chance per
   year that grows with the risk. The sign comes first (at least 2 years), so this is "uncertain, and said so"; what the text does not
   say is what the chance depends on.
6. **People**: each person's lean (thrifty, stern, merry, clever) and life span (lines 115, 118). Matters as soon as Choices use them.
7. Without choices.js only: whether an old deed returns as a memory (50%), and the small strange requests (12% per look), lines 239, 240.
8. Harmless: wording of sentences, the goods a neighbour offers, whether a rival's new craft is reported, traits of nations (not used).
No longer random since the review began: the toll, the burning granary after "men with sticks", the outcome of a threat, the answer to a
peace offer, the swing of a battle.

---------------------------------------------------------------------------------------------------------------------------

## D. What I could not check
- js/choices.js and its tests: not written yet. The hooks in reign.js (choices(), decide(), carry()) were read, not run. The author asks
  for a look at carry() with odd values and at cede and settle with own:true.
- The browser: reign.html, lead.js in action, drawing paths, the decision card, slowing of time, sound. No browser test was run.
- Whether "Why?" leads back through more than one step on screen.
- Reigns longer than 15 minutes: the event list drops its oldest 100 at 500 entries. In 180 years no cause was lost (t5_more.js I),
  but a return "generations later" in a long reign may point at a dropped event.
- Speed changes in the middle of a battle or march beyond case E; the 16 unexplained small losses of people.

---------------------------------------------------------------------------------------------------------------------------

## E. Checklist for part 2: every decision in js/choices.js is judged by these, each with yes or no and the evidence

1. CAUSE TRUE AND SHOWN. Does the first sentence name an event of this reign that exists in the state, is earlier, and was released to
   the player (not only queued)? Could the player have acted differently so that this decision would not have come? (Run the same seed
   without the causing order: the decision must not appear.)
2. A REAL PAUSE. Would a thoughtful player hesitate? Test: three answer policies (always first, always cheapest now, always kindest)
   must each be worse than the others in some reign. If one policy is never worse, there is a right answer.
3. A PRICE THAT HURTS NOW. Does every answer, waiting included, take something that is scarce at this moment, measured: more than a
   fifth of what the player has of it, or a thing that cannot be had again (a person, a place, a neighbour's trust)? No free middle way,
   no joke answer, no answer whose only cost is a number that is plentiful.
4. THE OUTCOME FOLLOWS. Same state and same answer give the same result (run twice, and after save and load). No hidden draw. Where
   something is open, the text names what it depends on, and that thing can be seen and changed by the player before answering.
   What the answer says it takes and gives is what the state shows afterwards.
5. THE MAP CHANGES FOR GOOD. Within a minute something other than the four numbers is different and stays so: a place, a building, a
   border, a road, a person's fate, a law, what a neighbour remembers. Visible without opening anything. Still there 50 years later.
6. IT RETURNS, FORESEEABLE BUT NOT EXPECTED. At least one later event or decision exists only because of this answer, differs by answer,
   names it, and "Why?" leads back to it. In hindsight it follows from the answer; it was not stated in the answer's text.
7. ONCE, AND OF THIS WORLD. Not offered twice in a reign. Real names of this reign. An earlier answer opens, closes or changes it
   (two answer policies on one seed must lead to different later decisions).
8. HEARD AT ONCE. Within seconds of the answer people move or something visibly changes at the place.
9. WAITING IS AN ANSWER. The card says what happens without an answer; that is what happens; and it is not the best choice.
A decision fails if any of 1, 3, 4 or 5 is "no".
