# Footsters

Pick the better footballer, two at a time. The one you pick stays on, the other is out, and the challengers get tougher until one champion is left.

- **Like for like**: goalkeepers face goalkeepers, defenders face defenders, midfielders face midfielders, forwards face forwards, and women face women
- **Challengers climb** from newer names up to the all-time greats, one position at a time, with forwards last
- **The finale**: Lionel Messi and Cristiano Ronaldo are always the last two, in a different order each run
- **No repeats**: every player gets exactly one shot per run, and at most 6 players whose careers ended before 2000 turn up (except in Legends mode)
- **A number after every pick**: a short note names a career number (league goals or appearances, international caps or goals) where the player you didn't pick had the edge
- **Famous moments**: when two players with history meet, a "btw you know what" note tells the story
- **Modes**: all players, playing today, legends, Brazil vs Argentina, women's football, or a single position
- **Leaderboard**: every pick is a vote. The game page shows the top players, a live feed of picks ("Baller10 from India picked Messi over Ronaldo", or "Someone" if they gave no name) and the top countries; `/leaderboard` has the full ranking with win rates
- **Crowd votes and a champion card**: after each pick a bar shows how many people made the same call, and the champion gets a shareable image
- **Straight into the game**: `/` is the game; there's no landing page

## Two games

- **Players** (`/`): who's the better footballer, position against position.
- **Peak teams** (`/teams`): legendary sides such as Barcelona 2008–09 or Argentina 2022. Clubs face clubs, national teams face national teams, women's teams face each other. After each pick you get a fact about the team you knocked out.

Both share the vote API and the leaderboard (which has a Peak teams tab).

## Votes: Supabase

Votes live in Supabase Postgres. `supabase/migrations/` creates the tables and two functions,
`record_vote` and `leaderboard`; the Vercel functions in `api/` call them with the server-only key.
Visitors' browsers never reach the database (row-level security on, no policies, functions limited to
`service_role`). IPs are stored only as a salted hash, for the rate limit of 90 picks a minute.

Setup:
1. Create a Supabase project (or add Supabase from Vercel → Storage, which fills in the env vars).
2. Supabase → SQL Editor: paste and run each file in `supabase/migrations/`, oldest first
   (`20261221000000_votes.sql`, then `20261222000000_ratings.sql` for ratings and champions,
   then `20261223000000_names.sql` for voter names, then `20261224000000_country_count.sql`
   for the number of countries voting, then `20261225000000_recent_votes.sql` for the latest 100 votes,
   then `20261226000000_online_5min.sql` to count visitors of the last 5 minutes as online).
3. Vercel → Settings → Environment Variables: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and
   `IP_SALT` (see `.env.example`), then redeploy.

Without them, `npm run dev` and the tests use an in-memory stand-in (`api/_lib/memory.js`), and a
deployed site refuses votes with an error in the function logs. `api/_lib/sql.test.js` runs the real
migration in PGlite.

## Stack

React 19 + React Router, built with Vite. The site is static, plus two Vercel serverless functions (`api/vote.js`, `api/leaderboard.js`) that keep votes in Supabase Postgres.

| Path | What it is |
| --- | --- |
| `src/lib/engine.js` | The whole game as plain functions: building a run, choosing challengers, picks, stat notes. Tested in `engine.test.js` |
| `src/pages/Play.jsx` | The game page (click a card, or ← → keys; S skips a pair). The run is saved in localStorage |
| `src/pages/Leaderboard.jsx` | Full community ranking, countries and live feed |
| `src/pages/Players.jsx`, `About.jsx` | Searchable player gallery, about page with photo credits |
| `src/components/BoardPanels.jsx`, `src/lib/board.js` | Top players / live votes / top countries panels, polled every 10 s |
| `src/lib/shareCard.js` | Draws the 1080×1350 champion card on a canvas |
| `api/vote.js` | `POST /api/vote {w, l, u, n}`: records a pick (head-to-head, leaderboard, feed, country), returns the head-to-head counts |
| `api/leaderboard.js` | `GET /api/leaderboard`: ranked players, countries, latest 20 picks, today's and total votes |
| `api/_lib/` | Vote logic (`votes.js`), the Supabase connection (`db.js`) and the in-memory stand-in for dev and tests (`memory.js`) |
| `public/` | `players.json`, `stats.json`, `credits.json`, `rivalries.json` and `img/` |

## Run it

```sh
npm install
npm run dev      # http://localhost:5190
npm test         # engine and vote API tests
npm run build    # static site in dist/
```

In `npm run dev` the API runs inside the Vite server with an in-memory store, so the leaderboard works locally (and resets when the server restarts; local votes count as India, or set `DEV_COUNTRY`). On Vercel, votes go to Supabase (see Votes: Supabase above); voters' countries come from Vercel's IP country header.

## Data

| File | Contents |
| --- | --- |
| `data/players.tsv` | Wikipedia title, name, country, position, career standing (1–10) and `w` for women |
| `data/manifest.json` | Players whose free photo downloaded |
| `public/players.json` | The list the site loads (`scripts/build_players.py`); the finale players get standing 11 |
| `data/teams.json` | Peak teams for `/teams`, written by hand: club and season, trophies, a one-line fact, and the `stars` (player ids) whose photos make up the team's picture. `build_players.py` checks every star exists and writes `public/teams.json` |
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

## Archived: women's football

Women players and women's teams are archived: they stay in `data/` (with photos, credits and stats) but
`scripts/build_players.py` leaves them out of the site while `ARCHIVE_WOMEN = True`. To bring them back,
set it to `False` and run `python3 scripts/build_players.py`; the women's modes, tabs and filters reappear
by themselves.

## Credits and licence

The code is released under the MIT licence. The player photos in `public/img/` are **not** covered by it: each comes from Wikimedia Commons under its own free licence (CC BY, CC BY-SA, CC0 or public domain) and is credited on the About page, with details in `public/credits.json`.

Career standings are a fan's judgement, not official rankings. Footsters is a fan-made project and isn't affiliated with FIFA, any league, club or player.
