import { useEffect, useState } from 'react';
import { jpgOf, photoURL, teamPhotoURL } from '../lib/data.js';
import { surname } from '../lib/engine.js';
import { honour, teamColors } from '../lib/teamLook.js';

const initials = name => name.split(' ').map(w => w[0]).join('').slice(0, 2);

const STALL_MS = 6000; // a photo still loading after this is asked for again
const TRIES = 3;

// An <img> that doesn't stay blank: when a download stalls or fails it asks again under a fresh URL
// (so it isn't stuck behind the hung request), the last time as the original JPEG in case the WebP copy
// is the problem, and after that it shows `fallback`.
// Lazy images (the players list) skip the stall timer, since one below the fold waits on purpose.
function SafeImg({ src, alt, style, lazy, fallback = null }) {
  const [tries, setTries] = useState(0);
  const [state, setState] = useState('loading'); // loading | ok | failed

  const retry = () => (tries + 1 < TRIES ? setTries(tries + 1) : setState('failed'));

  useEffect(() => {
    if (state !== 'loading' || lazy) return;
    const t = setTimeout(retry, STALL_MS);
    return () => clearTimeout(t);
  }, [tries, state, lazy]);

  if (state === 'failed') return fallback;
  const base = tries === TRIES - 1 ? jpgOf(src) : src;
  const url = tries ? base + (base.includes('?') ? '&' : '?') + 'r=' + tries : base;
  return (
    <img
      key={url}
      src={url}
      alt={alt}
      style={style}
      loading={lazy ? 'lazy' : undefined}
      onLoad={() => setState('ok')}
      onError={retry}
    />
  );
}

// A player's photo, with their initials if it can't be loaded. A peak team shows its own photo of the
// side celebrating, or else a mosaic of its stars' photos (small avatars show just the first).
// Keyed by id, so a slot that moves on to another player starts afresh. `small`: a list avatar, which
// gets the thumbnail.
export default function Photo({ player, lazy = false, small = false }) {
  return <PhotoOf key={player.id} player={player} lazy={lazy} size={small ? 's' : 'w'} />;
}

function PhotoOf({ player, lazy, size }) {
  if (player.photo) {
    return (
      <div className="mosaic m1">
        <SafeImg src={teamPhotoURL(player.id, size)} alt={player.name} style={{ objectPosition: player.photo }} lazy={lazy} />
        <span className="season">{player.season}</span>
      </div>
    );
  }
  if (player.stars && size === 'w') {  // no photo of its own: a team sheet of its stars
    const ids = player.stars.slice(0, 4), [bg, fg, line] = teamColors(player.club);
    return (
      <div className={'sheet m' + ids.length} style={{ '--c1': bg, '--c2': fg, '--c3': line }}>
        <div className="sheet-band"><span className="sheet-won"><span className="cup">🏆 </span>{honour(player)}</span><span className="sheet-yr">{player.season}</span></div>
        {ids.map((id, i) => (
          <figure key={id} className="sheet-tile">
            <SafeImg src={photoURL(id, size)} alt="" lazy={lazy} />
            {player.starNames?.[i] && <figcaption>{surname(player.starNames[i])}</figcaption>}
          </figure>
        ))}
      </div>
    );
  }
  if (player.stars) {
    const ids = player.stars.slice(0, 4);
    return (
      <div className={'mosaic m' + ids.length}>
        {ids.map(id => <SafeImg key={id} src={photoURL(id, size)} alt="" lazy={lazy} />)}
        <span className="season">{player.season}</span>
      </div>
    );
  }
  return <SafeImg src={photoURL(player.id, size)} alt={player.name} lazy={lazy} fallback={<div className="ini">{initials(player.name)}</div>} />;
}
