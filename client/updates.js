// Things that happen by themselves: a new version, the day that turned and the
// star that asks for attention.
import { playerDay } from "../dates.js";
import { icon } from "../icons.js";
import { newVersion } from "../update.js";
import { esc } from "../views.js";
import { $, dialog } from "./dom.js";
import { render } from "./navigation.js";
import { reload } from "./server.js";
import { sendQuietly } from "./session.js";
import { days, page, today, u } from "./state.js";
// A strip at the bottom of the screen, gone after one tap.
let release,
  ignored = "";
async function look() {
  const found = await newVersion().catch(() => null);
  if (!found || found.name === ignored || $("#update")) return;
  release = found;
  document.body.insertAdjacentHTML(
    "beforeend",
    `<aside id="update" class="strip" role="status"><b>Saiu versão nova!${found.notes ? `<small>${esc(found.notes)}</small>` : ""}</b><button class="primary" data-do="update">Atualizar</button><button data-do="updateLater" aria-label="Agora não">${icon("x")}</button></aside>`,
  );
}
export const actions = {
  updateLater() {
    ignored = release.name;
    $("#update").remove();
  },
  async update(b) {
    b.disabled = true;
    b.textContent = "Baixando…";
    try {
      await release.install(
        (n) =>
          (b.textContent = n < 100 ? "Baixando… " + n + "%" : "Instalando…"),
      );
      b.textContent = "Atualizar";
    } catch (e) {
      b.textContent = "Tentar de novo";
      throw e;
    } finally {
      b.disabled = false;
    }
  },
};
look();
setInterval(() => !document.hidden && look(), 1800000).unref?.();
// Nobody asked for these two, so without a network they stay quiet.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  look();
  sendQuietly();
  if (u && !dialog.open)
    reload((user) => user.today !== today || page === 2 || page === 4).catch(
      () => {},
    );
});
setInterval(() => {
  if (!u || document.hidden || dialog.open) return;
  if (today !== playerDay((d) => days.has(d))) reload().catch(() => {});
  // The scene follows the clock. Nothing is drawn when it did not change.
  else if (page === 0) render();
}, 60000).unref?.();
// The network may come back without the browser noticing.
setInterval(() => !document.hidden && sendQuietly(), 300000).unref?.();
// Keeps the app on the device, to open without a network. See public/sw.js.
window.addEventListener("load", () =>
  navigator.serviceWorker?.register("/sw.js").catch(() => {}),
);
// After a while without a touch, the star asks for attention.
const root = document.documentElement,
  QUIET = 5000;
let touched, resting;
function rest() {
  const left = touched + QUIET - Date.now();
  resting = left > 0 && setTimeout(rest, left);
  if (resting) resting.unref?.();
  else root.classList.add("idle");
}
// Runs on every move of a finger, so it hardly does anything.
function awake() {
  touched = Date.now();
  if (resting) return;
  root.classList.remove("idle");
  rest();
}
for (const kind of ["pointerdown", "pointermove", "keydown", "scroll"])
  window.addEventListener(kind, awake, { capture: true, passive: true });
awake();
