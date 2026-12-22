# Rules (js/reign.js), stopped 22 Dec 2026
Final file: 164423 bytes, md5 1d13c3af75c6989339677c6b5d40899e. My files: js/reign.js, test/reign.*, and the older js/realm.js, js/history.js with their tests.
Everything below was run in node on that file unless it says otherwise. I never opened it in a browser. js/choices.js did not exist when I stopped.

## Works, and how it was checked
- `node test/reign.test.js`: all pass (saves go on identically, older saves open, nonsense orders refused, same answer ends the same way, decisions with a STAND-IN for js/choices.js, every answer has a price or gain, gold checked when paid, laws can be lifted).
- Building checklist gone: a village has room for two great things (three from 170 people). The land decides on mill, harbour, stables, mine and canal; market, temple and tower exist once per nation. Prices rise with each. Store and well are built by the villagers. Villages ask once or twice what they should become ("My sister wants a mill. I want a market."). Rivals choose great buildings by the same limits.
- Scarcity: fields tire, stores rot above one year, hands that are away do not farm, a new village costs gold, a third of the people and nine lean years, more than four villages cost loyalty. Orders alone no longer lift loyalty.
- The scripted quarrel at year 65 is gone; anger comes from temper, hunger for land, your gold, your number of villages, new villages nearby and refusals. Heirs' tempers follow from what happened. Attack size and time follow from state.
- Feasts need a reason, repeats are held back for 110 years, rulers live longer, names in one nation avoid the same beginnings, villages have by-names ("the mill town").
- Same inner step at every frame rate.

## Results
- `test/reign.pace.js` (4 scripted players x 5 worlds, 15 min): 19 of 20 inside. Outside: eager on ember, first petitioner later than 62 s. Times for quarrels and chains are now only shown, not demanded, and silent stretches fail only above 45 s (longest seen: 31 s), so this is easier than the earlier version of the test. News 4.7 to 7.8 a minute, eager player 3.6 to 4.6 orders a minute (was about 6; aim 2 to 3), gold about 4 to 8 on average for active players.
- `test/reign.tricks.js` (new; score = people x loyalty, against one varied player I wrote): settle 48%, build 51%, clear 44%, give 41%, fight 9%. It reports 1 failure: a ruler who does nothing meets hunger, revolt or loyalty under 35 after 5.3 to 5.7 minutes, not within 5. In 2 of 5 worlds he loses everything.
- Review scripts on the final file: t2 0 of 48 saves differ; t5 generous player: no quarrel on 4 of 5 worlds, on 42 a demand in year 62 and an attack in year 96; t6 settling ends with 244 to 489 people in 4 to 8 towns (was 929 to 2094), but on moth it still has more people than the reviewer's random player (489 to 378).
- Review scripts run one small edit earlier (weight of news, one sentence, when clearing is offered), not repeated: t1 identical at all six frame rates; t4 faults gone (its case D still prints PROVEN because it never lifts the law); t4d lifting works; t8 clearing adds 2 to 6 fields in year 3 and 15 to 22 in year 25; t3 and t7 see below.
- One complete timeline of the eager player: test/reign.timeline.txt.

## Known to be wrong
- People at the end 570 to 850 for eager players (aim 300 to 500), villages 3 to 6.
- Clearing is now the filler: 27 clearings in that timeline.
- t3: stores rose above 3 years three times (up to 3.25); five "luck" events without a cause.
- Fighting only is close to suicide (9%); I do not know whether a good warrior can win.
- A great building still lifts loyalty by about 0.2 in 30 years whatever it is, because it counts as being heard (t7).
- Small losses of people without a word: softened hazards no longer kill; I did not trace the 16 cases one by one.
- A sign about wind in the roofs offers a dike (the pairing comes from js/hazards.js).
- Not under equal rules: no attack on the player before year 95 unless he began it, no demand before year 62, his towns are not taken whole early, and rivals have a limit on villages.

## Half done
- Decisions: the socket for js/choices.js (facts, next, answer, effects) is in and tested only with a stand-in.
- New for the interface, not yet used there as far as I know: nations[].mood ("Proud, short of bread, angry with you."), towns' `by` and `places` [used, room], petition kind "craft", building kinds mill and stables (js/render.js had no model for them when I looked), reign.fields, places, people, act({do:"law", what, end:true}).
- js/realm.js has an unfinished edit about save versions that was never tested; it belongs to the dropped version.

## Next steps, in order
1. Play it in the browser with js/lead.js. 2. Put js/choices.js in and run its tests with the real rules. 3. Clearing rarer and heavier, growth lower. 4. Trouble for the idle ruler before minute 5. 5. The small faults above. 6. Unit types (`force` per army): designed, not in the file.
