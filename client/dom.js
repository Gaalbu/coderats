// The pieces of the page that every screen uses.
import { ask } from "../help.js";
import { icon } from "../icons.js";
export const $ = (s) => document.querySelector(s);
export const app = $("#app"),
  dialog = $("dialog");
const output = $("output");
let timer, after;
// Takes everything there is to tell at once: a second call replaces the first.
export function toast(...news) {
  const text = news.filter(Boolean).join("\n");
  if (!text) return;
  clearTimeout(timer);
  // Under an open dialog nobody would see it.
  (dialog.open ? dialog : document.body).append(output);
  output.textContent = text;
  output.hidden = false;
  timer = setTimeout(hush, Math.max(4000, text.length * 70));
}
const hush = () => (output.hidden = true);
output.addEventListener("click", hush);
// `help` is the name of a text of help.js, behind a "?".
export function modal(title, body, help) {
  document.body.append(output);
  dialog.classList.remove("party");
  dialog.innerHTML = `<div class="heading"><h2>${title}</h2>${help ? ask(help) : ""}<button data-do="close" aria-label="Fechar">${icon("x")}</button></div>${body}`;
  // The first title is the name of the dialog. The celebration has its own.
  const name = dialog.querySelector("h2:not(:empty)");
  if (name) name.id = "dialogTitle";
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
// Runs once, when the open dialog closes in whatever way.
export const afterClose = (next) => (after = next);
dialog.addEventListener("close", () => {
  // Another one may already be on screen.
  if (dialog.open) return;
  document.body.append(output);
  dialog.innerHTML = "";
  const next = after;
  after = null;
  next?.();
});
// A tap outside closes it, unless there is something being filled in.
let outside = false;
const isOutside = (e) => {
  const r = dialog.getBoundingClientRect();
  return (
    e.target === dialog &&
    (e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom)
  );
};
dialog.addEventListener("pointerdown", (e) => (outside = isOutside(e)));
dialog.addEventListener("click", (e) => {
  if (outside && isOutside(e) && !dialog.querySelector("form")) dialog.close();
});
// Copies what is in a field. When the browser refuses, it stays selected.
export async function copyField(field, what) {
  field.select();
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(field.value);
    else if (!document.execCommand("copy")) throw Error();
    toast(what + " copiado!");
  } catch {
    toast(what + " selecionado, agora toque em Copiar");
  }
}
export function dropDialog() {
  after = null;
  dialog.close();
  dialog.innerHTML = "";
  document.body.append(output);
}
