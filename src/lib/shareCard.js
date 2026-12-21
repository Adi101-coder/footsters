import { photoURL, teamPhotoURL } from './data.js';

const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
function wrap(x, text, maxW) {
  const out = []; let line = '';
  for (const w of text.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

// A 1080x1350 picture of the champion and who they beat on the way. Resolves to a PNG blob.
export async function makeCard({ player, beaten, modeLabel, credit }) {
  const W = 1080, H = 1350, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  await Promise.all(['900 80px Archivo', '600 30px Inter', '400 22px Inter'].map(f => document.fonts.load(f))).catch(() => {});
  // Black, with tournament-colour shapes and a stripe.
  const g = x.createRadialGradient(W / 2, 0, 50, W / 2, 0, H);
  g.addColorStop(0, '#24242c'); g.addColorStop(1, '#0b0b0f');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const COLS = ['#e4002b', '#ff6b00', '#ffcd00', '#00b050', '#00a3e0', '#6c2bd9'];
  x.fillStyle = COLS[0]; x.beginPath(); x.arc(W - 40, 70, 150, 0, 7); x.fill();
  // Shapes stay in the margins beside the photo (x < 230 or x > 850), clear of all text.
  x.fillStyle = COLS[2]; x.beginPath(); x.arc(40, 700, 110, 0, 7); x.fill();
  x.fillStyle = COLS[4]; x.fillRect(W - 140, 480, 180, 180);
  x.fillStyle = COLS[5]; x.beginPath(); x.arc(110, 300, 50, 0, 7); x.fill();
  COLS.forEach((c, i) => { x.fillStyle = c; x.fillRect((i * W) / 6, H - 14, W / 6 + 1, 14); });
  x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 4;
  x.beginPath(); x.arc(W / 2, H / 2, 300, 0, 7); x.stroke();
  x.textAlign = 'center';
  x.font = '900 52px Archivo'; x.fillStyle = '#fff'; x.fillText('FOOTSTERS', W / 2, 96);
  x.fillStyle = '#ffcd00'; x.font = '700 28px Inter';
  x.fillText('MY CHAMPION' + (modeLabel ? ' · ' + modeLabel.toUpperCase() : ''), W / 2, 150);
  const bx = 230, by = 185, bw = 620, bh = 730;
  x.save(); x.beginPath(); x.roundRect(bx, by, bw, bh, 22); x.clip();
  x.fillStyle = '#24242c'; x.fillRect(bx, by, bw, bh);
  // Fit an image into a box like object-fit: cover, focused a little above the middle.
  // Fit an image into a box like object-fit: cover; fx, fy: the focus point (0-1), as in CSS object-position.
  const cover = (im, X, Y, w, h, fx = 0.5, fy = 0.18) => {
    const s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s;
    x.drawImage(im, (im.width - sw) * fx, Math.max(0, (im.height - sh) * fy), sw, sh, X, Y, w, h);
  };
  try {
    if (player.photo) {  // a peak team's own photo
      const [fx, fy] = player.photo.split(' ').map(v => parseFloat(v) / 100);
      cover(await loadImg(teamPhotoURL(player.id)), bx, by, bw, bh, fx, fy);
    } else if (player.stars) {  // a peak team: its stars' photos in a grid, like on the site
      const ims = (await Promise.all(player.stars.slice(0, 4).map(id => loadImg(photoURL(id)).catch(() => null)))).filter(Boolean);
      const n = ims.length, g = 6;
      if (!n) throw new Error('no photos');
      if (n === 1) cover(ims[0], bx, by, bw, bh);
      else if (n === 2) ims.forEach((im, i) => cover(im, bx + i * (bw + g) / 2, by, (bw - g) / 2, bh));
      else if (n === 3) { cover(ims[0], bx, by, (bw - g) / 2, bh); cover(ims[1], bx + (bw + g) / 2, by, (bw - g) / 2, (bh - g) / 2); cover(ims[2], bx + (bw + g) / 2, by + (bh + g) / 2, (bw - g) / 2, (bh - g) / 2); }
      else ims.forEach((im, i) => cover(im, bx + (i % 2) * (bw + g) / 2, by + Math.floor(i / 2) * (bh + g) / 2, (bw - g) / 2, (bh - g) / 2));
    } else cover(await loadImg(photoURL(player.id)), bx, by, bw, bh);
  } catch {
    x.fillStyle = '#fff'; x.font = '900 200px Archivo';
    x.fillText(player.name.split(' ').map(w => w[0]).join('').slice(0, 2), W / 2, by + bh / 2 + 70);
  }
  x.restore();
  x.strokeStyle = '#fff'; x.lineWidth = 10; x.beginPath(); x.roundRect(bx, by, bw, bh, 22); x.stroke();
  let fs = 96; x.font = `900 ${fs}px Archivo`;
  while (x.measureText(player.name.toUpperCase()).width > 960 && fs > 50) { fs -= 4; x.font = `900 ${fs}px Archivo`; }
  x.fillStyle = '#fff'; x.fillText(player.name.toUpperCase(), W / 2, by + bh + 105);
  x.fillStyle = '#c9c9cf'; x.font = '500 32px Inter'; x.fillText(player.team ? player.tag : `${player.country} · ${player.pos}`, W / 2, by + bh + 152);
  if (beaten.length) {
    const last = beaten.slice(-4), more = beaten.length - last.length;
    x.font = '600 28px Inter'; x.fillStyle = '#ffcd00';
    wrap(x, 'Beat ' + last.join(', ') + (more ? ` and ${more} more` : ''), 940).slice(0, 2)
      .forEach((l, i) => x.fillText(l, W / 2, by + bh + 212 + i * 40));
  }
  x.fillStyle = '#fff'; x.font = '700 32px Inter'; x.fillText("Who's yours?  " + location.host, W / 2, H - 66);
  if (credit) {
    x.fillStyle = '#8d8e96'; x.font = '400 20px Inter';
    x.fillText(`Photo: ${credit.author}, ${credit.license}, via Wikimedia Commons`.slice(0, 110), W / 2, H - 30);
  }
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
