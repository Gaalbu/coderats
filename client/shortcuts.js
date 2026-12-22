// Faster ways for whoever already knows the app: keys, a link pasted on any
// screen, and what arrives from outside in the address.
import { beeClipboard } from "../beecrowd.js";
import { submissionOf } from "../links.js";
import { native } from "../native.js";
import { lookup } from "./daily.js";
import { $, dialog, modal, toast } from "./dom.js";
import { hasPhoto } from "./register.js";
import { page, u } from "./state.js";

// As if the person had tapped a button, so errors show in the same way.
function tap(action) {
  const b = document.createElement("button");
  b.dataset.do = action;
  b.hidden = true;
  document.body.append(b);
  b.click();
  b.remove();
}
const free = () => u && !u.tour && !dialog.open && !$("dialog.help[open]");
const typing = (el) =>
  !!el.closest?.("input,select,textarea,[contenteditable]");
// Opens the form with the problem already there.
function register(text) {
  tap("quick");
  const field = $("#problem");
  if (!field) return;
  if (hasPhoto()) return toast("Termine este registro primeiro");
  field.value = text;
  for (const kind of ["input", "change"])
    field.dispatchEvent(new Event(kind, { bubbles: true }));
}
const keys = {
  1: ["Hoje", () => tap("0")],
  2: ["Ranking", () => tap("2")],
  3: ["Turma", () => tap("4")],
  4: ["Perfil", () => tap("3")],
  N: ["Registrar solução", () => tap("quick")],
  O: [
    "Abrir o desafio do dia",
    () => {
      if (page !== 0) tap("0");
      $('main [data-do="open"]')?.click();
    },
  ],
  "/": ["Buscar problema", () => tap("swap")],
  T: ["Trilha", () => tap("trail")],
  C: ["Conquistas", () => tap("titles")],
  "?": ["Esta lista", () => tap("shortcuts")],
};
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return;
  if (!free() || typing(e.target)) return;
  const key = keys[e.key.toUpperCase()];
  if (!key) return;
  e.preventDefault();
  key[1]();
  // Ready to type, after the letter of the shortcut is gone.
  $("#pickText")?.focus();
});
document.addEventListener("paste", (e) => {
  if (!free() || typing(e.target)) return;
  const text = (e.clipboardData?.getData("text/plain") || "").trim();
  if (!text || text.length > 220 || beeClipboard(text)) return;
  if (submissionOf(text) || (/^https?:\/\//.test(text) && lookup(text)))
    register(text);
});

// The shortcuts of the icon and what another app shared. Read before anything
// else changes the address, and used once somebody is in.
const places = { registrar: "quick", hoje: "0", ranking: "2", trilha: "trail" };
export function wish(search) {
  const asked = new URLSearchParams(search);
  // Each app puts the address in a different field, some along with a text.
  const shared = ["link", "texto", "titulo"]
    .map((name) => asked.get(name)?.match(/https?:\/\/\S+/)?.[0])
    .find(Boolean);
  return { link: shared?.slice(0, 220), action: places[asked.get("ir")] };
}
let wanted = wish(location.search);
if (wanted.link || wanted.action)
  history.replaceState(null, "", location.pathname + location.hash);
export function arrive() {
  if (!u) return;
  const { link, action } = wanted;
  wanted = {};
  // The tutorial comes first.
  if (u.tour) return;
  if (link) register(link);
  else if (action) tap(action);
}
const list = (rows) =>
  `<dl class="keys">${rows.map(([key, what]) => `<dt><kbd>${key}</kbd></dt><dd>${what}</dd>`).join("")}</dl>`;
const touch = [
  [
    "Cole um link",
    "Em qualquer tela do computador, o registro já abre preenchido",
  ],
  ["Busca", "Junte assunto e rating: “grafos 1400”"],
  ["CF 4A", "No registro, o código basta. Também vale abc300_c ou cses 1068"],
  ...(native
    ? []
    : [
        ["Ícone", "Segure o ícone do app instalado e vá direto pro registro"],
        [
          "Compartilhar",
          "No Android, com o app instalado pelo Chrome, mande o link do AC pro ACaí",
        ],
      ]),
];
export const actions = {
  shortcuts: () =>
    modal(
      "Atalhos",
      list(touch) +
        "<h3>No teclado</h3>" +
        list(Object.entries(keys).map(([key, [what]]) => [key, what])),
    ),
};
