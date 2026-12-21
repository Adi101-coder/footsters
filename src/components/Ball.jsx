// The FootyMash mark: a football on a blue tile.
export default function Ball({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#1d4ed8" />
      <circle cx="32" cy="32" r="21" fill="#fff" />
      <path d="M32 24l8 6-3 9h-10l-3-9z" fill="#0a2540" />
      <path d="M32 24V12M40 30l11-4M37 39l6 9M27 39l-6 9M24 30l-11-4" stroke="#0a2540" strokeWidth="2.5" />
    </svg>
  );
}
