// The name a visitor plays under, shown to everyone in Live votes. Used by the page (to tell you at once)
// and by the server (which decides).
export const NAME_MAX = 16;

// Letters of any script, numbers, spaces and _ ' - only: no links, emoji, or invisible characters.
export function cleanName(raw) {
  if (typeof raw !== 'string') return '';
  const s = raw.slice(0, 200).normalize('NFKC').replace(/\s+/g, ' ').replace(/[^\p{L}\p{M}\p{N} _'-]/gu, '').replace(/ +/g, ' ').trim();
  const out = [...s].slice(0, NAME_MAX).join('').trim();
  return /[\p{L}\p{N}]/u.test(out) ? out : '';
}

// A basic filter for a public page. ANYWHERE is matched inside other words; WORDS only on their own,
// because they are also part of real names (Nazia, Siriporn, Dickson).
const ANYWHERE = ['fuck', 'nigger', 'nigga', 'faggot', 'bitch', 'whore', 'asshole', 'motherf', 'hitler', 'chutiya', 'chutiye', 'madarchod', 'behenchod', 'bhenchod', 'bhosdi', 'bhosadi'];
const WORDS = new Set(['cunt', 'nazi', 'rape', 'rapist', 'porn', 'slut', 'dick', 'cock', 'pussy', 'shit', 'fag', 'chink', 'paki', 'retard', 'penis', 'vagina', 'randi', 'gandu', 'gaandu', 'lauda', 'lawda', 'bkl']);
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };
export function rudeName(name) {
  const s = name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[013457]/g, d => LEET[d]);
  const joined = s.replace(/[^a-z]/g, '');
  return ANYWHERE.some(w => joined.includes(w)) || WORDS.has(joined) || s.split(/[^a-z]+/).some(w => WORDS.has(w));
}
