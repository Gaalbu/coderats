// One ladder for each subject: three problems of a level open the next one.
import { esc } from "./views.js";
import { balloon } from "./art.js";
import { family, parents } from "./classify.js";
import { methods } from "./training.js";
export const STEPS = 3;
const groups = [
  [
    "Base",
    ["Implementação", "Matemática", "Força bruta", "Ordenação", "Guloso", "Strings"],
  ],
  [
    "Meio do caminho",
    [
      "Dois ponteiros",
      "Busca binária",
      "Construção",
      "Teoria dos números",
      "Programação dinâmica",
      "Estruturas de dados",
      "Busca em grafos",
      "Árvores",
      "Combinatória",
      "Máscaras de bits",
    ],
  ],
  [
    "Avançado",
    [
      "Grafos",
      "Conjuntos disjuntos",
      "Caminhos mínimos",
      "Divisão e conquista",
      "Hashing",
      "Probabilidade",
      "Teoria dos jogos",
      "Geometria",
      "Fluxo em grafos",
      "Estruturas de sufixos",
    ],
  ],
];
const alone = methods.slice(0, 2);
// Everything solved, here or on Codeforces before. What needed the editorial
// does not prove the level yet.
export function solved(logs, past, remote) {
  const all = new Map();
  for (const [, r, c, i, , tags] of remote)
    if (past.has(c + i)) all.set("codeforces " + (c + i).toLowerCase(), { r, tags });
  for (const l of logs) {
    const key = l.title.toLowerCase().split(" · ")[0];
    if (l.method && !alone.includes(l.method)) all.delete(key);
    else if (l.level)
      all.set(key, { r: l.level, tags: [...new Set([l.category, ...l.tags])] });
  }
  return [...all.values()].map((q) => ({
    ...q,
    tags: [...new Set(q.tags.flatMap((t) => [t, parents[t] || t]))],
  }));
}
const top = (levels, n) => [...levels].sort((a, b) => b - a)[n - 1] || 0;
const round = (r) => Math.floor(r / 100) * 100;
export function trail(done, remote, rating) {
  const lowest = new Map(),
    highest = new Map();
  for (const [, r, , , , tags] of remote)
    for (const t of tags) {
      lowest.set(t, Math.min(r, lowest.get(t) || r));
      highest.set(t, Math.max(r, highest.get(t) || r));
    }
  return groups.flatMap(([group, subjects]) =>
    subjects
      .filter((name) => lowest.has(name))
      .map((name) => {
        const levels = done.filter((q) => q.tags.includes(name)).map((q) => q.r);
        const reached = round(top(levels, STEPS));
        // Nobody has to climb from the floor what they clearly know already.
        const level = Math.min(
          highest.get(name),
          Math.max(
            lowest.get(name),
            reached && reached + 100,
            round(rating - 300),
          ),
        );
        return {
          group,
          name,
          level,
          count: Math.min(STEPS, levels.filter((r) => r >= level).length),
          total: levels.length,
        };
      }),
  );
}
// The lowest step first, so no subject is left behind.
export const nextStep = (steps) =>
  steps
    .filter((s) => s.group !== "Avançado")
    .reduce(
      (best, s) =>
        !best ||
        s.level < best.level ||
        (s.level === best.level && s.count > best.count)
          ? s
          : best,
      null,
    );
// Well known problems come first, and the ones about fewer subjects at once.
const worth = (q) => (q.solved || 0) / q.tags.length;
export function problemFor(pool, { name, level }) {
  return pool
    .filter(
      (q) => q.s === "Codeforces" && q.r >= level && q.tags.includes(name),
    )
    .reduce(
      (best, q) =>
        !best || q.r < best.r || (q.r === best.r && worth(q) > worth(best))
          ? q
          : best,
      null,
    );
}
const ENOUGH = 6;
// People practice above their rating, so this takes the middle of what they
// solved, or the 30th hardest when there is a lot, minus 200. On 118 public
// accounts it missed by about 250 points, with few problems or many.
export const estimate = (done) => {
  if (done.length < ENOUGH) return 0;
  const n = Math.min(30, Math.ceil(done.length / 2));
  return Math.max(800, round(top(done.map((q) => q.r), n) - 200));
};
export const climbed = (before, after) =>
  after.find((s) => before.some((b) => b.name === s.name && b.level < s.level));
const icon = (n) => `<i data-lucide="${n}"></i>`;
const progress = (s) =>
  `<span class="steps" role="img" aria-label="${s.count} de ${STEPS}">${Array.from({ length: STEPS }, (_, i) => `<i class="${i < s.count ? "on" : ""}"></i>`).join("")}</span>`;
export const shortcut = (s, guess) =>
  s
    ? `<button class="nextContest" data-do="trail">${icon("chart-no-axes-column")}<span><b>Trilha</b><em>${esc(s.name)} ${s.level} · ${s.count} de ${STEPS}</em>${guess ? "<em>Dá pra ajustar seu rating</em>" : ""}</span>${icon("chevron-right")}</button>`
    : "";
export const better = (level, rating) =>
  `<section class="guess"><p>Pelo que você já resolveu, seu rating deve andar por volta de <b>${level}</b>. Aqui ele tá em ${rating}</p><button class="primary" data-do="useGuess" data-level="${level}">Usar ${level}</button></section>`;
export function trailPage(steps, next, guess, linked) {
  if (!steps.length)
    return "<p>O Codeforces não respondeu, tente de novo daqui a pouco</p>";
  const row = (s) =>
    `<button class="line pick" data-do="climb" data-name="${esc(s.name)}">${balloon(family(s.name))}<span>${esc(s.name)}<em>${s.total} ${s.total === 1 ? "resolvido" : "resolvidos"}</em></span>${progress(s)}<b>${s.level}</b></button>`;
  return `<div id="trail"><p class="hint">Resolva ${STEPS} de um nível pra subir 100. Toque no assunto e ele vira seu desafio${linked ? "" : "<br>Com seu Codeforces no perfil, o que você já fez lá também conta"}</p>${guess}
 <h3>Próximo passo</h3>${row(next)}
 ${groups.map(([group]) => `<h3>${group}</h3>${steps.filter((s) => s.group === group).map(row).join("")}`).join("")}</div>`;
}
