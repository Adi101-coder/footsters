"""Build public/players.json (the list the site loads) from data/manifest.json.
Scores come from the fifth column of data/players.tsv: 1 (newer or less-known) to 10 (all-time great).
The FINALE players get 11, so they always come last in a run. Usage: python3 scripts/build_players.py"""
import json, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

FINALE = {'Lionel Messi', 'Cristiano Ronaldo'}  # always the last challengers, in a random order
EXCLUDE = set()  # ids whose photo doesn't show the player clearly

players = [p for p in json.load(open(os.path.join(root, 'data/manifest.json'), encoding='utf-8')) if p['id'] not in EXCLUDE]
for p in players:
    if p['name'] in FINALE:
        p['score'] = 11
    elif p['score'] > 10:
        p['score'] = 10
players.sort(key=lambda p: (-p['score'], p['name']))
json.dump(players, open(os.path.join(root, 'public/players.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(players), 'players')
