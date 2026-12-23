import { useEffect, useRef, useState } from 'react';
import { cleanName, rudeName, NAME_MAX } from '../lib/name.js';
import { myName, setMyName, useAsking } from '../lib/me.js';

// Asks for a name on the first visit, and again from "change" in Live votes.
export default function NameDialog() {
  return useAsking() ? <Ask /> : null;
}

function Ask() {
  const ref = useRef(null);
  const [value, setValue] = useState(myName);
  const [problem, setProblem] = useState('');
  const had = myName();
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  const submit = e => {
    e.preventDefault();
    const n = cleanName(value);
    if (!n) return setProblem('Give us at least one letter or number.');
    if (rudeName(n)) return setProblem("That's a red card. Try another name.");
    setMyName(n);
  };
  return (
    <dialog ref={ref} className="ask" aria-labelledby="ask-t" onCancel={e => { e.preventDefault(); setMyName(had); }}>
      <div className="stripe" aria-hidden="true" />
      <form onSubmit={submit}>
        <h2 id="ask-t">What do we call you, <span>baller?</span></h2>
        <p id="ask-d">Your name shows next to your picks in Live votes, where everyone can see it.</p>
        <input autoFocus value={value} maxLength={NAME_MAX} onChange={e => { setValue(e.target.value); setProblem(''); }}
          placeholder="Your name or nickname" aria-label="Your name" aria-describedby="ask-d ask-p" aria-invalid={!!problem}
          autoComplete="nickname" autoCapitalize="words" spellCheck="false" enterKeyHint="go" />
        <p id="ask-p" className="ask-p" role="alert">{problem}</p>
        <div className="acts">
          <button className="btn go" type="submit">{had ? 'Save name' : 'Kick off'}</button>
          <button className="btn" type="button" onClick={() => setMyName('')}>Stay anonymous</button>
        </div>
      </form>
    </dialog>
  );
}
