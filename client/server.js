// Every conversation with the server goes through here.
import { bounds } from "../extras.js";
import { page, tabs, today, u } from "./state.js";
let expired;
// What to do when the session is over.
export const onExpired = (next) => (expired = next);
export async function api(route, body) {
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
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  ).catch(() => {
    throw Error("Sem conexão com o servidor");
  });
  const data = await res.json();
  if (res.status === 401 && u) expired();
  if (!res.ok) throw Error(data.error);
  return data;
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
window.addEventListener("error", (e) =>
  track(
    "error",
    (e.error?.name || "Error") + " " + (e.lineno || 0) + ":" + (e.colno || 0),
  ),
);
window.addEventListener("unhandledrejection", () =>
  track("error", "Promise 0:0"),
);
