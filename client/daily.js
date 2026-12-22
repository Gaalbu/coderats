// The problem of the day: the three suggestions, the picker, the ladder of
// each subject and the lists behind them.
import { problemIndex } from "../classify.js";
import {
  fresh,
  matching,
  picker,
  results,
  suggestion,
  surprise,
} from "../picker.js";
import { choices } from "../problems.js";
import {
  better,
  estimate,
  nextStep,
  problemFor,
  solved,
  trail,
  trailPage,
} from "../trail.js";
import { dailyProblems } from "../training.js";
import { $, dialog, modal, toast } from "./dom.js";
import { changePage, render } from "./navigation.js";
import { waiting } from "./queue.js";
import { api, track } from "./server.js";
import { page, skill, today, u, update } from "./state.js";
export let mode = 1,
  // The one on the card, and the one the person went to solve.
  p,
  opened,
  // Asked for one more after the three of the day.
  more = false,
  // Everything not solved yet.
  pool = [],
  lookup = problemIndex();
// The suggestions follow the site of the last pick.
let site = "Todos",
  picking = fresh(),
  // Picked by hand, so a late catalog does not replace it.
  chosen = false,
  remote = [],
  // Questions the administrator approved.
  added = [],
  // Solved on Codeforces before today.
  past = new Set();
// What the registration does when the lists arrive.
let arrived = () => {};
export const onCatalog = (next) => (arrived = next);

function available() {
  // What waits for the network was already solved.
  const held = new Set(waiting().map((item) => item.title));
  const all = choices({ ...u, past }, "Todos", remote, added);
  return held.size ? all.filter((q) => !held.has(q.title)) : all;
}
let known = {};
function solutions() {
  if (known.logs !== u.logs || known.past !== past || known.remote !== remote)
    known = { logs: u.logs, past, remote, all: solved(u.logs, past, remote) };
  return known.all;
}
export const steps = (rating = u.rating) => trail(solutions(), remote, rating);
// Offered only when the rating is not the official one.
export function guess() {
  const level = estimate(solutions());
  return u.ratingFrom === "own" && level >= u.rating + 100
    ? better(level, u.rating)
    : "";
}
function openTrail() {
  const all = steps();
  modal("Trilha", trailPage(all, nextStep(all), guess(), skill), "trail");
}

export function remember(q) {
  opened = q;
  try {
    if (q)
      localStorage.setItem(
        "opened:" + u.login,
        JSON.stringify({ title: q.title, today, mode }),
      );
    else localStorage.removeItem("opened:" + u.login);
  } catch {}
}
function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem("opened:" + u.login));
    if (saved?.today === today) {
      opened = pool.find((q) => q.title === saved.title);
      if (opened && !p && [0, 1, 2].includes(saved.mode)) mode = saved.mode;
    }
  } catch {}
}
let dailyKey,
  dailyDate,
  reserved = [],
  slots = [],
  catalogReady = false;
function saveSlots() {
  try {
    localStorage.setItem(dailyKey, JSON.stringify({ today, reserved }));
  } catch {}
}
function suggest(index) {
  const key = "daily:" + u.login;
  if (key !== dailyKey || dailyDate !== today) {
    dailyKey = key;
    reserved = [];
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved?.today === today && Array.isArray(saved.reserved))
        reserved = saved.reserved;
    } catch {}
    dailyDate = today;
    if (opened && !reserved.includes(opened.url) && !reserved[index])
      reserved[index] = opened.url;
  }
  // The first problem of a new account is one of the classics.
  const turn = u.tour ? undefined : Date.parse(today) / 86400000;
  slots = dailyProblems(pool, skill, reserved, site, turn);
  slots.forEach((q, i) => {
    // The offline list arrives first. Keep saved remote IDs until it loads.
    if (catalogReady || (!reserved[i] && (page === 0 || u.tour)))
      reserved[i] = q?.url;
  });
  saveSlots();
  return slots[index];
}
// The card of the day. Until the catalog arrives, showing it reserves it.
export function ofTheDay() {
  if (!catalogReady && !reserved[mode]) p = suggest(mode);
  return p;
}
export function newDay() {
  remember(null);
  p = null;
  chosen = false;
  more = false;
}
// After each answer of the server.
export function refresh() {
  if (opened && u.logs.some((l) => l.title === opened.title)) remember(null);
  pool = available();
  if (!opened) restore();
  if (u.tour) mode = 0;
  p = suggest(mode);
}
// What was solved or changed asks for another suggestion.
export const drop = () => (p = null);
export const noMore = () => (more = false);
export function startOver() {
  p = null;
  site = "Todos";
  picking = fresh();
}
export function reset() {
  past = new Set();
  opened = null;
  more = false;
  mode = 1;
  dailyKey = null;
  chosen = false;
  startOver();
}

