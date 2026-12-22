// Pingo teaching: the tutorial of a new account, the tips and the guides.
import { closeHelp, showHelp } from "../help.js";
import { endGuide, guideList, nextStop, startGuide } from "../guide.js";
import { star } from "../extras.js";
import { icon } from "../icons.js";
import { bring, say, tour } from "../tour.js";
import { menuItem } from "../views.js";
import {
  drop,
  forgetPast,
  opened,
  p,
  remember,
  reset as freshStart,
} from "./daily.js";
import { dialog, modal, toast } from "./dom.js";
import { navigation, render, roam } from "./navigation.js";
import { actions as profile } from "./profile.js";
import { api, track } from "./server.js";
import { goTo, u, update } from "./state.js";
// Already heard how the app works, in this visit.
let met = false;
export const screen = {
  draw: () =>
    tour(u.tour, opened || p, met) + (u.tour === 3 ? navigation(true) : ""),
};
// One-line tips, shown once per account on this device. A tap opens a guide or
// does something else.
const learned = () =>
  (localStorage.getItem("tips:" + u.login) || "").split(",");
export function knows(key) {
  try {
    return learned().includes(key);
  } catch {
    // Nothing can be kept here, so it would come back forever.
    return true;
  }
}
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
  if (knows(key)) return "";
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
  tourMeet() {
    met = true;
    render();
  },
  tourAccount: () => modal("Trazer minha conta", bring()),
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
  guideApp() {
    learn("app");
    guide("app")();
  },
  guideTeam: guide("team"),
  guideProfile: guide("profile"),
  guideFeedback: guide("feedback"),
  guideNext: nextStop,
  guideEnd: endGuide,
  ask: (b) => showHelp(b.dataset.help),
  closeHelp: () => closeHelp(),
  star: () => modal("Curtiu o ACaí?", star()),
};
export const forms = {
  async bring(data) {
    if (!data.handle.trim() && !data.atHandle.trim())
      throw Error("Coloque pelo menos um usuário");
    let user = await api("profile", {
      ...data,
      name: u.name,
      picture: "cf",
      ratingFrom: "cf",
      rating: u.rating,
    });
    // Without an official rating there, the level is still asked here.
    const official = user.ratingFrom === "cf";
    if (official) user = await api("tour", { step: 0 });
    met = true;
    freshStart();
    goTo(0);
    update(user);
    forgetPast();
    // The code that proves the account is the best shortcut: no more photos.
    if (official) await profile.verify();
    else dialog.close();
    toast(
      official
        ? "Rating " + u.rating + "! Os desafios já vêm no seu nível"
        : "Conta salva! Agora escolha seu nível",
    );
  },
};
export function reset() {
  met = false;
  endGuide();
}
