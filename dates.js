// Whoever trains at night still gets the day before: it only ends at 4 am.
export const DAWN = 4;
// The date on the wall, which turns at midnight.
const local = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
});
export const civil = (date = new Date()) => local.format(date);
export const day = (date = new Date()) =>
  civil(new Date(date - DAWN * 3600000));
// Those hours only exist to save a missing day. Whoever already trained in it
// starts the next one at midnight. "trained" tells if a date has a solution.
export function playerDay(trained, now = new Date()) {
  const open = day(now);
  return trained(open) ? civil(now) : open;
}
// Until 4 am the day that just ended still takes what was sent in it, even
// from someone who is already in the next one.
export const isOpen = (date, today, now = new Date()) =>
  date === today || date === day(now);
// The day of a solution sent at some moment. Before 4 am it fits two dates, and
// the one being played wins.
export function dayOf(sent, today, now = new Date()) {
  const fits = [day(sent), civil(sent)];
  return [today, day(now)].find((d) => fits.includes(d)) || fits[0];
}
export function shift(date, n) {
  const d = new Date(date + "T12:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
// Replay only actual training dates. Every week, from Monday to Sunday, comes
// with two shields. Each one bridges a missed day without adding it, and they do
// not pile up.
export const SHIELDS = 2;
export function habit(dates, today) {
  const active = [...new Set(dates)].filter((d) => d <= today).sort();
  const protectedDays = [],
    losses = [];
  let week = null,
    spent = 0,
    count = 0,
    best = 0,
    last = null;
  function closeGap(until) {
    if (!last || !count) return;
    let d = shift(last, 1);
    while (d < until) {
      if (monday(d) !== week) {
        week = monday(d);
        spent = 0;
      }
      if (spent === SHIELDS) break;
      protectedDays.push(d);
      spent++;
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
    balance: week === monday(today) ? SHIELDS - spent : SHIELDS,
    protectedDays,
    losses,
  };
}
// Lit after today's solution, frozen when the shield held yesterday, and out
// while today is still missing.
export const flame = (h, trained, today) =>
  !h.count
    ? "out"
    : trained
      ? "lit"
      : h.protectedDays.includes(shift(today, -1))
        ? "ice"
        : "out";
export function streak(days, today) {
  return habit(days, today).count;
}
export function monday(d) {
  return shift(d, -((new Date(d + "T12:00Z").getUTCDay() + 6) % 7));
}
