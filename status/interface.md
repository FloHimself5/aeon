# Interface of the immortal ruler (reign.html, css/reign.css, js/lead.js): state on 22 Dec 2026

Start: `python3 -m http.server 8000` in the project folder, then http://localhost:8000/reign.html (`?seed=marrow` for a fixed world, `?why` for the untested cause chain).
Tests: `tools/solo.sh node test/lead.drive.mjs [--only=desk,phone] [--out=dir]`; decisions with stand-in rules: `--stub --only=ddesk,dphone`.

## Works, and how it was checked
- By script at 1440x900 and 390x844 with the real js/reign.js: founding, orders beside the place, drawn way, typed word, small petitions, pause, saving and reopening. All passed.
  The last run logged one error, see "Open" 1. 60 frames a second.
- Weighty decisions (camera glide, time at a crawl, quieter light, two answers with + and -, look back): only with test/reign.stub.js, because js/choices.js does not exist. Passed.
- Played by hand-written steps through real clicks, seed marrow, about 14 of the 15 minutes (year 0 to about 200), at normal and second speed. The last minute was cut off by the stop.
  Some moves were chosen by a simple rule (first answer), so it is not the same as a person playing.
- During the play the page showed the law check before a typed law counts, news at the edge, and progress rings.

## Where it was boring, confusing or annoying
Good: the first 25 seconds, and minutes 4 to 6 (my attack brings them to my gate, the walls stand in time, the war dies out).
1. From about minute 7 it drags: I only answer, nothing presses. Food stays near 3 years, gold climbs from 6 to 80, loyalty stays near 80.
2. The main town hardly looks bigger from 41 to over 100 people.
3. The same request came three times ("open the road", "never to attack you"), the rats and cats even more often.
4. "The roofs will not stand another wind" is answered with "Raise a dike". A leader spoke after his death was reported.
5. The camera went to a battle and a mountain stood in front of it (shots/reign-behind-mountain.png).
6. After a serious event the speed drops to normal and stays there. I had to press the second speed again each time.
7. The light at the edge for a waiting petitioner is easy to miss. I overlooked one for about half a minute.
8. "Settle here: too close" does not say how far is far enough.

## Open
1. js/reign.js, townView: throws "reading 'name'" for an own town that has no leader yet, because it takes the branch for foreign towns. The page survives, but the line about the town is missing.
2. "Why?" back to the player's own order: written, never run in a browser, therefore only with `?why`. Without it a sentence shows one cause.
3. A neighbour's character and grudges on tapping: not begun, waits for the field from js/reign.js.
4. Untested: sound by ear, words through Claude, the end of the game, tapping an army, named places (reign.places), an idea shown at its place, real touch devices, the phone with the newest changes.

## Next, in this order
1. Fix townView. 2. Try `?why`, then make it the default. 3. Connect js/choices.js and play a real decision. 4. Return to the chosen speed after an event. 5. Stronger light for petitioners.
6. Camera: step back or turn when a mountain hides the place. 7. Neighbour's character. 8. Play 15 minutes again, by a person.
