import { useState } from 'react';
import { photoURL } from '../lib/data.js';

const initials = name => name.split(' ').map(w => w[0]).join('').slice(0, 2);

// A player's photo, with their initials if it can't be loaded.
export default function Photo({ player, lazy = false }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className="ini">{initials(player.name)}</div>;
  return <img src={photoURL(player.id)} alt={player.name} loading={lazy ? 'lazy' : undefined} onError={() => setFailed(true)} />;
}
