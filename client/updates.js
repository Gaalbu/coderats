// Things that happen by themselves: a new version, the day that turned and the
// star that asks for attention.
import { playerDay } from "../dates.js";
import { icon } from "../icons.js";
import { newVersion } from "../update.js";
import { esc } from "../views.js";
import { $, dialog, toast } from "./dom.js";
import { render } from "./navigation.js";
import { api } from "./server.js";
import { days, page, today, u, update } from "./state.js";
import { mood, state } from "./today.js";
// A strip at the bottom of the screen, gone after one tap.
let release,
  ignored = "";
async function look() {
  const found = await newVersion().catch(() => null);
  if (!found || found.name === ignored || $("#update")) return;
  release = found;
  document.body.insertAdjacentHTML(
    "beforeend",
    `<aside id="update" role="status"><b>Saiu versão nova!${found.notes ? `<small>${esc(found.notes)}</small>` : ""}</b><button class="primary" data-do="update">Atualizar</button><button data-do="updateLater" aria-label="Agora não">${icon("x")}</button></aside>`,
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
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  look();
  if (u && !dialog.open)
    api("me")
      .then((data) => {
        if (u && (data.today !== today || page === 2 || page === 4))
          update(data);
      })
      .catch((err) => toast(err.message));
});
setInterval(() => {
  if (!u || document.hidden || dialog.open) return;
  if (today !== playerDay((d) => days.has(d)))
    api("me")
      .then(update)
      .catch(() => {});
  else if (page === 0) {
    const scene = $(".scene");
    if (scene?.dataset.mood !== mood() || !scene.classList.contains(state()))
      render();
  }
}, 60000).unref?.();
// After a while without a touch, the star asks for attention.
let resting;
function awake() {
  clearTimeout(resting);
  document.documentElement.classList.remove("idle");
  resting = setTimeout(
    () => document.documentElement.classList.add("idle"),
    5000,
  );
  resting.unref?.();
}
for (const kind of ["pointerdown", "pointermove", "keydown", "scroll"])
  window.addEventListener(kind, awake, { capture: true, passive: true });
awake();
