# Where everything stands, 22 Dec 2026 (all agents stopped at the user's wish)
REIGN.md is the design. Start: `python3 -m http.server 8000` in the project folder, then http://localhost:8000/reign.html

| Area | Runs in reign.html? | Note |
|---|---|---|
| Rules, js/reign.js | yes; the last rework was never played in the browser | rules.md |
| Controls, js/lead.js | yes; one error in townView of js/reign.js | interface.md |
| Globe, js/render.js (styles, models) | loaded, final version never looked at in the page | globe.md |
| Armies, js/armies.js (15 types, siege machines) | loaded; reign.js sends no unit mix yet | armies.md |
| Decisions, js/choices.js (12) | NO: reign.html must load it before js/reign.js | decisions.md |
| Motion, js/motion.js | NO: `test/motion.patch.py --write` | motion.md |
| Houses, js/houses.js (first two ages) | NO: `node test/houses.hook.js --write js/render.js`, load after style.js | houses.md |
| Independent review, part 1 | part 2 (the decisions) not begun | review-part1.md |

## Next, in this order, by one hand
1. Fix townView; load js/choices.js; play a real decision in the browser.
2. Insert motion, then houses, one at a time; after each: look, console, frame time on a quiet machine.
3. Play fifteen minutes; fix what bores: clearing as filler, repeated requests, slack after minute 7, camera behind mountains, lost speed setting.
4. Review part 2: judge the decisions. Then bundle, publish privately, give the user the link.
Nothing else is added before the user has played and likes it.
