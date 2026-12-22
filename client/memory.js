// The last answer of the server, kept on this device so the app opens at once
// and is not empty while the server does not answer.
import { flame, habit, playerDay } from "../dates.js";
import { LAST } from "../device.js";
import { filter } from "../extras.js";
import { u } from "./state.js";
// Another version of the app may expect something else in it.
const version = document.querySelector('script[src*="/assets/index"]')?.src;
let board, saving;
// Called after every answer, but written only when there is time.
export function keep() {
  // The rows of another period would open under the wrong name.
  if (filter.mode === "Mês" && !filter.anchor) board = u.board;
  clearTimeout(saving);
  saving = setTimeout(() => {
    if (!u) return;
    try {
      localStorage.setItem(
        LAST,
        JSON.stringify({ version, user: { ...u, board: board || u.board } }),
      );
    } catch {}
  }, 500);
  saving.unref?.();
}
// What the server would say now with the same solutions. The ranking starts
// again every month, so then it is better to wait for the new one.
export function recall() {
  try {
    const { version: from, user } = JSON.parse(localStorage.getItem(LAST));
    const dates = user.logs.filter((l) => l.credited).map((l) => l.date),
      trained = new Set(dates);
    const today = playerDay((d) => trained.has(d));
    if (from !== version || today.slice(0, 7) !== user.today.slice(0, 7))
      return null;
    if (today === user.today) return user;
    const mine = habit(dates, today);
    return {
      ...user,
      today,
      habit: mine,
      board: user.board.map((a) =>
        a.me
          ? {
              ...a,
              streak: mine.count,
              flame: flame(mine, trained.has(today), today),
            }
          : a,
      ),
    };
  } catch {
    return null;
  }
}
export function reset() {
  clearTimeout(saving);
  board = null;
  try {
    localStorage.removeItem(LAST);
  } catch {}
}
