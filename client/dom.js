// The pieces of the page that every screen uses.
import { ask } from "../help.js";
import { icon } from "../icons.js";
export const $ = (s) => document.querySelector(s);
export const app = $("#app"),
  dialog = $("dialog");
const output = $("output");
let timer, after;
export function toast(msg) {
  clearTimeout(timer);
  // Under an open dialog nobody would see it.
  (dialog.open ? dialog : document.body).append(output);
  output.textContent = msg;
  output.hidden = false;
  timer = setTimeout(() => (output.hidden = true), 4000);
}
// `help` is the name of a text of help.js, behind a "?".
export function modal(title, body, help) {
  document.body.append(output);
  dialog.classList.remove("party");
  dialog.innerHTML = `<div class="heading"><h2>${title}</h2>${help ? ask(help) : ""}<button data-do="close" aria-label="Fechar">${icon("x")}</button></div>${body}`;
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
export function dropDialog() {
  after = null;
  dialog.close();
  dialog.innerHTML = "";
  document.body.append(output);
}
