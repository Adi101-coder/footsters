#!/usr/bin/env python3
"""Make the WebP copies the site actually shows, from the JPEGs in public/img (which stay as the fallback).

  public/img/w/<id>.webp         card size, at most 480 px wide
  public/img/s/<id>.webp         thumbnail for the small avatars in lists, 112 px wide
  public/img/teams/w/<id>.webp   team photos, at most 960 px wide
  public/img/teams/s/<id>.webp   team thumbnails, 160 px wide

Run after fetch_photos.py or fetch_team_photos.py, then bump IMGV in src/lib/data.js.
Only redoes a copy when its JPEG is newer. Usage: python3 scripts/make_webp.py [--force]
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / 'public' / 'img'
SETS = [  # (folder of JPEGs, {size folder: (max width, quality)})
    (ROOT, {'w': (480, 78), 's': (112, 72)}),
    (ROOT / 'teams', {'w': (960, 76), 's': (160, 72)}),
]
force = '--force' in sys.argv


def save(src, dst, width, quality):
    with Image.open(src) as im:
        im = im.convert('RGB')
        if im.width > width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        dst.parent.mkdir(parents=True, exist_ok=True)
        im.save(dst, 'WEBP', quality=quality, method=6)


before = after = made = 0
for folder, sizes in SETS:
    for jpg in sorted(folder.glob('*.jpg')):
        before += jpg.stat().st_size
        for name, (width, quality) in sizes.items():
            out = folder / name / (jpg.stem + '.webp')
            if force or not out.exists() or out.stat().st_mtime < jpg.stat().st_mtime:
                save(jpg, out, width, quality)
                made += 1
            if name == 'w':
                after += out.stat().st_size
print(f'{made} copies made. Card photos: {before / 1e6:.1f} MB as JPEG, {after / 1e6:.1f} MB as WebP.')
