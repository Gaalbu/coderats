// How much one solved problem moves a rating that is not tied to Codeforces.
// It is the Elo formula: matching your level pays half, harder pays more.
const STEP = 24;
// A problem this far below says nothing new about the person.
const EASY = 200;
const effort = [1, 0.5, 0.25, 0.5];
export function gain(rating, level, method = 0, tries = 0, sure = 1) {
  if (!level || level < rating - EASY) return 0;
  const expected = 1 / (1 + 10 ** ((level - rating) / 400));
  const points = STEP * (1 - expected) * effort[method] * sure;
  // Saved failed attempts take up to half of the points.
  return Math.max(1, Math.round(points * Math.max(0.5, 1 - tries * 0.1)));
}
// How much a solution says about the person. A photo proves less than an AC,
// and only Codeforces has official levels. The ones of beecrowd come from the
// category alone.
const sites = { Codeforces: 1, AtCoder: 0.9, CSES: 0.7, beecrowd: 0.4 };
const proven = (l) =>
  !!l.verifiedBy || ["approved", "auto"].includes(l.beeReview);
export const trust = (l) => (sites[l.source] || 0.5) * (proven(l) ? 1 : 0.5);
// Answers to "Como foi?", as kept in the database.
export const feelings = ["", "Fácil", "Na medida", "Difícil"];
// Where a problem puts the person, compared with its own level.
const fits = [0, 150, 0, -100];
const PULL = 0.3,
  RECENT = 30,
  DOWN = 300,
  UP = 400;
// The level used to choose problems. It starts at the rating and each recent
// solution pulls it a little towards what was shown, up or down.
export function training(rating, logs) {
  const start = Math.max(800, rating);
  const recent = logs
    .filter((l) => l.credited && l.level)
    .sort((a, b) => b.n - a.n)
    .slice(0, RECENT)
    .reverse();
  let level = start;
  for (const l of recent) {
    // Nothing solved with the editorial raises the level.
    const helped = l.method === "Com editorial";
    const shown = l.level + (helped ? -200 : fits[l.feel || 0]);
    // Without an answer, an easy problem is no sign of a low level.
    if (helped ? shown > level : shown < level && !(l.feel > 1)) continue;
    level += (shown - level) * PULL * trust(l);
  }
  return Math.round(
    Math.max(800, start - DOWN, Math.min(start + UP, level)) / 10,
  ) * 10;
}
