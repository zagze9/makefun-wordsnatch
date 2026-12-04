# makefun-wordsnatch

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/zagze9/makefun-wordsnatch/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/zagze9/makefun-wordsnatch/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Wordsnatch — nothing on the table stays yours.** A turn-based word game against Rex, the
house table-hound. On your turn do exactly one of:

- **FLIP** — turn the next tile face up into the centre pool (a pass once the bag is empty);
- **CLAIM** — spell a word of 3+ letters straight out of the pool;
- **SNATCH** — the twist: take *any* word already on the table, yours or Rex's, rearrange **all**
  of its letters, add at least one tile from the pool, and make a new dictionary word. The word
  changes boards — even Rex's. TALES + L becomes STALL, and it is yours now.

Two passes in a row with an empty bag end the game; the taller word pile wins. Every move — and
every refused move, with the exact reason — lands in the play-by-play panel, so the rules stay
readable while you play. The how-to-play panel shows the rules, the controls and the twist from
the first click.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 (any static file server pointed at `game/` works too — the game
is plain files: no build step, no network, no install). Type a word and press Enter, click any
word chip on the table to load it as a steal, or click FLIP A TILE / PASS.

## How it is built

- `game/` — the whole game as static ES modules: `engine.js` (state machine), `rules.js`
  (word checks with plain-language refusals), `rex.js` (the house player's brain),
  `bag.js`/`random.js` (a 98-tile bag on one seeded stream), `render.js` (the DOM picture of the
  state), `shots.js` (the screenshot scenes), `main.js` (boot and the turn loop), and
  `vendor/wordlist.min.js` (a 35k-word English list, vendored).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the vendored make.fun library.
- `screenshots/` — real renders of the game in a browser: the how-to screen, a mid-game with a
  snatch on the log, and the end of a round.

---

<sub>Entered on [make.fun](https://make.fun/?ref=xf9vrch5&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
