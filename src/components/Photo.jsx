import { useEffect, useState } from 'react';
import { photoURL, teamPhotoURL } from '../lib/data.js';

const initials = name => name.split(' ').map(w => w[0]).join('').slice(0, 2);

const STALL_MS = 6000; // a photo still loading after this is asked for again
const TRIES = 3;

// An <img> that doesn't stay blank: when a download stalls or fails it asks again under a fresh URL
// (so it isn't stuck behind the hung request), and after the last try it shows `fallback`.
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
  const url = tries ? src + (src.includes('?') ? '&' : '?') + 'r=' + tries : src;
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
// Keyed by id, so a slot that moves on to another player starts afresh.
export default function Photo({ player, lazy = false }) {
  return <PhotoOf key={player.id} player={player} lazy={lazy} />;
}

function PhotoOf({ player, lazy }) {
  if (player.photo) {
    return (
      <div className="mosaic m1">
        <SafeImg src={teamPhotoURL(player.id)} alt={player.name} style={{ objectPosition: player.photo }} lazy={lazy} />
        <span className="season">{player.season}</span>
      </div>
    );
  }
  if (player.stars) {
    const ids = player.stars.slice(0, 4);
    return (
      <div className={'mosaic m' + ids.length}>
        {ids.map(id => <SafeImg key={id} src={photoURL(id)} alt="" lazy={lazy} />)}
        <span className="season">{player.season}</span>
      </div>
    );
  }
  return <SafeImg src={photoURL(player.id)} alt={player.name} lazy={lazy} fallback={<div className="ini">{initials(player.name)}</div>} />;
}
