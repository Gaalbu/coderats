// How much one solved problem moves a rating that is not tied to Codeforces.
// It is the Elo formula: matching your level pays half, harder pays more.
const STEP = 24;
// A problem this far below says nothing new about the person.
const EASY = 200;
const effort = [1, 0.5, 0.25, 0.5];
export function gain(rating, level, method = 0, tries = 0) {
  if (!level || level < rating - EASY) return 0;
  const expected = 1 / (1 + 10 ** ((level - rating) / 400));
  const points = STEP * (1 - expected) * effort[method];
  // Saved failed attempts take up to half of the points.
  return Math.max(1, Math.round(points * Math.max(0.5, 1 - tries * 0.1)));
}
