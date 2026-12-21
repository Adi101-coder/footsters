"""Download the peak teams' photos: one free-licence Wikimedia Commons picture per team, of the side
celebrating or lining up, picked by hand in data/team_photos.tsv (team id, Commons file name, where the
picture's focus is as "x% y%" for cropping, and an optional note shown in its credit). Writes public/img/teams/<id>.jpg (1200px wide) and
public/team-credits.json. Teams without a row keep the mosaic of their stars.
Usage: python3 scripts/fetch_team_photos.py"""
import json, os, re, subprocess, time, urllib.parse
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
UA = 'footsters-builder/1.0 (fan-made hobby site)'
# Free licences only. "Attribution" is Commons' attribution-only licence (e.g. Italian Presidency photos).
FREE = re.compile(r'^(CC BY(-SA)? [0-9.]+( [A-Z]+)?|CC0|Public domain|PD.*|Attribution)$', re.I)

def api(params):
    q = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({**params, 'format': 'json'})
    for i in range(5):
        out = subprocess.run(['curl', '-s', '-A', UA, q], capture_output=True, text=True).stdout
        try:
            return json.loads(out)
        except ValueError:
            time.sleep(15 * (i + 1))
    raise SystemExit('Commons API not answering')

def strip(html):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', html or '')).strip()

def author(html):  # Commons sometimes repeats the name ("Unknown authorUnknown author")
    a = strip(html)
    m = re.fullmatch(r'(.+?)\s*\1', a)
    return m.group(1) if m else a

rows = [l.rstrip('\n').split('\t') for l in open(os.path.join(root, 'data/team_photos.tsv'), encoding='utf-8')
        if l.strip() and not l.startswith('#')]
os.makedirs(os.path.join(root, 'public/img/teams'), exist_ok=True)
credits = {}
for tid, title, *rest in rows:
    focus, note = (rest + ['', ''])[:2]
    title = title if title.startswith('File:') else 'File:' + title
    d = api({'action': 'query', 'titles': title, 'prop': 'imageinfo', 'iiprop': 'url|extmetadata', 'iiurlwidth': 1200})
    page = next(iter(d['query']['pages'].values()))
    if 'imageinfo' not in page:
        print('MISSING', tid, title); continue
    ii = page['imageinfo'][0]; m = ii['extmetadata']
    lic = m.get('LicenseShortName', {}).get('value', '')
    if not FREE.match(lic):
        print('NOT FREE', tid, title, lic); continue
    out = os.path.join(root, f'public/img/teams/{tid}.jpg')
    subprocess.run(['curl', '-s', '-L', '-A', UA, '-o', out, ii['thumburl']], check=True)
    # Cards show these at most ~600px wide: shrink to 1000px and recompress (about 100-200 KB each).
    from PIL import Image  # pip install pillow
    im = Image.open(out).convert('RGB'); im.thumbnail((1000, 1000))
    im.save(out, 'JPEG', quality=72, optimize=True, progressive=True)
    credits[tid] = {'author': author(m.get('Artist', {}).get('value', ''))[:120] or 'Unknown', 'license': lic,
                    'source': ii['descriptionurl'], 'focus': focus or '50% 40%'}
    if note:
        credits[tid]['note'] = note
    print('ok', tid, lic, os.path.getsize(out) // 1024, 'KB')
    time.sleep(1.5)
json.dump(credits, open(os.path.join(root, 'public/team-credits.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(credits), 'team photos')
