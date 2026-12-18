# The Ninth Harbour — 288 cards · 18 rival keepers · 9 harbours · 36 relics · 24 weathers · 12 endings · 6 modes

![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/kansudo/best-card-game-20261218-0000/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/kansudo/best-card-game-20261218-0000/reward.svg)

**288 unique cards · 18 rival keepers · 9 campaign harbours · 36 relics · 24 weathers · 12 endings (6 victory, 6 defeat) · 6 modes.**

An entry for the make.fun bounty [Make the best card game](https://make.fun/competitions/best-card-game-20261218-0000).

A lighthouse keepers' card duel. Each round the rival keeper commits to a shown intent — suit and lane markers you can read — and you answer card by card across three lanes (the Quay, the Tower, the Roads), then ring the bell and watch the lanes clash. Flame beats Stone beats Gale beats Tide beats Flame; weather, lane ground, combos and relics all feed one readable power number per card. Sink the rival's light before yours goes out.

## What's inside

- **288 cards**: 4 suits (Flame ▲, Stone ■, Gale ◆, Tide ● — colour *and* shape) × 12 ranks (Candle to the Ninth Light) × 6 callings (Keeper shields, Gull draws, Netter snares, Bellringer peals to other lanes, Chartmaker banks oil, Emberhand burns straight at the rival light). Every card has a unique name, cost, power, effect and drawn SVG face.
- **18 rival keepers** across **9 harbours**, each with a suit affinity, a light total, a quote and a mind (aggression / caution / trickery / greed) that bends which plan their AI commits to. Their intent is shown before you play, so every rival choice can be countered — and they read back, remembering the suits you commit and leaning toward the suit that counters your favourite. The table shows both keepers' hands (the rival's as a fan of card backs), physical deck and discard piles with counts, lights, oil and score.
- **Combos four ways**: suit chains, twin ranks, calling synergy and harbour runs (three consecutive ranks), paid as direct light damage.
- **36 relics** (9 rule families × 4 suits) drafted between campaign duels — cheaper suits, stronger counters, lane-win healing, draw engines and more — plus card drafts that grow your deck from the full 288.
- **24 weathers**: every suit pair in mild and wild form; wild weather adds fog (intent lanes hidden), calm (+1 oil), swell (Roads damage doubles) or still air (no combos).
- **6 modes**: Campaign, Quick Duel, Daily Tide (seeded), Hardcore Crossing (light carries over), Draft Crossing (draft 15, then duel) and Puzzle Lanterns (9 fixed hands, one round each: sink the rival light or yours goes out — the hint search hunts the lethal line).
- **12 endings** in a gallery — 6 victory, 6 defeat — plus a hint search that evaluates your legal plans against the shown intent, synthesised WebAudio harbour sounds (no audio files), deal/flip/clash animation, full keyboard play (1–8 pick, Q/W/E lanes, H hint, Enter clash) and progress saved in `localStorage`.

## Play

Serve this folder with any static HTTP server and open `game/index.html` through it in a desktop browser — for example `python3 -m http.server` from the repository root, then visit `http://localhost:8000/game/`. The game is built from ES modules, which browsers refuse to load from `file://`, so opening the file directly will not work; once served it plays fully offline from its own files, keyboard and mouse, with no network request beyond the local server.

## Layout (one file, one role)

- `game/index.html` + `game/src/style.css` — page and night-harbour table styling
- `game/src/data.js` — suits, counter wheel, callings, lanes, modes
- `game/src/cards.js` — the 288-card pool, seeded RNG, deck building
- `game/src/world.js` — 18 rivals, 9 harbours, 24 weathers, 36 relics, 12 endings
- `game/src/engine.js` — pure duel rules: legal plays, effective power, combos, clash
- `game/src/ai.js` — rival intent planning, player hint search, AI-vs-AI simulation
- `game/src/render.js` — card faces (inline SVG), duel table, title screen
- `game/src/screens.js` — harbour chart, draft, rival select, endings, win/loss results
- `game/src/audio.js` — synthesised bells and card sounds
- `game/src/main.js` — controller: modes, campaign run, input, saved progress, `?shot=` states
- `tests/ninth-harbour.test.mjs` — density counts (288/18/9/36/24/12/6), engine rules, combos, relics, intent legality, search state-immutability, rival read-back, all 9 puzzles sunk by the hint line and 24 simulated duels. Run `node --test tests/ninth-harbour.test.mjs` — 14/14 passing.
- `main.ts` — Node 22 entry program: copies `game/` + `screenshots/` to the output and writes `dossier.json` via `vendor/makefun-game.ts` (copied from the kit unchanged).

## Screenshots

1. `screenshots/1-cover.jpg` — title screen with the density banner and all 6 modes.
2. `screenshots/2-duel.jpg` — mid-duel: rival intent markers, rival hand fan, both deck/discard piles, lights, weather, combos.
3. `screenshots/3-draft.jpg` — campaign draft: three cards from the 288 and three relics.
4. `screenshots/4-victory.jpg` — the two shores: VICTORY with the lit lighthouse beside DEFEAT with the dark one, plus all 12 endings.

MIT licensed — see `LICENSE`.
