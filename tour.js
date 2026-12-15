import { rat, balloon } from "./art.js";
import { family } from "./classify.js";
import { esc } from "./views.js";
export const levels = ["Tô começando", "Já me viro", "Já sei das manhas 🐀"];
export const say = (text, tag = "h1") =>
  `<div class="say">${rat}<${tag} class="bubble">${text}</${tag}></div>`;
const card = (q) =>
  `<section class="found">${balloon(family(q.tag))}<div><b>${esc(q.name)}</b><em>${esc(q.tag)} · ${q.r}</em></div></section>`;
// The fourth step is the celebration after the first real solution.
export function tour(step, q) {
  const body = {
    1: () =>
      say("Sou o Pingo! Qual seu nível?") +
      levels
        .map(
          (name, i) =>
            `<button class="level" data-do="tourLevel" data-i="${i}"><span class="bunch">${balloon(["code", "graph", "math"][i]).repeat(i + 1)}</span>${name}</button>`,
        )
        .join(""),
    2: () =>
      say("Bora resolver este!") +
      card(q) +
      `<a class="primary pulse" data-do="tourOpen" target="_blank" rel="noopener" href="${q.url}">Abrir problema</a><button class="center" data-do="tourReady">Já resolvi outro hoje</button>`,
    3: () =>
      say("Resolveu? Toque no +") +
      card(q) +
      `<a class="external" target="_blank" rel="noopener" href="${q.url}">Abrir de novo</a>`,
  }[step];
  return `<main class="tour enter"><div class="steps"><div role="img" aria-label="Passo ${step} de 4">${[1, 2, 3, 4].map((i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div><button data-do="tourSkip">Pular</button></div>${body()}</main>`;
}
