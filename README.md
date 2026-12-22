# Aeon

A browser game: found one people on a procedurally made planet and rule it as a dynasty, from the first campfire onwards, while other
nations follow plans of their own. One turn is a generation of 30 years. Everything you see and hear is generated: planet, languages,
history, music, letters.

Work in progress.

![Your court](shots/game-court.png)

## Run it
Any static web server in this folder will do, for example `python3 -m http.server 8000`, then open `http://localhost:8000/play.html`.
`index.html` is the older viewer, which only watches a world unfold. There is no build step.
Claude writes replies and scenarios only when the page runs as an artifact on claude.ai; without it the game uses built-in texts.

## Where things are
- `GAME.md` rules of the game and module interfaces, `HOOKS.md` agreements between modules, `CONTRACT.md` technical rules
- `js/` one plain script per module, all on the global `AEON`; the logic modules also run in node
- `test/` run a module's tests with `node test/<module>.test.js`; `node test/qa.mjs` plays the game in headless Chrome
- `tools/bundle.sh` collects the files of a page into `site/`
- `preview-site/`, `options/`, `game-design/` earlier pages from the design phase
