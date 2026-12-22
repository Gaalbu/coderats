import { habit, monday, shift } from "./dates.js";
// Use complete observation windows. Accounts predating joined have no reliable cohort.
export function retention(users, logs, events, start, today) {
  const cohorts = new Map(),
    losses = [],
    visitors = new Set(),
    regular = new Set();
  let signup = 0,
    opened = 0,
    solved = 0,
    returned = 0,
    seven = 0;
  const noFirst = [],
    noReturn = [],
    leftForm = new Map();
  const forms = new Set(),
    completed = new Set();
  for (const e of events) {
    if (e.kind === "form" && e.date >= start)
      forms.add(e.login + ":" + e.detail);
    if (e.kind === "form" && e.date >= start && e.date < today)
      leftForm.set(e.login + ":" + e.detail, e.login);
    if (e.kind === "submitted") completed.add(e.login + ":" + e.detail);
  }
  for (const user of users) {
    const ev = events.filter((e) => e.login === user.login);
    const visits = new Set(
      ev.filter((e) => e.kind === "view").map((e) => e.date),
    );
    const dates = logs.filter((l) => l.login === user.login).map((l) => l.date);
    const h = habit(dates, today);
    if ([...visits, ...dates].some((d) => d >= start)) {
      visitors.add(user.login);
      if (h.count >= 7) regular.add(user.login);
    }
    for (const loss of h.losses) {
      if (loss >= start && shift(loss, 6) < today)
        losses.push(dates.some((d) => d >= loss && d <= shift(loss, 6)));
    }
    const joined = user.joined;
    if (!joined || joined < start) continue;
    signup++;
    if (joined < today) noFirst.push(!dates.some((d) => d === joined));
    if (dates.length) {
      const first = dates.slice().sort()[0];
      if (shift(first, 7) < today)
        noReturn.push(!dates.some((d) => d > first && d <= shift(first, 7)));
    }
    if (ev.some((e) => e.kind === "open")) opened++;
    if (dates.length) solved++;
    if ([...visits].some((d) => d > joined)) returned++;
    if (h.best >= 7) seven++;
    const week = monday(joined);
    if (!cohorts.has(week))
      cohorts.set(week, {
        week,
        n: 0,
        rates: [1, 7, 14].map((n) => ({ n, eligible: 0, back: 0 })),
      });
    const cohort = cohorts.get(week);
    cohort.n++;
    for (const rate of cohort.rates) {
      const at = shift(joined, rate.n);
      if (at >= today) continue;
      rate.eligible++;
      if (visits.has(at)) rate.back++;
    }
  }
  return {
    cohorts: [...cohorts.values()].sort((a, b) => b.week.localeCompare(a.week)),
    regular: [regular.size, visitors.size],
    forms: [[...forms].filter((id) => completed.has(id)).length, forms.size],
    returns: [losses.filter(Boolean).length, losses.length],
    journey: [signup, opened, solved, returned, seven],
    dropoff: [
      [noFirst.filter(Boolean).length, noFirst.length],
      [
        [...leftForm.keys()].filter((id) => !completed.has(id)).length,
        leftForm.size,
      ],
      [noReturn.filter(Boolean).length, noReturn.length],
    ],
  };
}
