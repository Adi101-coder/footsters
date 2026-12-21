// The Footsters mark: a football on a black tile with a tournament-colour stripe.
const COLORS = ['#e4002b', '#ff6b00', '#ffcd00', '#00b050', '#00a3e0', '#6c2bd9'];
export default function Ball({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" fill="#0b0b0f" stroke="#fff" strokeOpacity=".2" />
      {COLORS.map((c, i) => <rect key={c} x={(i * 64) / 6} y="57" width={64 / 6 + 0.5} height="7" fill={c} />)}
      <circle cx="32" cy="29" r="19" fill="#fff" />
      <path d="M32 22l7 5-3 8h-8l-3-8z" fill="#0b0b0f" />
      <path d="M32 22V11M39 27l10-3M36 35l5 8M28 35l-5 8M25 27l-10-3" stroke="#0b0b0f" strokeWidth="2.5" />
    </svg>
  );
}
