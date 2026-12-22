"""Build public/players.json (the list the site loads) from data/manifest.json.
Scores come from the fifth column of data/players.tsv: 1 (newer or less-known) to 10 (all-time great).
The FINALE players get 11, so they always come last in a run. Usage: python3 scripts/build_players.py"""
import json, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

FINALE = {'Lionel Messi', 'Cristiano Ronaldo'}  # always the last challengers, in a random order
EXCLUDE = set()  # ids whose photo doesn't show the player clearly
# Archived: women players and women's teams stay in data/ (with their photos, credits and stats) but are
# left out of the site. Set to False and rerun this script to bring them back; the site's women options
# (modes, tabs, filters) reappear on their own.
ARCHIVE_WOMEN = True

players = [p for p in json.load(open(os.path.join(root, 'data/manifest.json'), encoding='utf-8'))
           if p['id'] not in EXCLUDE and not (ARCHIVE_WOMEN and p.get('w'))]
for p in players:
    if p['name'] in FINALE:
        p['score'] = 11
    elif p['score'] > 10:
        p['score'] = 10
players.sort(key=lambda p: (-p['score'], p['name']))
json.dump(players, open(os.path.join(root, 'public/players.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(players), 'players')

# Peak teams (data/teams.json, written by hand) -> public/teams.json. Each team's "stars" must be
# players in the game: their photos make up the team's picture.
ids = {p['id'] for p in players}
name_of = {p['id']: p['name'] for p in players}
teams = [t for t in json.load(open(os.path.join(root, 'data/teams.json'), encoding='utf-8')) if not (ARCHIVE_WOMEN and t.get('w'))]
bad = [(t['id'], s) for t in teams for s in t['stars'] if s not in ids]
if bad:
    raise SystemExit(f'teams.json names stars who are not in the game: {bad}')
if len({t['id'] for t in teams}) != len(teams):
    raise SystemExit('teams.json has a duplicate id')
# Team photos (scripts/fetch_team_photos.py): a team with one shows it, cropped around its focus.
tcred_path = os.path.join(root, 'public/team-credits.json')
tcred = json.load(open(tcred_path, encoding='utf-8')) if os.path.exists(tcred_path) else {}
for t in teams:
    t.pop('photo', None)
    if t['id'] in tcred:
        t['photo'] = tcred[t['id']]['focus']
    t['name'] = f"{t['club']} {t['season']}"
    t['starNames'] = [name_of[s] for s in t['stars']]  # shown on the team sheet
    t['team'] = 1
json.dump(teams, open(os.path.join(root, 'public/teams.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(teams), 'teams')
