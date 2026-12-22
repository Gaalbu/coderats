// Who is using the app and what day it is for them. Each answer of the server
// replaces everything here through `update`, and the screens only read.
import { training } from "../rating.js";
import { isHard, worth } from "../training.js";
export const tabs = [
  "Hoje",
  "Calendário",
  "Ranking",
  "Perfil",
  "Turma",
  "Solução",
];
export let u,
  days,
  today,
  count,
  // What the problems are chosen by. The rating stays as the public number.
  skill = 800,
  // The screen being shown, by its place in `tabs`.
  page = 5;
export const goTo = (next) => (page = next);
let follow;
// main.js says what happens after each answer. `turned` tells a new day, and
// `fresh` that it did not come from here: `update(u)` only draws again.
export const onUpdate = (next) => (follow = next);
export function update(user) {
  const turned = !!today && today !== user.today,
    fresh = user !== u;
  u = user;
  today = u.today;
  days = new Set(u.logs.filter((l) => l.credited).map((l) => l.date));
  count = u.habit.count;
  skill = training(u.rating, u.logs);
  follow(turned, fresh);
}
export function forget() {
  u = null;
  today = null;
  page = 5;
}
// How many solutions today already has, and what the next one is worth.
export const turn = (date = today) =>
  u.logs.filter((l) => l.credited && l.recordedOn === date).length;
export const nextXp = (confirmed, level, date) =>
  worth(turn(date), confirmed, isHard(level, u.rating));
// The judges whose AC can be confirmed, and how each account stands.
export const canConfirmAC = (s) =>
  ["Codeforces", "AtCoder", "beecrowd", "CSES"].includes(s);
export const confirmed = (s) =>
  s === "beecrowd"
    ? !!u.bee
    : s === "CSES"
      ? !!u.csesUser
      : s === "AtCoder"
        ? u.atVerified
        : s === "Codeforces" && u.verified;
export const linked = (s) =>
  s === "CSES"
    ? u.csesUser
    : s === "AtCoder"
      ? u.atHandle
      : s === "Codeforces" && u.handle;
export const noAccounts = () => !u.handle && !u.atHandle && !u.bee;
// What to tap so that the AC of a site can be confirmed.
export const connector = (site) =>
  site === "CSES"
    ? "verifyCses"
    : !linked(site)
      ? "editProfile"
      : site === "AtCoder"
        ? "verifyAt"
        : "verify";
