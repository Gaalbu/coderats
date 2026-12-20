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
// Replay only actual training dates. Every week, from Monday to Sunday, comes
// with one shield. It bridges a missed day without adding it, and does not pile up.
export function habit(dates, today) {
  const active = [...new Set(dates)].filter((d) => d <= today).sort();
  const protectedDays = [],
    losses = [];
  let spent = null,
    count = 0,
    best = 0,
    last = null;
  function closeGap(until) {
    if (!last || !count) return;
    let d = shift(last, 1);
    while (d < until && monday(d) !== spent) {
      protectedDays.push(d);
      spent = monday(d);
      d = shift(d, 1);
    }
    if (d < until) {
      losses.push(shift(d, 1));
      count = 0;
    }
  }
  for (const d of active) {
    closeGap(d);
    count++;
    best = Math.max(best, count);
    last = d;
  }
  closeGap(today);
  return {
    count,
    best,
    active: active.length,
    balance: spent === monday(today) ? 0 : 1,
    protectedDays,
    losses,
  };
}
export function streak(days, today) {
  return habit(days, today).count;
}
export function monday(d) {
  return shift(d, -((new Date(d + "T12:00Z").getUTCDay() + 6) % 7));
}
