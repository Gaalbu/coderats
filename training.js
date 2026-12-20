import { shift, monday } from "./dates.js";
// Anyone can send a photo, so only a confirmed solution is worth everything.
export const XP = 10;
export const PHOTO_XP = 5;
// Nobody checks the photo, so sending many of them does not pay off.
export const PHOTO_LIMIT = 3;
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
// Reserve all surviving choices before filling holes. At the rating floor
// warm-up and practice often have the same nearest problem.
export function dailyProblems(pool, rating, saved = [], site = "Todos") {
  const used = new Set();
  const slots = [0, 1, 2].map((i) => {
    const q = saved[i] && pool.find((item) => item.url === saved[i]);
    if (!q || used.has(q.url)) return null;
    used.add(q.url);
    return q;
  });
  // Give the default practice tab first pick at the user's exact rating.
  for (const i of [1, 0, 2]) {
    if (slots[i]) continue;
    const free = pool.filter((q) => !used.has(q.url));
    const preferred =
      site === "Todos" ? free : free.filter((q) => q.s === site);
    const q = recommend(preferred.length ? preferred : free, rating, i);
    if (q) {
      slots[i] = q;
      used.add(q.url);
    }
  }
  return slots;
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
    xp: week.reduce((n, l) => n + l.xp, 0),
    highest: Math.max(0, ...week.map((l) => l.level || 0)),
    favorite: [...domains].sort((a, b) => b[1] - a[1])[0]?.[0] || "—",
  };
}
export function distance(rows, index) {
  if (index < 0) return "";
  if (!index) return "No topo! Agora segura";
  const prev = rows[index - 1],
    me = rows[index],
    diff = prev.days - me.days;
  if (diff > 0)
    return diff + (diff === 1 ? " dia ativo" : " dias ativos") + " pra empatar";
  const n = prev.total - me.total + 1;
  return n + (n === 1 ? " solução" : " soluções") + " pra passar";
}
