// The frame around the screens: header, bar at the bottom and which one shows.
import { logo } from "../art.js";
import { icon } from "../icons.js";
import { app } from "./dom.js";
import { api, track } from "./server.js";
import { goTo, page, tabs, u, update } from "./state.js";
// By number, as in `tabs`: `draw` gives the HTML and `ready` runs after it is
// on the page. main.js fills this in, so no screen has to know the others.
export const screens = {};
// While true, the tutorial lets the person use the normal screens.
export let roaming = false;
export const roam = (free) => (roaming = free);
let profilePage = 3,
  previousPage = -1;
const positions = new Map();
export function changePage(next) {
  positions.set(page, window.scrollY);
  goTo(next);
  if (next === 3 || next === 1) profilePage = next;
  track("view", tabs[page]);
  render();
  window.scrollTo(0, positions.get(page) || 0);
}
export function navigation(coach) {
  const pending = u.board.filter((a) => a.relation === "received").length;
  return `<nav class="${coach ? "coach" : ""}">${[0, 2, -1, 4, 3].map((i) => (i === -1 ? `<button class="register ${page === 5 ? "active" : ""} ${coach ? "pulse" : ""}" data-do="quick">${icon("plus")}Registrar</button>` : `<button ${coach ? "disabled" : ""} data-do="${i}" class="${page === i || (page === 1 && i === 3) ? "active" : ""}">${icon(["house", "", "trophy", "user-round", "users"][i])}${tabs[i]}${i === 4 && pending ? `<b class="notice">${pending}</b>` : ""}</button>`)).join("")}</nav>`;
}
export function render() {
  if (u.tour && !roaming) {
    previousPage = -1;
    app.innerHTML = screens.tour.draw();
    return;
  }
  const changed = previousPage !== page;
  previousPage = page;
  app.innerHTML = `<header><button data-do="0">${logo}ACaí</button><button class="starLink" aria-label="Dar uma estrela no GitHub" data-do="star">${icon("star")}</button><button aria-label="Lembrete" data-do="bell">${icon("bell")}</button></header>

 <main class="${changed ? "enter" : ""}">${screens[page].draw()}</main>

 ${navigation()}`;
  screens[page].ready?.();
}
async function visit(next) {
  changePage(next === 3 ? profilePage : next);
  if (page !== 2 && page !== 4) return;
  const key = page,
    session = u;
  const current = await api("me");
  if (page === key && u === session) update(current);
}
export const actions = {
  ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [i, () => visit(i)])),
  profileHome: () => changePage(3),
};
export function reset() {
  roaming = false;
  profilePage = 3;
  positions.clear();
}
