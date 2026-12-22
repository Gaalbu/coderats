// Pingo teaching: the tutorial of a new account, the tips and the guides.
import { closeHelp, showHelp } from "../help.js";
import { endGuide, guideList, nextStop, startGuide } from "../guide.js";
import { star } from "../extras.js";
import { icon } from "../icons.js";
import { say, tour } from "../tour.js";
import { menuItem } from "../views.js";
import { drop, opened, p, remember } from "./daily.js";
import { dialog, modal } from "./dom.js";
import { navigation, roam } from "./navigation.js";
import { api, track } from "./server.js";
import { goTo, u, update } from "./state.js";
export const screen = {
  draw: () =>
    tour(u.tour, opened || p) + (u.tour === 3 ? navigation(true) : ""),
};
// One-line tips, shown once per account on this device. A tap opens a guide or
// does something else.
const learned = () =>
  (localStorage.getItem("tips:" + u.login) || "").split(",");
export function learn(key) {
  try {
    const known = learned();
    if (!known.includes(key))
      localStorage.setItem(
        "tips:" + u.login,
        [...known, key].filter(Boolean).join(),
      );
  } catch {}
}
export function tip(key, text, guide = "", next = "") {
  try {
    if (learned().includes(key)) return "";
  } catch {
    return "";
  }
  return `<button class="tip" data-do="tip" data-key="${key}" data-guide="${guide}" data-next="${next}">${say(text, "span")}${icon(guide || next ? "chevron-right" : "x")}</button>`;
}
const guide = (name) => () => {
  dialog.close();
  startGuide(name);
};
export const actions = {
  tip(b, act) {
    learn(b.dataset.key);
    b.remove();
    if (b.dataset.guide) startGuide(b.dataset.guide);
    if (b.dataset.next) return act(b.dataset.next, b);
  },
  async tourLevel(b) {
    const user = await api("tour", { step: 2, level: Number(b.dataset.i) });
    drop();
    update(user);
  },
  async tourOpen() {
    remember(p);
    track("open", p.title);
    update(await api("tour", { step: 3 }));
  },
  async tourReady() {
    roam(true);
    goTo(5);
    update(await api("tour", { step: 3 }));
  },
  async tourSkip() {
    goTo(5);
    update(await api("tour", { step: 0 }));
  },
  async tourAgain() {
    dialog.close();
    roam(false);
    update(await api("tour", { step: 2 }));
  },
  guides: () => modal("Tutoriais", guideList(menuItem)),
  guideTeam: guide("team"),
  guideProfile: guide("profile"),
  guideFeedback: guide("feedback"),
  guideNext: nextStop,
  guideEnd: endGuide,
  ask: (b) => showHelp(b.dataset.help),
  closeHelp: () => closeHelp(),
  star: () => modal("Curtiu o ACaí?", star()),
};
export const reset = endGuide;
