import { shift, monday } from "./dates.js";
import { plural } from "./text.js";
// Anyone can send a photo, so only a confirmed solution is worth everything.
export const XP = 10;
export const PHOTO_XP = 5;
// A confirmed solution well above the rating.
export const HARD_XP = 13;
// The first solutions of the day are worth everything. After them each one is
// worth less, down to 1, so sending many does not pay off.
export const DAILY = 3;
export const EXTRA_XP = [5, 4, 3, 2, 1];
export const isHard = (level, rating) => level >= Math.max(800, rating) + 100;
// "before" is how many solutions the day already had.
export const worth = (before, confirmed, hard) =>
  before >= DAILY
    ? EXTRA_XP[Math.min(before - DAILY, EXTRA_XP.length - 1)]
    : !confirmed
      ? PHOTO_XP
      : hard
        ? HARD_XP
        : XP;
export const methods = [
  "Resolvi sozinho",
  "Com uma dica",
  "Com editorial",
  "Quero revisar",
];
const on = (category) => (a) =>
  a.categories.find(([k]) => k === category)?.[1] || 0;
const field = (name) => (a) => a[name] || 0;
export const tiers = ["Comuns", "Raras", "Épicas", "Lendárias"];
// One list for each tier, from what a beginner gets in the first days to what
// takes a year. Each line has the name, the goal, what it counts and how to
// read it from a person. The name is saved as the title of whoever chose it, so
// one that changes also goes in `renamed`.
const byTier = [
  [
    ["Primeiro passo", 1, "solução", field("all")],
    ["Prova Real", 1, "AC confirmado", field("confirmed")],
    ["Pegou no Tranco", 3, "dias seguidos", field("best")],
    ["Esquentou", 7, "dias seguidos", field("best")],
    ["Só Mais Uma", 5, "soluções no mesmo dia", field("busiest")],
    ["Turista", 2, "sites diferentes", field("sites")],
    ["Dez na Conta", 10, "soluções", field("all")],
  ],
  [
    ["Colecionador de Balões", 25, "soluções", field("all")],
    ["Maratonista", 30, "dias ativos", field("daysActive")],
    ["AC na Veia", 20, "ACs confirmados", field("confirmed")],
    ["Casca Grossa", 1600, "de rating em um problema", field("hardest")],
    ["Poliglota", 4, "sites diferentes", field("sites")],
    ["Eclético", 10, "assuntos diferentes", (a) => a.categories.length],
    ["Geômetra", 10, "de geometria", on("Geometria")],
    ["Domador de Árvores", 15, "de árvores", on("Árvores")],
    ["Dividiu, Achou", 15, "de busca binária", on("Busca binária")],
    ["Explorador de Grafos", 20, "de grafos", on("Grafos")],
    ["Guloso de Carteirinha", 20, "de guloso", on("Guloso")],
  ],
  [
    ["Centenário", 100, "soluções", field("all")],
    ["Imparável", 30, "dias seguidos", field("best")],
    ["Selo de Qualidade", 100, "ACs confirmados", field("confirmed")],
    ["Enciclopédia", 20, "assuntos diferentes", (a) => a.categories.length],
    ["Rato de Matemática", 25, "de matemática", on("Matemática")],
    [
      "Memória de Elefante",
      25,
      "de programação dinâmica",
      on("Programação dinâmica"),
    ],
    ["Mestre das Strings", 30, "de strings", on("Strings")],
  ],
  [
    ["Chama Eterna", 100, "dias seguidos", field("best")],
    ["Lenda", 2000, "de rating em um problema", field("hardest")],
    ["Boss Final", 2400, "de rating em um problema", field("hardest")],
    ["Meio Milhar", 500, "soluções", field("all")],
    ["Patrimônio da Casa", 365, "dias ativos", field("daysActive")],
  ],
];
const renamed = {
  "Especialista em DP": "Memória de Elefante",
  "Guloso Assumido": "Guloso de Carteirinha",
  "Fogo Eterno": "Chama Eterna",
};
export const nowCalled = (title) => renamed[title] || title;
export const achievements = byTier.flatMap((list, tier) =>
  list.map(([name, goal, unit, read]) => ({ name, goal, unit, read, tier })),
);
export const tierOf = (name) =>
  achievements.find((a) => a.name === name)?.tier || 0;
export const titles = (a) =>
  achievements.filter((t) => t.read(a) >= t.goal).map((t) => t.name);
// What the achievements need besides the public numbers.
export function feats(logs, best) {
  const valid = logs.filter((l) => l.credited),
    perDay = new Map();
  for (const l of valid) perDay.set(l.date, (perDay.get(l.date) || 0) + 1);
  return {
    best,
    busiest: Math.max(0, ...perDay.values()),
    confirmed: valid.filter(
      (l) => l.verifiedBy || ["approved", "auto"].includes(l.beeReview),
    ).length,
    hardest: Math.max(0, ...valid.map((l) => l.level || 0)),
    sites: new Set(
      valid.map((l) => l.source).filter((s) => s && s !== "Manual"),
    ).size,
  };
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
// Codeforces is the largest and has official levels, so it comes twice.
const rotation = ["Codeforces", "AtCoder", "CSES", "Codeforces", "beecrowd"];
// "turn" is the number of the day and rotates the sites among the three tabs.
// Without it, the nearest problem wins, wherever it comes from.
export function dailyProblems(pool, rating, saved = [], site = "Todos", turn) {
  // No problem is below 800, and the challenge still has to be harder.
  rating = Math.max(800, rating);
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
    const goal = Math.max(800, rating + [-200, 0, 200][i]);
    const preferred =
      site !== "Todos"
        ? free.filter((q) => q.s === site)
        : turn === undefined
          ? free
          : free.filter(
              (q) =>
                q.s === rotation[(turn * 3 + i) % rotation.length] &&
                Math.abs(q.r - goal) <= 100,
            );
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
// Who trained as much shares the position: 1, 1 and then 3.
const even = (a, b) => a.days === b.days && a.total === b.total;
export function places(rows) {
  const at = [];
  for (const [i, r] of rows.entries())
    at.push(i && even(r, rows[i - 1]) ? at[i - 1] : i + 1);
  return at;
}
export function distance(rows, index) {
  const me = rows[index];
  if (!me) return "";
  const place = places(rows)[index];
  if (place === 1) {
    if (!me.total) return "Ninguém treinou ainda, larga na frente!";
    return rows[1] && even(rows[1], me)
      ? "Empate no topo! Mais uma desempata"
      : "No topo! Agora segura";
  }
  const prev = rows[place - 2],
    diff = prev.days - me.days;
  if (diff > 0)
    return plural(diff, "dia ativo", "dias ativos") + " pra empatar";
  return (
    plural(prev.total - me.total + 1, "solução", "soluções") + " pra passar"
  );
}
