"""Read career numbers from each player's Wikipedia infobox (Template:Infobox football biography) into
public/stats.json: {id: {first, last, apps, goals, caps, intl}}
  apps/goals  senior club league appearances and goals (summed over the clubs rows)
  caps/intl   senior international caps and goals (youth, Olympic and B teams are ignored)
  first/last  first and last year of the senior career ("present" counts as this year)
Run after scripts/fetch_photos.py. Usage: python3 scripts/fetch_stats.py"""
import datetime, json, os, re, subprocess, time, urllib.parse

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
UA = 'footsters-builder/1.0 (fan-made hobby site)'
NOW = datetime.date.today().year


def api(params):
    url = 'https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode({**params, 'format': 'json', 'formatversion': 2})
    for i in range(8):
        out = subprocess.run(['curl', '-s', '--max-time', '90', '-A', UA, url], capture_output=True).stdout
        try:
            return json.loads(out)
        except Exception:  # usually "too many requests": back off for longer each time
            print('  waiting, Wikipedia asked us to slow down', flush=True)
            time.sleep(30 * (i + 1))
    raise SystemExit('Wikipedia API failed')


def infobox(text):
    i = text.lower().find('{{infobox football biography')
    if i < 0:
        return {}
    depth, j = 0, i
    while j < len(text):
        if text.startswith('{{', j):
            depth += 1; j += 2; continue
        if text.startswith('}}', j):
            depth -= 1; j += 2
            if depth == 0:
                break
            continue
        j += 1
    body = text[i + 2:j - 2]
    parts, depth, cur, k = [], 0, '', 0
    while k < len(body):  # split on top-level pipes only
        two = body[k:k + 2]
        if two in ('{{', '[['):
            depth += 1; cur += two; k += 2; continue
        if two in ('}}', ']]'):
            depth -= 1; cur += two; k += 2; continue
        if body[k] == '|' and depth == 0:
            parts.append(cur); cur = ''; k += 1; continue
        cur += body[k]; k += 1
    parts.append(cur)
    box = {}
    for p in parts[1:]:
        if '=' in p:
            key, val = p.split('=', 1)
            box[re.sub(r'[\s_]+', '', key.lower())] = val.strip()
    return box


def clean(v):
    v = re.sub(r'<ref[^>]*/>|<ref[^>]*>.*?</ref>', '', v or '', flags=re.S)
    v = re.sub(r'<!--.*?-->', '', v, flags=re.S)
    v = re.sub(r'\{\{[^{}]*\}\}', '', v)
    v = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', v)
    return re.sub(r'<[^>]+>', '', v).strip()


def num(v):
    m = re.search(r'\d[\d,]*', clean(v))
    return int(m.group().replace(',', '')) if m else None


def years(v):
    v = clean(v)
    ys = [int(y) for y in re.findall(r'\b(1[89]\d\d|20\d\d)\b', v)]
    if re.search(r'[–-]\s*$', v) or 'present' in v.lower():
        ys.append(NOW)
    return ys


YOUTH = re.compile(r'\bU-?\d|under-?\d|olympic|\bB\b|youth|amateur|\bXI\b', re.I)


def stats(box):
    apps = goals = 0
    ys = []
    seen = False
    for n in range(1, 40):
        if f'clubs{n}' not in box:
            continue
        ys += years(box.get(f'years{n}', ''))
        c, g = num(box.get(f'caps{n}', '')), num(box.get(f'goals{n}', ''))
        if c is not None:
            apps += c; goals += g or 0; seen = True
    caps = intl = None
    for n in range(1, 20):
        team = clean(box.get(f'nationalteam{n}', ''))
        if not team or YOUTH.search(team):
            continue
        ys += years(box.get(f'nationalyears{n}', ''))
        c, g = num(box.get(f'nationalcaps{n}', '')), num(box.get(f'nationalgoals{n}', ''))
        if c is not None and (caps is None or c > caps):
            caps, intl = c, g or 0
    out = {}
    if ys:
        out['first'], out['last'] = min(ys), max(ys)
    if seen:
        out['apps'], out['goals'] = apps, goals
    if caps is not None:
        out['caps'], out['intl'] = caps, intl
    return out


players = json.load(open(os.path.join(root, 'data/manifest.json'), encoding='utf-8'))
titles = {}
for line in open(os.path.join(root, 'data/players.tsv'), encoding='utf-8'):
    c = line.rstrip('\n').split('\t')
    if len(c) > 1:
        titles[c[1]] = c[0].replace('_', ' ')
want = {titles[p['name']]: p['id'] for p in players}


result, ts = {}, list(want)
for i in range(0, len(ts), 10):  # one request at a time, 10 articles each: Wikipedia rate-limits bursts
    d = api({'action': 'query', 'titles': '|'.join(ts[i:i + 10]), 'prop': 'revisions', 'rvprop': 'content',
             'rvslots': 'main', 'redirects': 1})
    back = {}
    for n in d['query'].get('normalized', []):
        back[n['to']] = n['from']
    for n in d['query'].get('redirects', []):
        back[n['to']] = back.get(n['from'], n['from'])
    for pg in d['query']['pages']:
        t = back.get(pg['title'], pg['title'])
        if t in want and 'revisions' in pg:
            s = stats(infobox(pg['revisions'][0]['slots']['main']['content']))
            if s:
                result[want[t]] = s
    print(f'{min(i + 10, len(ts))}/{len(ts)}', flush=True)
    time.sleep(3)
json.dump(result, open(os.path.join(root, 'public/stats.json'), 'w'), separators=(',', ':'))
print('stats for', len(result), 'of', len(players), 'players')
print('missing:', [p['id'] for p in players if p['id'] not in result])
