// How a peak team without a photo of its own is drawn: a "team sheet" of its stars, with a band in the
// club's colours saying what it won. Colours are kit colours (no crests or logos, which are trademarks).
// [band, text, accent line]
const COLORS = {
  'Real Madrid': ['#ffffff', '#14213d', '#febe10'],
  'Manchester United': ['#da291c', '#ffffff', '#fbe122'],
  Liverpool: ['#c8102e', '#ffffff', '#00b2a9'],
  'Manchester City': ['#6cabdd', '#0f1f45', '#ffffff'],
  'AC Milan': ['#d1001f', '#ffffff', '#0b0b0f'],
  'Inter Milan': ['#0068a8', '#ffffff', '#0b0b0f'],
  'Bayern Munich': ['#dc052d', '#ffffff', '#0066b2'],
  'Paris Saint-Germain': ['#004170', '#ffffff', '#da291c'],
  Brazil: ['#ffdc02', '#00753a', '#002776'],
  Portugal: ['#c8102e', '#ffffff', '#046a38'],
  Spain: ['#c60b1e', '#ffc400', '#ffc400'],
};
const FALLBACK = ['#0b0b0f', '#ffffff', '#ffcd00'];
export const teamColors = club => COLORS[club] || FALLBACK;

// A few words for the band, from the team's tag ("Treble: Premier League, FA Cup, …" -> "Treble").
// Kept to about 14 letters so it fits the band on a phone.
export function honour(t) {
  const g = t.tag || '';
  if (/^Treble/.test(g)) return 'Treble';
  if (/Invincibles/.test(g)) return 'Invincibles';
  if (/fifth in a row/.test(g)) return '5 in a row';
  if (/runners-up/.test(g)) return 'Finalists';
  if (/World Cup/.test(g) && t.pos !== 'Club') return 'World Cup';
  if (/European Championship/.test(g)) return 'Euro winners';
  if (/Champions League|European Cup/.test(g)) return /and/.test(g) ? 'Double' : "Europe's best";
  return g.split(/[:,]| and /)[0];
}
