import { shift, monday } from "./dates.js";
export const methods = [
  "Resolvi sozinho",
  "Com uma dica",
  "Com editorial",
  "Quero revisar",
];
export function titles(a) {
  const list = [];
  const n = (category) => a.categories.find(([k]) => k === category)?.[1] || 0;
  if (a.all >= 1) list.push("Primeiro passo");
  if (a.daysActive >= 30) list.push("Maratonista");
  if (a.all >= 100) list.push("Centenário");
  if (n("Grafos") >= 20) list.push("Explorador de Grafos");
  if (n("Strings") >= 30) list.push("Mestre das Strings");
  if (n("Programação dinâmica") >= 25) list.push("Especialista em DP");
  return list;
}
export function recommend(pool, rating, mode, last) {
  const target = rating + [-200, 0, 200][mode];
  const available = pool.filter((q) => q.title !== last);
  const light = available.filter((q) => q.r <= rating);
  const candidates = mode === 0 && light.length ? light : available;
  return (
    candidates.reduce(
      (best, q) =>
        !best || Math.abs(q.r - target) < Math.abs(best.r - target) ? q : best,
      null,
    ) || pool[0]
  );
}
export function weekly(logs, today) {
  const start = monday(today),
    week = logs.filter((l) => l.credited && l.date >= start && l.date <= today);
  const domains = new Map();
  for (const l of week)
    domains.set(l.category, (domains.get(l.category) || 0) + 1);
  return {
    start,
    end: shift(start, 6),
    active: new Set(week.map((l) => l.date)).size,
    total: week.length,
    highest: Math.max(0, ...week.map((l) => l.level || 0)),
    favorite: [...domains].sort((a, b) => b[1] - a[1])[0]?.[0] || "—",
  };
}
export function distance(rows, index) {
  if (index < 0) return "";
  if (index === 0) return "Você lidera este período.";
  const prev = rows[index - 1],
    me = rows[index];
  const diff = prev.days - me.days;
  if (diff > 0)
    return (
      "Para empatar em dias ativos, faltam " +
      diff +
      (diff === 1 ? " dia." : " dias.") +
      " O volume desempata."
    );
  const n = prev.total - me.total + 1;
  return (
    "Com os mesmos dias ativos, " +
    n +
    (n === 1 ? " solução a mais basta" : " soluções a mais bastam") +
    " para passar."
  );
}
