import { photoURL } from './data.js';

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
  await Promise.all(['800 80px Sora', '600 30px Inter', '400 22px Inter'].map(f => document.fonts.load(f))).catch(() => {});
  // Navy to royal blue, with faint pitch markings.
  const g = x.createRadialGradient(W / 2, 0, 50, W / 2, 0, H);
  g.addColorStop(0, '#2563eb'); g.addColorStop(1, '#0a2540');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.035)';
  for (let i = 0; i < H; i += 180) x.fillRect(0, i, W, 90);
  x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 4;
  x.beginPath(); x.arc(W / 2, H / 2, 300, 0, 7); x.stroke();
  x.textAlign = 'center';
  x.font = '800 46px Sora'; x.fillStyle = '#fff'; x.fillText('FootyMash', W / 2, 96);
  x.fillStyle = '#bcd0fb'; x.font = '600 28px Inter';
  x.fillText('MY CHAMPION' + (modeLabel ? ' · ' + modeLabel.toUpperCase() : ''), W / 2, 150);
  const bx = 230, by = 185, bw = 620, bh = 730;
  x.save(); x.beginPath(); x.roundRect(bx, by, bw, bh, 22); x.clip();
  x.fillStyle = '#0f3460'; x.fillRect(bx, by, bw, bh);
  try {
    const im = await loadImg(photoURL(player.id));
    const s = Math.max(bw / im.width, bh / im.height), sw = bw / s, sh = bh / s;
    x.drawImage(im, (im.width - sw) / 2, Math.max(0, (im.height - sh) * 0.18), sw, sh, bx, by, bw, bh);
  } catch {
    x.fillStyle = '#fff'; x.font = '800 200px Sora';
    x.fillText(player.name.split(' ').map(w => w[0]).join('').slice(0, 2), W / 2, by + bh / 2 + 70);
  }
  x.restore();
  x.strokeStyle = '#fff'; x.lineWidth = 10; x.beginPath(); x.roundRect(bx, by, bw, bh, 22); x.stroke();
  let fs = 96; x.font = `800 ${fs}px Sora`;
  while (x.measureText(player.name).width > 960 && fs > 50) { fs -= 4; x.font = `800 ${fs}px Sora`; }
  x.fillStyle = '#fff'; x.fillText(player.name, W / 2, by + bh + 105);
  x.fillStyle = '#c9d6ea'; x.font = '500 32px Inter'; x.fillText(`${player.country} · ${player.pos}`, W / 2, by + bh + 152);
  if (beaten.length) {
    const last = beaten.slice(-4), more = beaten.length - last.length;
    x.font = '600 28px Inter'; x.fillStyle = '#bcd0fb';
    wrap(x, 'Beat ' + last.join(', ') + (more ? ` and ${more} more` : ''), 940).slice(0, 2)
      .forEach((l, i) => x.fillText(l, W / 2, by + bh + 212 + i * 40));
  }
  x.fillStyle = '#fff'; x.font = '700 32px Inter'; x.fillText("Who's yours?  " + location.host, W / 2, H - 62);
  if (credit) {
    x.fillStyle = '#8fa7cc'; x.font = '400 20px Inter';
    x.fillText(`Photo: ${credit.author}, ${credit.license}, via Wikimedia Commons`.slice(0, 110), W / 2, H - 24);
  }
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
