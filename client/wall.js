// The reactions on the wall: sending one, and telling about the ones that came.
import { cheerText, crew, crowd } from "../wall.js";
import { esc } from "../views.js";
import { say } from "../tour.js";
import { icon } from "../icons.js";
import { learn } from "./coach.js";
import { api } from "./server.js";
import { u, update } from "./state.js";
// By day, how many reactions the person already saw on this device.
const key = () => "queijos:" + u.login;
const got = () =>
  (u.wall || []).filter((c) => c.login === u.login && c.by?.length);
// On "Hoje", until the person goes to the wall.
export function news() {
  let seen;
  try {
    seen = JSON.parse(localStorage.getItem(key())) || {};
  } catch {
    return "";
  }
  const names = got()
    .filter((c) => c.by.length > (seen[c.date] || 0))
    .flatMap((c) => c.by);
  const who = [...new Set(names)];
  if (!who.length || !crowd(u)) return "";
  const text = `${esc(crew(who))} ${who.length > 1 ? "mandaram" : "mandou"} queijo!`;
  return `<button class="tip" data-do="wall">${say(text, "span")}${icon("chevron-right")}</button>`;
}
export function visited() {
  learn("wall");
  const seen = Object.fromEntries(got().map((c) => [c.date, c.by.length]));
  try {
    localStorage.setItem(key(), JSON.stringify(seen));
  } catch {}
}
function paint(b, on) {
  const count = b.querySelector("b");
  b.setAttribute("aria-pressed", on);
  b.classList.toggle("pop", on);
  count.textContent = cheerText(
    (Number(count.textContent) || 0) + (on ? 1 : -1),
  );
}
export const actions = {
  async cheer(b) {
    const { login, date } = b.dataset,
      on = b.getAttribute("aria-pressed") !== "true";
    // Shows at once. The answer draws the wall again with everybody's.
    paint(b, on);
    try {
      update(await api("cheer", { login, date, on }));
    } catch (e) {
      paint(b, !on);
      throw e;
    }
  },
};
