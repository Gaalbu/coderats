// Whoever trains at night still gets the day before: it only ends at 4 am.
export const DAWN = 4;
export function day(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date(date - DAWN * 3600000));
}
export function shift(date, n) {
  const d = new Date(date + "T12:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
// Replay only actual training dates. A shield bridges a gap without adding a day.
export function habit(dates, today) {
  const active = [...new Set(dates)].filter((d) => d <= today).sort();
  const protectedDays = [],
    losses = [];
  let balance = 0,
    count = 0,
    best = 0,
    last = null;
  function closeGap(until) {
    if (!last || !count) return;
    let d = shift(last, 1);
    while (d < until && balance > 0) {
      protectedDays.push(d);
      balance--;
      d = shift(d, 1);
    }
    if (d < until) {
      losses.push(shift(d, 1));
      count = 0;
    }
  }
  for (const [i, d] of active.entries()) {
    closeGap(d);
    count++;
    best = Math.max(best, count);
    if ((i + 1) % 7 === 0) balance = Math.min(2, balance + 1);
    last = d;
  }
  closeGap(today);
  return {
    count,
    best,
    active: active.length,
    balance,
    protectedDays,
    losses,
    untilNext: 7 - (active.length % 7),
  };
}
export function streak(days, today) {
  return habit(days, today).count;
}
export function monday(d) {
  return shift(d, -((new Date(d + "T12:00Z").getUTCDay() + 6) % 7));
}
