# Globe (js/render.js), as of 22 Dec 2026
Files: js/render.js, test/render.html (test page), js/city.js and test/city.html (street level, on hold, never run).

## Works, and how it was checked
All checks ran in headless Chrome on an M1 Max with made-up works and the test history. reign.html was
only opened with the final file: it reaches the choice of the first fire. No order was given in the real game yet,
and my screenshot tool returned an empty picture there, so nobody has LOOKED at the final renderer inside reign.html.
- Look approved by the user (shots/reference/). Same three views before and after the styles: shots/styles-compare/.
- National styles from js/style.js, tempered in render.js (search TEMPER): plan, sizes, chimneys and most of the roof mix are render's own; the
  style gives roof shape, ornament, openings, wall towers and a lean of colour. Detailed houses have their own small buffer (tickHouses, at most
  5 near towns). Without js/style.js the older houses appear. Approved by the coordinator.
- view.works / showBuilt / showMarks / path / ground / hold / touch / distance / follow / setPlayer. Seen in pictures: settlers, felling, canal, mine,
  all seven buildings; marks cleared, burnt, fire, flooded, green, sick. Run without errors but never looked at: trade, walls, columns
  over the sea, the path line, hold with a real pointer.
- The camera flies to a new order of the player's nation when nobody is steering (tested once).
- Ordered buildings are models from js/forge.js in the nation's colours and rise layer by layer in a scaffold (search 'const mdl'). Granary, harbour,
  school, workshop and, from the steam age, the mine come from the forge library; market, temple and house are recipes inside render.js. They stand
  clear of the town wall, except a harbour that finds no other shore. view.placeModel / removeModel for inventions: checked with two models and
  junk input; the later check for dry ground under the whole footprint was only run, not looked at.
- Shaders: 11 states with js/armies.js loaded, with and without styles and models: all programs link, no GL errors, dispose leaves nothing.
- Speed, 2520x1575, five works, 21 models, js/armies.js loaded, other programs running: three runs. Two were clean: median 16.7 ms, p95 at most
  17.7. ONE WAS BAD: camp p95 33.5 ms, longest frame 106 ms, and the resolution dropped to 2066x1291. The renderer without models was clean in
  the single run straight after it. Probably interference, not proven: measure again on a quiet machine (SLOTS=1 tools/solo.sh).
  If models turn out to be slow: status/render-before-models.js is the last js/render.js without them (styles included).

## Half done, and where
- js/houses.js (agent a06e0844f9bf6e89c) will replace nbM, the detailed mesh. NOTHING of the hook is in render.js yet. Agreed:
  crowd = AEON.Houses.crowd({THREE, low, mat, add, shadow, ground}); ground = surfR(x,y,z). crowd.set([{id, key, style, civ, age, size, year, seed,
  houses:[{p, turn, rank, seed, kind, size}], port, centre, styleB, share, camp}]) when the near towns change; crowd.tick(dt, camera, focus) every
  frame; crowd.town(id, {...}) on growth. Near flag (tCity row 4 .x) stays 0 for ruined towns. Camps (size < .22) are handed over with camp: true
  and the hut places from campSpot(); render's own tents stay until then.
- Asked for by js/armies.js (agent a1b1f8b04930c9c9f), not done: (1) no siege tents of kind 7 when AEON.Armies exists: they stand pink between
  the engines (in layout(), the loop that plants kind 7); (2) add troops.clearings() to the marks of the rules, twice a second, before setMarks().

## Known to be ugly or wrong
- Camps look the same in every nation; only colour differs.
- The mark 'fire' has no flames or smoke. There is no rain. Ages after about tech 11 have no look of their own.
- Wall segments step on slopes; some city houses overlap; two peoples starting close together: markers never checked.
- Not tested: a base M1, real phones, a history that grows for a long time.

## Next, in order
1. Play the real game (reign.html loads js/style.js and js/forge.js now) and look at works, marks and armies there.
2. The two requests of js/armies.js above (about ten lines).
3. The hook for js/houses.js, camps first.
4. Flames and smoke for 'fire', rain, then the late ages.

## Tests and pictures
test/render.html?armies=1&year=3000 (styles=0 turns styles and models off). shots/detail-*.png, works-*.png, models-in-*.png.
Rule: write larger changes to a copy, check it, then replace js/render.js in one step.
