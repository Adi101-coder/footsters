# FootyMash

Pick the better footballer, two at a time. The one you pick stays on, the other is out, and the challengers get tougher until one champion is left.

- **Like for like**: goalkeepers face goalkeepers, defenders face defenders, midfielders face midfielders, forwards face forwards, and women face women
- **Challengers climb** from newer names up to the all-time greats, one position at a time, with forwards last
- **The finale**: Lionel Messi and Cristiano Ronaldo are always the last two, in a different order each run
- **No repeats**: every player gets exactly one shot per run, and at most 6 players whose careers ended before 2000 turn up (except in Legends mode)
- **A number after every pick**: a short note names a career number (league goals or appearances, international caps or goals) where the player you didn't pick had the edge
- **Famous moments**: when two players with history meet, a "btw you know what" note tells the story
- **Modes**: all players, playing today, legends, Brazil vs Argentina, women's football, or a single position
- **Crowd votes and a champion card**: after each pick a bar shows how many people made the same call, and the champion gets a shareable image

## Stack

React 19 + React Router, built with Vite. The site is static. One Vercel serverless function (`api/vote.js`) records crowd votes in Upstash Redis.

| Path | What it is |
| --- | --- |
| `src/lib/engine.js` | The whole game as plain functions: building a run, choosing challengers, picks, stat notes. Tested in `engine.test.js` |
| `src/pages/Play.jsx` | The game page (click a card, or ← → keys; S skips a pair). The run is saved in localStorage |
| `src/pages/Home.jsx`, `Players.jsx`, `About.jsx` | Home, searchable player gallery, about page with photo credits |
| `src/lib/shareCard.js` | Draws the 1080×1350 champion card on a canvas |
| `api/vote.js` | `POST /api/vote {w, l}`: records a pick, returns the head-to-head counts |
| `public/` | `players.json`, `stats.json`, `credits.json`, `rivalries.json` and `img/` |

## Run it

```sh
npm install
npm run dev      # http://localhost:5190
npm test         # engine tests
npm run build    # static site in dist/
```

The crowd-vote line only appears when `/api/vote` works, which needs Vercel and an Upstash Redis store (connect one in the project's Storage tab). Without it the game works fine and just doesn't show the line.

## Data

| File | Contents |
| --- | --- |
| `data/players.tsv` | Wikipedia title, name, country, position, career standing (1–10) and `w` for women |
| `data/manifest.json` | Players whose free photo downloaded |
| `public/players.json` | The list the site loads (`scripts/build_players.py`); the finale players get standing 11 |
| `public/stats.json` | League apps and goals, international caps and goals, career span, from Wikipedia infoboxes |
| `public/credits.json` | Author, licence and Commons source for every photo |
| `public/rivalries.json` | Famous moments between pairs of players, written by hand |

To add players or change the order, edit `data/players.tsv`, then:

```sh
python3 scripts/fetch_photos.py    # photos + credits for new rows (keeps existing photos)
python3 scripts/build_players.py   # rebuild public/players.json
python3 scripts/fetch_stats.py     # refresh public/stats.json
```

After changing who's in the game or the order, bump `KEY` in `src/pages/Play.jsx` so saved runs restart. After changing photos, bump `IMGV` in `src/lib/data.js`.

## Credits and licence

The code is released under the MIT licence. The player photos in `public/img/` are **not** covered by it: each comes from Wikimedia Commons under its own free licence (CC BY, CC BY-SA, CC0 or public domain) and is credited on the About page, with details in `public/credits.json`.

Career standings are a fan's judgement, not official rankings. FootyMash is a fan-made project and isn't affiliated with FIFA, any league, club or player.
