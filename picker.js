import { esc } from "./views.js";
import { balloon } from "./art.js";
import { cses } from "./catalog.js";
import { family } from "./classify.js";
import { ours } from "./problems.js";
import { beeProblemId } from "./beecrowd.js";
import { options } from "./views.js";
const sites = ["Todos", "Codeforces", "AtCoder", "beecrowd", "CSES", ours];
const step = 20;
const icon = (n) => '<i data-lucide="' + n + '"></i>';
const plain = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
export const fresh = () => ({
  site: "Todos",
  level: "",
  tag: "",
  text: "",
  shown: step,
});
// Closest to the target first. Problems of the same level take turns between
// the sites, so no site hides the others.
export function matching(items, { site, level, tag, text }, target) {
  const bee = !/^\s*\d+\s*$/.test(text) && beeProblemId(text);
  if (bee) text = "beecrowd " + bee;
  const words = plain(text).split(/\s+/).filter(Boolean);
  const turns = new Map();
  return items
    .filter(
      (q) =>
        (site === "Todos" || q.s === site) &&
        (!level || q.r === Number(level)) &&
        (!tag || q.tags.includes(tag)) &&
        (!words.length ||
          words.every((w) => plain(q.title + " " + q.s).includes(w))),
    )
    .map((q) => {
      const key = q.s + q.r,
        turn = turns.get(key) || 0;
      turns.set(key, turn + 1);
      return { q, turn, far: Math.abs(q.r - target) };
    })
    .sort((a, b) => a.far - b.far || a.q.r - b.q.r || a.turn - b.turn)
    .map(({ q }) => q);
}
// One of the closest matches, never the problem already on screen.
export function surprise(found, current) {
  const near = found.filter((q) => q.title !== current).slice(0, 30);
  return near[Math.floor(Math.random() * near.length)];
}
export function results(found, state, current) {
  if (!found.length)
    return '<p class="hint">Nada por aqui, tente outro filtro</p>';
  const rows = found
    .slice(0, state.shown)
    .map(
      (q) =>
        `<button class="line pick" data-do="choose" data-title="${esc(q.title)}" ${q.title === current ? 'aria-current="true"' : ""}>${balloon(family(q.tag))}<span>${esc(q.name)}<em>${esc(q.s)} ${esc(q.id)}${q.tag === "Outros" ? "" : " · " + esc(q.tag)}</em></span><b>${q.s === "Codeforces" ? "" : "≈ "}${q.r}</b></button>`,
    )
    .join("");
  return (
    `<p class="hint">${found.length.toLocaleString("pt-BR")} ${found.length === 1 ? "problema" : "problemas"}</p>${rows}` +
    (found.length > state.shown
      ? '<button class="external space" data-do="pickMore">Mostrar mais</button>'
      : "")
  );
}
const choice = (value, label, now) =>
  `<option value="${esc(String(value))}" ${String(value) === now ? "selected" : ""}>${esc(String(label))}</option>`;
export function picker(items, state, target) {
  const here = items.filter(
    (q) => state.site === "Todos" || q.s === state.site,
  );
  // CSES is a closed list that people finish, so it shows how much is done.
  const done = cses.length - here.length;
  const levels = [...new Set(here.map((q) => q.r))].sort((a, b) => a - b);
  const tags = [...new Set(here.flatMap((q) => q.tags))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  return `<div id="picker"><div class="switch sites" role="group" aria-label="Plataforma">${sites
    .filter((s) => s !== ours || items.some((q) => q.s === ours))
    .map(
      (s) =>
        `<button data-do="pickSite" data-site="${s}" aria-pressed="${s === state.site}" class="${s === state.site ? "active" : ""}">${s}</button>`,
    )
    .join("")}</div>${state.site === "CSES" ? `<div class="measure"><progress max="${cses.length}" value="${done}" aria-hidden="true"></progress><span>Você já fez ${done} das ${cses.length} questões</span></div>` : ""}
 <input id="pickText" type="search" aria-label="Buscar problema" placeholder="Nome ou código" autocomplete="off" value="${esc(state.text)}">
 <div class="pickFilters"><label>Rating<select id="pickLevel">${choice("", "Perto de " + target, state.level)}${levels.map((r) => choice(r, r, state.level)).join("")}</select></label>
 <label>Assunto<select id="pickTag">${choice("", "Todos", state.tag)}${tags.map((t) => choice(t, t, state.tag)).join("")}</select></label></div>
 <button class="external" data-do="pickAny">${icon("shuffle")} Me surpreenda</button>
 <div id="picks"></div>
 <button class="center" data-do="suggestQuestion">Faltou alguma? Sugira uma questão</button></div>`;
}
export const ratings = (selected) =>
  Array.from({ length: 28 }, (_, i) => 800 + i * 100)
    .map((r) => `<option ${r === selected ? "selected" : ""}>${r}</option>`)
    .join("");
export const suggestion = () =>
  `<form id="suggest"><p class="hint">Vale lista da faculdade, OBI e outros sites. Entra pra todo mundo depois que o admin aprovar</p>
 <label>Nome<input name="name" required maxlength="80"></label>
 <label>Link<input name="url" type="url" required maxlength="300" placeholder="https://"></label>
 <label>Rating<select name="level"><option value="">Não sei</option>${ratings()}</select></label>
 <label>Assunto<select name="category" required><option value="">Escolha</option>${options()}</select></label>
 <button class="primary">Mandar sugestão</button></form>`;
