"""Download a free-licence Wikipedia lead photo for every player in data/players.tsv into public/img/,
and write data/manifest.json (players who have a photo) and public/credits.json (author, licence, source).

Only free images are used: the pageimages API is asked for free lead images only (pilicense=free),
and pages that don't describe a footballer are skipped. Downloads use curl, because Python's SSL
fails on some Macs. Photos already downloaded are kept. Usage: python3 scripts/fetch_photos.py"""
import html, json, os, re, subprocess, time, unicodedata, urllib.parse

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
UA = 'footsters-builder/1.0 (fan-made hobby site)'
IMG = os.path.join(root, 'public', 'img')
os.makedirs(IMG, exist_ok=True)


def curl(url, out=None):
    args = ['curl', '-s', '-L', '--max-time', '40', '-A', UA, url] + (['-o', out] if out else [])
    return subprocess.run(args, capture_output=True).stdout


def api(params):
    url = 'https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode({**params, 'format': 'json', 'formatversion': 2})
    for i in range(6):
        try:
            return json.loads(curl(url))
        except Exception:
            time.sleep(4 * (i + 1))
    raise SystemExit('Wikipedia API failed')


def pid(name):
    """Player id: the name without accents, lowercased and dashed ("Kylian Mbappé" -> kylian-mbappe)."""
    plain = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', plain).strip('-')


rows = []
for line in open(os.path.join(root, 'data/players.tsv'), encoding='utf-8'):
    if not line.strip():
        continue
    c = line.rstrip('\n').split('\t')
    rows.append(dict(title=c[0].replace('_', ' '), name=c[1], country=c[2], pos=c[3], score=int(c[4]), w=len(c) > 5 and c[5] == 'w'))

# 1. Lead image and short description for every page, 50 titles at a time.
info = {}
for i in range(0, len(rows), 50):
    chunk = rows[i:i + 50]
    d = api({'action': 'query', 'titles': '|'.join(r['title'] for r in chunk), 'prop': 'pageimages|description',
             'piprop': 'thumbnail|name', 'pithumbsize': 500, 'pilicense': 'free', 'redirects': 1})
    q = d['query']
    back = {}
    for n in q.get('normalized', []):
        back[n['to']] = n['from']
    for n in q.get('redirects', []):
        back[n['to']] = back.get(n['from'], n['from'])
    for pg in q['pages']:
        t = back.get(pg['title'], pg['title'])
        info[t] = pg
    time.sleep(1)

# 2. Download the photos.
manifest, files = [], {}
for r in rows:
    id_ = pid(r['name'])
    pg = info.get(r['title'], {})
    desc = (pg.get('description') or '').lower()
    if pg.get('missing'):
        print(id_, 'NO PAGE', r['title'], flush=True); continue
    # Disambiguation pages and name lists mean the title in players.tsv is wrong. (Not every
    # footballer's description says football: George Weah is "President of Liberia".)
    if 'topics referred to' in desc or 'disambiguation' in desc or desc == 'name list':
        print(id_, 'WRONG TITLE (disambiguation)', r['title'], flush=True); continue
    if not any(k in desc for k in ('football', 'soccer')):
        print(id_, 'note: description is', repr(desc), flush=True)
    if 'pageimage' not in pg or 'thumbnail' not in pg:
        print(id_, 'NO FREE PHOTO', flush=True); continue
    path = os.path.join(IMG, id_ + '.jpg')
    ok = os.path.exists(path) and open(path, 'rb').read(3) == b'\xff\xd8\xff'
    for attempt in range(3):
        if ok:
            break
        curl(pg['thumbnail']['source'], path)
        head = open(path, 'rb').read(4) if os.path.exists(path) else b''
        if head[:4] in (b'\x89PNG', b'RIFF') or head[:3] == b'GIF':  # convert to JPEG
            subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '85', path, '--out', path], capture_output=True)
        ok = os.path.exists(path) and open(path, 'rb').read(3) == b'\xff\xd8\xff'
        if not ok:
            if os.path.exists(path):
                os.remove(path)
            time.sleep(5 * (attempt + 1))
        time.sleep(1)
    if not ok:
        print(id_, 'DOWNLOAD FAILED', flush=True); continue
    files[id_] = pg['pageimage']
    m = dict(id=id_, name=r['name'], country=r['country'], pos=r['pos'], score=r['score'])
    if r['w']:
        m['w'] = 1
    manifest.append(m)

json.dump(manifest, open(os.path.join(root, 'data/manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('photos', len(manifest), 'of', len(rows), flush=True)

# 3. Author, licence and source page of each photo, from Commons metadata.
strip = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s or ''))).strip()
credits, items = {}, list(files.items())
for i in range(0, len(items), 40):
    chunk = items[i:i + 40]
    d = api({'action': 'query', 'titles': '|'.join('File:' + f for _, f in chunk), 'prop': 'imageinfo', 'iiprop': 'extmetadata|url'})
    byfile = {}
    for pg in d['query']['pages']:
        ii = (pg.get('imageinfo') or [{}])[0]
        m = ii.get('extmetadata', {})
        byfile[pg['title'].replace(' ', '_')] = dict(
            author=re.sub(r'^(.+?)\s*\1$', r'\1', strip(m.get('Artist', {}).get('value')))[:120] or 'Unknown',  # Commons sometimes repeats the name
            license=strip(m.get('LicenseShortName', {}).get('value')) or 'See source',
            source=ii.get('descriptionurl', ''))
    for id_, f in chunk:
        c = byfile.get(('File:' + f).replace(' ', '_'))
        if c:
            credits[id_] = c
    time.sleep(1)
json.dump(credits, open(os.path.join(root, 'public/credits.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('credits', len(credits), flush=True)
