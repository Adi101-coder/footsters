import { useEffect, useRef, useState } from 'react';

const POLL = 10000;

// The latest 100 picks in a pop-up, kept up to date while it's open. row: draws one pick.
export default function AllVotes({ byId, row, onClose }) {
  const ref = useRef(null);
  const [votes, setVotes] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
    let on = true;
    const load = async () => {
      try {
        const r = await fetch('/api/recent');
        if (!r.ok) throw new Error(r.status);
        const d = await r.json();
        if (on) { setVotes(d.votes); setFailed(false); }
      } catch { if (on) setFailed(true); }
    };
    load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, POLL);
    return () => { on = false; clearInterval(t); };
  }, []);
  const rows = (votes || []).filter(f => byId[f.w] && byId[f.l]);
  return (
    <dialog ref={ref} className="ask all-votes" aria-labelledby="av-t" onClose={onClose} onClick={e => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="av-in">
        <h2 className="bp-h" id="av-t"><i className="dot" />{rows.length ? `Latest ${rows.length} votes` : 'Latest votes'}
          <button type="button" className="av-x" aria-label="Close" onClick={() => ref.current.close()}>×</button>
        </h2>
        {rows.length ? <ul className="bp-feed" tabIndex={0} aria-label="Latest votes">{rows.map(row)}</ul>
          : <p className="bp-empty" role="status">{failed ? "Couldn't load the votes. Trying again in a few seconds." : votes ? 'No votes yet.' : 'Loading…'}</p>}
      </div>
    </dialog>
  );
}
