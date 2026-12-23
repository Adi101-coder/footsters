// Ways to order the leaderboard. Rows are {id, w: wins, l: losses, r: rating, c: titles}.
export const SORTS = [['titles', 'Titles'], ['rating', 'Rating'], ['wins', 'Wins'], ['rate', 'Win rate']];

// Win rate means little after a handful of match-ups, so players with fewer go below everyone else.
export const RATE_MIN = 20;

export const winRate = r => (r.w + r.l ? r.w / (r.w + r.l) : 0);

const BY = {
  titles: (a, b) => (b.c || 0) - (a.c || 0),
  rating: (a, b) => b.r - a.r,
  wins: (a, b) => b.w - a.w,
  rate: (a, b) => (b.w + b.l >= RATE_MIN) - (a.w + a.l >= RATE_MIN) || winRate(b) - winRate(a),
};

// A sorted copy; ties go to the higher rating, then the most wins.
export const rankBy = (rows, sort) => [...rows].sort((a, b) => BY[sort](a, b) || BY.rating(a, b) || BY.wins(a, b));
