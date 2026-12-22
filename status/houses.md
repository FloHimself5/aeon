# js/houses.js: where it stands (22 Dec 2026, stopped early at the user's wish)
Real small buildings for the first two ages (camp and village), made from a people's Style. NOT yet in js/render.js, so the game does not show them yet.

## Hook
`test/houses.hook.js` holds the exact changes as [find, replace] pairs. `node test/houses.hook.js` says whether every place is still found (it was, at the last
check); `node test/houses.hook.js --write js/render.js` inserts them. Pages must load js/houses.js after js/style.js and before js/render.js. Without
AEON.Houses, on `low` devices, for ruins and from age 2.6 on, everything stays as it is now. test/houses.html applies the same hook on the fly.

## Works (seen in screenshots only)
- 12 village buildings (cot, ell, long, high, yard, barn, stall, shop, hall, well, shed, plot) and 6 for camps, for reed, timber, clay, stone, felt and turf.
- On the real globe: one timber village and, in the distance, a camp, without shader errors: shots/houses-village.png.
  Side by side: shots/houses-village-studio.png (older: brighter straw, shadows still crossing the walls), shots/houses-camps-studio.png.
- Triangles close by / middle: homes about 1,200 to 2,500 / 110 to 380, hall up to 3,960 (over the limit of 2,500), camp huts 470 to 1,450 / 115 to 290.
  The globe picture: 18,521 + 4,306 for shadows, 33 draw calls. Making one people's village set took about 100 to 180 ms in node (both detail levels).

## Not tested
Frame time. Building progress, scaffold, dissolve between detail levels, camp turning into village, fire/siege/plague, night, phones, black silhouettes,
snow peoples. There is no test/houses.test.js. Only about three rounds of looking and reworking were done, not the six asked for.

## Known faults
- Town walls and towers are still the old plain boxes and look foreign beside the new houses.
- The hall can stand partly in a river: only the centre of a place is checked for dry ground.
- Large dark shadow shapes on the sea in the globe picture; not checked whether they come from the houses or were there before.
- Camps show most huts from behind in the studio picture; whether fronts face the fire on the globe is not checked.
- Thatched domes look like stacked plates; the hide pattern looks a little like bricks.

## Next, in order
1. Insert the hook, measure the frame time (test/houses.html?view=globe&year=1900&d=1.13&bench, with SLOTS=1 tools/solo.sh, and again with &off).
2. Check dry ground around each building; find the source of the shadows on the sea.
3. Wall, gate and tower pieces per people (kinds 2 and 3, length in iE.y).
4. Watch progress, dissolve and camp to village in motion; write test/houses.test.js (same input same mesh, limits, no NaN).
5. More rounds against shots/reference/, then towns and cities, late ages last.
