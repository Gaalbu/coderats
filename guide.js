// Short guides over the real screens: Pingo points at a button and moves on
// when the person gets to the next screen, by whatever way.
import { rat } from "./art.js";
// The last stage found on screen is the current one. With more than one stop,
// "Próximo" walks through them.
const guides = {
  team: [
    ['nav [data-do="4"]:not(.active)', "Toque em Turma"],
    ['main [data-do="section"][data-i="2"]:not(.active)', "Agora em Equipe"],
    ["main .slots", ["main .slots", "Seu trio já tá completo!"]],
    ['main .primary[data-do="create"]', "Crie a sua! Cabem 3 pessoas"],
    ["#team [name=name]", "Dê um nome. A foto é opcional"],
    ["#team:valid .primary", "Ficou bom! Agora é só criar"],
    ['main .primary[data-do="shareTeam"]', "Falta a galera! Toque em Convidar"],
    [
      "dialog #shareUrl",
      ["dialog .primary", "Mande o link! Quem abrir entra na sua equipe"],
    ],
  ],
  profile: [
    ['nav [data-do="3"]:not(.active)', "Toque em Perfil"],
    ['main [data-do="profileHome"]', "Volte pro Perfil"],
    [
      "main .editPic",
      ["main .editPic", "Na foto você troca nome, foto e contas"],
      ['main [data-do="titles"]', "Aqui você escolhe um título pro ranking"],
      ['main [data-do="settings"]', "E aqui o tema, claro ou escuro"],
    ],
    [
      "#profile",
      ["#profile .pics", "Sua foto, a do Codeforces ou o Pingo"],
      ["#profile [name=handle]", "Com sua conta aqui, dá pra confirmar seus ACs"],
      ["#profile .primary", "Gostou? É só salvar", true],
    ],
  ],
  feedback: [
    ['nav [data-do="3"]:not(.active)', "Toque em Perfil"],
    ['main [data-do="profileHome"]', "Volte pro Perfil"],
    ['main [data-do="settings"]', "Toque na engrenagem"],
    ['dialog [data-do="feedback"]', "Agora em Feedback"],
    [
      "dialog #feedback",
      ["#feedback [name=kind]", "Achou um bug ou teve uma ideia?"],
      ["#feedback [name=message]", "Conte o que rolou e em qual tela"],
      ["#feedback .primary", "Mande! O admin lê tudo"],
    ],
  ],
};
const icon = (n) => `<i data-lucide="${n}"></i>`;
export const guideList = (item) =>
  item("tourAgain", "Primeiros passos", "party-popper") +
  item("guideTeam", "Montar equipe e convidar", "users") +
  item("guideProfile", "Personalizar o perfil", "user-round") +
  item("guideFeedback", "Mandar feedback", "message-circle");
let stages, passed, timer, bubble, target, shown;
const find = (selector) => {
  const dialog = document.querySelector("dialog"),
    el = document.querySelector(selector);
  if (!el || (dialog.open && !dialog.contains(el))) return null;
  return el.getClientRects().length ? el : null;
};
// Where the person is: the stage, its stop and what to point at.
export function locate(name, done = new Map(), look = find) {
  const list = guides[name];
  for (let i = list.length - 1; i >= 0; i--) {
    const [on, ...rest] = list[i];
    if (!look(on)) continue;
    // A plain text means the stage itself is the button to tap.
    const stops = typeof rest[0] === "string" ? [[on, rest[0], true]] : rest;
    const n = Math.min(done.get(i) || 0, stops.length - 1);
    const [selector, text, tap] = stops[n];
    return { stage: i, stop: n, selector, text, tap, last: n === stops.length - 1 };
  }
  return null;
}
function place() {
  if (!bubble?.isConnected || !target?.isConnected) return;
  const r = target.getBoundingClientRect(),
    h = bubble.offsetHeight,
    below = r.bottom + 12 + h < window.innerHeight;
  bubble.style.top =
    Math.max(8, below ? r.bottom + 12 : r.top - h - 12) + "px";
}
function tick(draw) {
  const now = locate(stages, passed);
  const el = now && find(now.selector);
  if (el !== target) target?.classList.remove("guided");
  target = el;
  if (!el) {
    bubble?.remove();
    shown = "";
    return;
  }
  el.classList.add("guided");
  const key = now.stage + ":" + now.stop;
  const home = document.querySelector("dialog[open]:not(.help)") || document.body;
  if (key !== shown || !bubble?.isConnected || bubble.parentNode !== home) {
    bubble?.remove();
    bubble = document.createElement("aside");
    bubble.id = "guide";
    bubble.setAttribute("role", "status");
    bubble.innerHTML = `${rat}<p>${now.text}</p>${now.tap ? "" : `<button class="guideNext" data-do="guideNext">${now.last ? "Entendi!" : "Próximo"}</button>`}<button data-do="guideEnd" aria-label="Sair do tutorial">${icon("x")}</button>`;
    home.append(bubble);
    draw();
    if (key !== shown) el.scrollIntoView({ block: "center" });
    shown = key;
  }
  place();
}
export function startGuide(name, draw) {
  endGuide();
  stages = name;
  passed = new Map();
  // Screens are redrawn all the time, so looking again is simpler than
  // following every change.
  timer = setInterval(() => tick(draw), 200);
  window.addEventListener("scroll", place, true);
  tick(draw);
}
export function nextStop() {
  const now = locate(stages, passed);
  if (!now || now.last) return endGuide();
  passed.set(now.stage, now.stop + 1);
}
// Tapping what Pingo points at also counts as seen.
export function tapped(el) {
  if (!stages || !target?.contains(el) || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return;
  const now = locate(stages, passed);
  if (now && !now.tap && !now.last) passed.set(now.stage, now.stop + 1);
}
export function endGuide() {
  clearInterval(timer);
  window.removeEventListener("scroll", place, true);
  target?.classList.remove("guided");
  bubble?.remove();
  stages = bubble = target = null;
  shown = "";
}
