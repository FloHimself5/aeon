# Motion: where it stands (22 Dec 2026)
js/motion.js is finished as a library and passes test/motion.test.js. IT IS NOT CONNECTED: no other file calls it yet, so the game itself still
moves as before. The calls are ready in test/motion.patch.py and were tried on a copy of the game (state of 23:32), not on the running one.
Video: shots/motion.mp4 (24 s, left before, right with the calls). Picture: shots/motion-before-after.jpg.

## Faults found, the most disturbing first (seed ember, 60 steps a second)
1. White-out. A ring made for the view from orbit (view.pulse) covers the whole screen close up, exactly when a building is finished or a forest
   is cleared: mean brightness change 37.6 of 255 from one picture to the next. It hides the thing the player waited for.
2. At the fastest speed people run 40 to 80 pixels per step, too fast to follow. NOT SOLVED: needs a decision (below).
3. Camera sent elsewhere during a flight: stops dead and starts again (30 pixels per step at once). During a press it flew on under the finger.
4. People, piles and scaffolds pop: 290 cases in 10 s of fast time, 62 in the army scene, 45 when settlers set out; the scaffold vanishes in one step.
5. Panels: choices, naming, title, year and the four numbers vanish or appear in one step. A sentence jumps 263 pixels when it changes sides.
6. Seen in the pictures, not measured: a granary is hard to notice while it is built; settlers on the river road are small and hard to see.
7. js/lead.js now draws progress rings over works; REIGN.md wants progress on the thing itself.
Also met: tapping the first town throws in js/reign.js townView, "Cannot read properties of undefined (reading 'name')" (state of 23:32).

## Ready to insert: python3 test/motion.patch.py (checks), --write (inserts)
- reign.html: the script tag, before js/world.js.
- js/render.js: pulses one fifth as wide and fainter close up; flyTo, touched, pointerdown and tick use Motion.camera; wk.tick sends each instance
  buffer through Motion.troupe, finished works hand over to the built model.
- js/lead.js, css/reign.css: Motion.frame each frame; choices and naming fold away; numbers count; sentences slide when they change sides.
  test/lead.drive.mjs expects #choices to be hidden at once after Escape: it now takes 0.13 s, let that check wait 200 ms.

## Measured on the copy, before -> after
| | before | after |
|---|---|---|
| greatest picture change, granary finished | 37.6 | 4.5 |
| greatest picture change, forest cleared | 20.3 | 2.3 |
| camera sent elsewhere in flight, change of speed per step | 29.8 px | under 14.9 px (the largest left is the test's own drag) |
| figures popping: growing / settlers / clearing / building / army | 290 / 45 / 38 / 30 / 62 | 8 / 4 / 0 / 10 / 32 |
| panels popping, first fire | 4 | 1 |
| panels popping, choices | 4 | 4 by the measure; they now fade in 0.17 s and out in 0.13 s, but choices for another place still replace the old at once |
| figures jumping, growing and pause (fault 2) | 5692 / 998 | 5909 / 1014, not better |
Cost in node: 700 figures 0.03 to 0.04 ms, camera, pace and twelve sites 0.002 ms a frame. The troupe is made for a few hundred entries.
NOT measured: frame rate in the browser with the calls in. Phones, reduced motion and the current js files with the calls in were not run.

## Built but used nowhere yet
Motion.births and Motion.GLSL (a model rises piece by piece from the ground), Motion.stage (what is seen at 0, 25, 50, 75, 100 % of build, clear, canal,
field, village; words in STAGES[..].say), joy, share, travel, meter, line. Tested in node only; nobody has seen them on the globe.
Not made: test/motion.html. Not recorded: a canal, borders, seasons, a new village from the first hut, fields.

## Next, in this order
1. Run the patch, then test/lead.drive.mjs and a frame rate measurement with SLOTS=1 tools/solo.sh.
2. Decide fault 2. Proposal: at the two faster speeds draw only the banner, the carts and the worn way of a column, people again at normal speed.
3. Buildings by Motion.births (attribute aRise) with scaffold, piles and people from Motion.stage("build"); then forest, canal, fields, village.
4. test/motion.html; record the missing scenes.

## Tools
tools/solo.sh node test/motion.record.mjs --out=dir [--root=copy] [--nopics] plays ten scenes on a clock of its own (always all scenes: with --only the
story takes another course and cannot be compared); node test/motion.measure.mjs dir lists pops, jumps and kicks. test/motion.spy.js is their probe.
