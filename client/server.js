// Every conversation with the server goes through here.
import { bounds } from "../extras.js";
import { page, tabs, today, u, update } from "./state.js";
let expired;
// What to do when the session is over.
export const onExpired = (next) => (expired = next);
// On a bad network a phone would wait for minutes. Pictures may take longer.
const PATIENCE = 30000,
  PICTURE = 90000;
// Throws an Error with the text for the person. `status` only comes with it
// when the server answered.
export async function api(route, body) {
  const text = body && JSON.stringify(body);
  const wait = new AbortController();
  const timer = setTimeout(
    () => wait.abort(),
    text?.length > 100000 ? PICTURE : PATIENCE,
  );
  try {
    const res = await fetch(
      "/api/" +
        route +
        (today && !route.includes("?")
          ? "?" +
            new URLSearchParams({
              from: bounds(today).from,
              to: bounds(today).to,
            })
          : ""),
      {
        signal: wait.signal,
        ...(text && {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: text,
        }),
      },
    );
    // Something in the way may answer with a page instead of data.
    const data = await res.json().catch((e) => {
      if (wait.signal.aborted) throw e;
      return null;
    });
    if (res.status === 401 && u) expired();
    if (!res.ok || data === null)
      throw Object.assign(
        Error(data?.error || "O servidor não respondeu direito, tente de novo"),
        { status: res.status },
      );
    return data;
  } catch (e) {
    if (e.status) throw e;
    throw Error(
      wait.signal.aborted
        ? "O servidor demorou demais, tente de novo"
        : "Sem conexão com o servidor",
    );
  } finally {
    clearTimeout(timer);
  }
}
// The whole account again. Answers may cross on the way: only the last request
// counts, and the ones before it end as it does. What was saved meanwhile is
// newer than an answer asked before.
let turns = 0,
  ending;
export function reload(wanted) {
  const turn = ++turns,
    before = u;
  ending = api("me").then(
    (user) => {
      if (turn !== turns) return ending;
      if (!u) return;
      if (u !== before) return reload(wanted);
      if (!wanted || wanted(user)) update(user);
    },
    (e) => {
      if (turn !== turns) return ending;
      throw e;
    },
  );
  return ending;
}
export function track(kind, detail) {
  if (!u) return;
  fetch("/api/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, detail, screen: tabs[page] }),
    keepalive: true,
  }).catch(() => {});
}
// Mistakes of the app itself. The administrator only sees which and where,
// never what was on the screen.
const bugs = ["TypeError", "ReferenceError", "RangeError", "SyntaxError"];
function report(err, kind) {
  const [, line = 0, column = 0] = /:(\d+):(\d+)/.exec(err?.stack || "") || [];
  track(
    "error",
    `${kind || (bugs.includes(err?.name) ? err.name : "Error")} ${line}:${column}`,
  );
}
// What to tell the person about an error. The text of a mistake is in English
// and helps nobody.
export function excuse(err) {
  if (!bugs.includes(err.name) && !(err instanceof DOMException))
    return err.message;
  report(err);
  return "Algo quebrou aqui, tente de novo";
}
window.addEventListener("error", (e) => e.error && report(e.error));
window.addEventListener("unhandledrejection", (e) =>
  report(e.reason, "Promise"),
);
