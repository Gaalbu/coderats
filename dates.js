export function day(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(date);
}
export function shift(date, n) {
  const d = new Date(date + "T12:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function streak(days, today) {
  let d = days.has(today) ? today : shift(today, -1),
    count = 0;
  while (days.has(d)) {
    count++;
    d = shift(d, -1);
  }
  return count;
}
