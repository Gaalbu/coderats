import { rat, balloon } from "./art.js";
import { family } from "./classify.js";
import { icon } from "./icons.js";
import { esc } from "./views.js";
export const levels = ["Tô começando", "Já me viro", "Já sei das manhas 🐀"];
export const say = (text, tag = "h1") =>
  `<div class="say">${rat}<${tag} class="bubble">${text}</${tag}></div>`;
const card = (q) =>
  `<section class="found">${balloon(family(q.tag))}<div><b>${esc(q.name)}</b><em>${esc(q.tag)} · ${q.r}</em></div></section>`;
// The whole idea, before asking anything.
const idea = [
  [
    "code-xml",
    "Resolva um problema por dia, no Codeforces, beecrowd, AtCoder ou CSES",
  ],
  ["camera", "Volte aqui e registre com o link ou um print do Accepted"],
  [
    "flame",
    "Cada dia enche um balão, aumenta sua sequência e te sobe no ranking",
  ],
];
const meeting = () =>
  say("Sou o Pingo! Funciona assim:") +
  `<ol class="idea">${idea.map(([svg, text]) => `<li>${icon(svg)}<span>${text}</span></li>`).join("")}</ol>` +
  '<button class="primary" data-do="tourMeet">Bora!</button><button class="center" data-do="tourAccount">Já uso Codeforces ou AtCoder</button>';
// Whoever already competes brings the level from there.
export const bring = () =>
  `<form id="bring"><p>Seu rating do Codeforces já escolhe os desafios</p><label>Codeforces<input name="handle" autocapitalize="none" spellcheck="false" placeholder="Usuário ou link"></label><label>AtCoder<input name="atHandle" autocapitalize="none" spellcheck="false" placeholder="Usuário ou link"></label><button class="primary">Ir direto pro treino</button></form>`;
// The fourth step is the celebration after the first real solution. `met` says
// that Pingo already told how it works.
export function tour(step, q, met) {
  if (step === 1 && !met) step = 0;
  const body = {
    0: meeting,
    1: () =>
      say("Qual seu nível?") +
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
  return `<main class="tour enter"><div class="steps"><div role="img" aria-label="Passo ${step + 1} de 5">${[0, 1, 2, 3, 4].map((i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div><button data-do="tourSkip">Pular</button></div>${body()}</main>`;
}
