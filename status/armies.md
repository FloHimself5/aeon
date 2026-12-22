# Armies: js/armies.js (22 Dec 2026)
Files: js/armies.js, test/armies.html, test/armies.scenes.js (parameters are explained in its first lines and beside each scene), four new units in js/ages.js.

## Works (seen in headless pictures of the real renderer, no console or shader errors)
- Small men, one figure per man up to 150, then a rising curve. Companies hold, break, flee; reserves fill gaps.
- Faded dyed wool, leather, linen and fur; rounder bodies; captain and carts closer to the line.
- Types: warband, slinger, hunter, spears, shield wall, swords, archers, crossbows, pikes, ruler's guard, light riders, horse archers, chariots, elephants, knights.
  Knights gather, charge the flank, crash and fall back; riders sweep; archers loose together.
- Siege: ring with a gap to the wall; trunk, ram, ladders, wheeled shields, catapult, trebuchet, siege tower, earth ramp, built in stages; stones hit and rubble grows.
  A sortie that goes well burns the engines. Trees in the ring fall through `clearings()`.
- Also looked at: 40 against 30, siege with 40 men, lost battle, camp, sea battle, battle of age 5.
- js/ages.js: swordsmen, knights, rams, trebuchets. 40 units is the ceiling. test/ages.test.js: all 8995 checks pass.
- dispose(): 59 of 59 and 75 of 75 watched objects freed (battle, siege).

## Times (extra ms per frame, median, 1280x800, WHILE OTHER BROWSERS RAN, so only a rough guide)
- 400 against 300: 1.5 to 1.7 with 60 full models (now), 2.0 to 2.2 with 100. Limit of 1 ms MISSED. JS 0.1. The version before types and machines: 0.54, on a quieter machine.
- With 100 full models: siege of 400 men 1.6; 4 armies, 1,512 figures 3.1 (target 1.5, missed); 40 against 30 1.2; phone size, low detail (30 full models) 0.6.

## Known to be wrong or half done
- Hats of one people look alike and hide the types from above; swords and archers are hard to tell apart in the line-up.
- The wall itself does not break: rubble and dust are laid over the wall of js/render.js.
- Engines reach a fixed radius (WALL = 0.86 of the town), so they can stand beside or inside houses outside the wall. A town without walls gets the same siege.
- Crews are part of the engine model; men in the companies are hidden to make up for them, only roughly.
- Bombards are built but were seen only in the line-up, never in a siege. No trenches beyond the ground mark and stakes. Field guns are the old ones.

## Not tested
troops.pick(), js/reign.js with this version, new route in mid-march, live sea fight, landing and night siege since the change to companies, real-time run, dispose() during a march.

## Next, in order
1. js/render.js: leave out its own siege tents (kind 7) when the troops layer exists, and add troops.clearings() to the marks. Asked its author; no answer yet.
2. Play a siege and a battle in reign.html; js/reign.js sends no `force`, so units follow the people's age only. Send Ages.army() as `force` to show real types.
3. Measure on a quiet machine (SLOTS=1), then cut vertex work: one soft shadow per company, fewer hat variants in the full models.
4. Different hats per type.
5. Add x, men, mode, fight, clearings() and the unit words to HOOKS.md.
