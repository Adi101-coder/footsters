import { useState } from 'react';
import { photoURL, teamPhotoURL } from '../lib/data.js';

const initials = name => name.split(' ').map(w => w[0]).join('').slice(0, 2);

// A player's photo, with their initials if it can't be loaded. A peak team has no photo of its own:
// it shows a mosaic of its stars' photos (small avatars show just the first).
export default function Photo({ player, lazy = false }) {
  const [failed, setFailed] = useState(false);
  if (player.photo) {  // a peak team's own photo of the side celebrating, cropped around its focus
    return (
      <div className="mosaic m1">
        <img src={teamPhotoURL(player.id)} alt={player.name} style={{ objectPosition: player.photo }} loading={lazy ? 'lazy' : undefined} />
        <span className="season">{player.season}</span>
      </div>
    );
  }
  if (player.stars) {
    const ids = player.stars.slice(0, 4);
    return (
      <div className={'mosaic m' + ids.length}>
        {ids.map(id => <img key={id} src={photoURL(id)} alt="" loading={lazy ? 'lazy' : undefined} />)}
        <span className="season">{player.season}</span>
      </div>
    );
  }
  if (failed) return <div className="ini">{initials(player.name)}</div>;
  return <img src={photoURL(player.id)} alt={player.name} loading={lazy ? 'lazy' : undefined} onError={() => setFailed(true)} />;
}
