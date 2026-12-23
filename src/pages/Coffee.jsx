import { Link } from 'react-router-dom';
import { useTitle } from '../lib/data.js';
import { COFFEE_URL } from '../lib/coffee.js';

const COLORS = ['#e4002b', '#ff6b00', '#ffcd00', '#00b050', '#00a3e0', '#6c2bd9'];

// A takeaway cup with the Footsters ball on its sleeve.
function Cup() {
  return (
    <svg className="cup" viewBox="0 0 240 300" role="img" aria-label="A takeaway coffee cup with a football on it">
      <g className="steam" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round">
        <path d="M90 56c-14-14 14-24 0-42" /><path d="M120 56c-14-14 14-24 0-42" /><path d="M150 56c-14-14 14-24 0-42" />
      </g>
      <path d="M48 98h144l-18 188H66z" fill="#fff" />
      <path d="M53.7 158h132.6l-7.8 82H61.5z" fill="#ffcd00" />
      <rect x="36" y="80" width="168" height="22" fill="#e1e1dc" />
      <rect x="52" y="66" width="136" height="16" fill="#fff" />
      {COLORS.map((c, i) => <rect key={c} x={36 + i * 28} y="102" width="28.5" height="7" fill={c} />)}
      <g transform="translate(88 170)">
        <circle cx="32" cy="29" r="29" fill="#fff" stroke="#0b0b0f" strokeWidth="3" />
        <g transform="translate(-16.8 -15.3) scale(1.525)">
          <path d="M32 22l7 5-3 8h-8l-3-8z" fill="#0b0b0f" />
          <path d="M32 22V11M39 27l10-3M36 35l5 8M28 35l-5 8M25 27l-10-3" stroke="#0b0b0f" strokeWidth="2.5" />
        </g>
      </g>
    </svg>
  );
}

// Tips: a page of our own that sends people to Buy Me a Coffee, where the payment happens.
export default function Coffee() {
  useTitle('Buy the ref a coffee · Footsters');
  return (
    <main className="page coffee">
      <section className="cf-hero">
        <div className="cf-text">
          <span className="cf-k">Half-time</span>
          <h1>Buy the ref <span>a coffee</span></h1>
          <p>Footsters is free, with no ads and nothing locked away. If it settled an argument, or started a better one, you can chip in for a coffee.</p>
          {COFFEE_URL ? (
            <>
              <a className="btn cf-go" href={COFFEE_URL} target="_blank" rel="noopener noreferrer">Buy me a coffee</a>
              <small>Opens Buy Me a Coffee in a new tab. You choose the amount and pay there.</small>
            </>
          ) : (
            <>
              <span className="cf-soon">Kettle's on. Opening soon.</span>
              <small>Tips aren't open yet. Playing and sharing helps just as much.</small>
            </>
          )}
        </div>
        <Cup />
      </section>

      <div className="cf-facts">
        <section className="panel"><h2>Where it goes</h2><p>Towards running the site, such as its web address, and time to build new things for the game.</p></section>
        <section className="panel"><h2>No bribes</h2><p>A coffee won't move Messi or Ronaldo up the leaderboard. Every vote counts the same.</p></section>
        <section className="panel"><h2>Skint? No stress</h2><p>Send the game to the friend with the worst football opinions. That helps too.</p><Link to="/">Back to the game</Link></section>
      </div>
    </main>
  );
}