const target = () => Math.max(800, skill + [-200, 0, 200][mode]);
const picks = () => matching(pool, picking, target());
function showPicks() {
  $("#picks").innerHTML = results(picks(), picking, p?.title);
}
function openPicker() {
  pool = available();
  const { site, level, tag } = picking;
  const here = pool.filter((q) => site === "Todos" || q.s === site);
  // A filter whose last problem was solved would stay on without showing.
  if (!here.some((q) => String(q.r) === level)) picking.level = "";
  if (!here.some((q) => q.tags.includes(tag))) picking.tag = "";
  modal("Escolher problema", picker(pool, picking, target()));
  showPicks();
}
function choose(q) {
  const existing = slots.findIndex((item) => item?.url === q.url);
  if (existing !== -1) mode = existing;
  slots[mode] = q;
  reserved[mode] = q.url;
  saveSlots();
  p = q;
  chosen = true;
  more = true;
  site = picking.site;
  dialog.close();
  render();
}
document.addEventListener("input", (e) => {
  if (e.target.id !== "pickText") return;
  picking.text = e.target.value;
  picking.shown = fresh().shown;
  showPicks();
});
document.addEventListener("change", ({ target: t }) => {
  if (t.id !== "pickLevel" && t.id !== "pickTag") return;
  picking[t.id === "pickLevel" ? "level" : "tag"] = t.value;
  picking.shown = fresh().shown;
  showPicks();
});

export async function loadPast() {
  const { login, handle } = u;
  // The account goes in the address because the answer is kept by it.
  const codes = handle
    ? await api("history?of=" + encodeURIComponent(handle)).catch(() => null)
    : [];
  if (!Array.isArray(codes) || u?.login !== login || u.handle !== handle)
    return;
  past = new Set(codes);
  pool = available();
  // Something solved long ago is not a challenge anymore.
  if (p && p.title !== opened?.title && !pool.some((q) => q.title === p.title))
    p = suggest(mode);
  if ($("#trail")) openTrail();
  if (page === 0 && !u.tour && !dialog.open) render();
}
export function forgetPast() {
  past = new Set();
  loadPast();
}
export async function loadCatalog() {
  let failure;
  try {
    const [all, extra] = await Promise.all([
      api("catalog").catch((e) => void (failure = e)),
      api("questions").catch(() => []),
    ]);
    added = Array.isArray(extra) ? extra : [];
    lookup = problemIndex(all || undefined, added);
    // The approved questions still work while Codeforces is down.
    if (!all) {
      if (u) pool = available();
      throw failure;
    }
    remote = all.filter(
      ([, r, , , , labels]) => r && !labels.includes("Interativo"),
    );
    catalogReady = true;
    // Ready before the first letter is typed in the form.
    window.requestIdleCallback?.(() => lookup("4A"));
    if (!u) return;
    pool = available();
    if (!opened) {
      restore();
      if (opened && !p) p = opened;
    }
    arrived();
    if ($("#picker")) {
      const typing = document.activeElement?.id === "pickText";
      openPicker();
      if (typing) {
        $("#pickText").focus();
        $("#pickText").setSelectionRange(99, 99);
      }
    }
    // The card on screen must match the problem behind its buttons.
    const showing = page === 0 || u.tour;
    if (chosen || (showing && dialog.open)) return;
    if (opened || !p || p.r !== u.rating || reserved[mode] !== p.url) {
      if (page === 0) {
        p = null;
        update(u);
      } else if (!showing) p = suggest(mode);
    }
  } catch (e) {
    // Without a network there is already a strip about it.
    if (u && e.status) toast("Catálogo fora do ar, usando a lista reserva");
  }
}

export const actions = {
  mode(b) {
    mode = Number(b.dataset.i);
    chosen = false;
    p = suggest(mode);
    render();
  },
  more() {
    more = true;
    p = suggest(mode);
    render();
  },
  open() {
    remember(p);
    track("open", p.title);
    // Let the link open before the buttons swap places.
    setTimeout(() => u && page === 0 && render(), 400);
  },
  swap() {
    picking.text = "";
    picking.shown = fresh().shown;
    openPicker();
  },
  pickSite(b) {
    // Each site has its own levels and subjects.
    picking = { ...fresh(), site: b.dataset.site, text: picking.text };
    openPicker();
  },
  pickMore() {
    const from = picking.shown;
    picking.shown += fresh().shown;
    showPicks();
    document.querySelectorAll("#picks .pick")[from]?.focus();
  },
  pickAny() {
    const q = surprise(picks(), p?.title);
    if (!q) return toast("Nada por aqui, tente outro filtro");
    choose(q);
  },
  choose(b) {
    const q = pool.find((v) => v.title === b.dataset.title);
    if (q) choose(q);
  },
  suggestQuestion: () => modal("Sugerir questão", suggestion(), "suggest"),
  trail: openTrail,
  async useGuess(b) {
    const user = await api("rating", { rating: Number(b.dataset.level) });
    p = null;
    chosen = false;
    update(user);
    openTrail();
    toast("Rating ajustado! Dá pra mudar no perfil");
  },
  climb(b) {
    const step = steps().find((s) => s.name === b.dataset.name);
    const q = problemFor(pool, step);
    if (!q) return toast("Zerou esse assunto! Respeito");
    choose(q);
    changePage(0);
  },
};
export const forms = {
  async suggest(data) {
    await api("suggest", data);
    dialog.close();
    toast("Valeu! O admin vai dar uma olhada");
  },
};
