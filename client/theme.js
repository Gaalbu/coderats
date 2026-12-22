// Theme and font, kept on this device only.
import { paintBars } from "../native.js";
import { $ } from "./dom.js";
// Name and the color of the phone's bar, the same as --surface in theme.css.
export const themes = {
  light: ["Claro", "#ffffff"],
  dark: ["Escuro", "#241a33"],
  papel: ["Papel", "#fffdf8"],
  goiabada: ["Goiabada", "#ffffff"],
  terminal: ["Terminal", "#111c16"],
};
function choice(key, next) {
  try {
    if (next) localStorage.setItem(key, next);
    return localStorage.getItem(key) || next;
  } catch {
    return next;
  }
}
// System theme unless the person picked one on this device.
const night = window.matchMedia?.("(prefers-color-scheme: dark)");
export function theme(next) {
  const saved = choice("theme", next);
  const pref = Object.hasOwn(themes, saved || "") ? saved : "system";
  const name = pref === "system" ? (night?.matches ? "dark" : "light") : pref;
  document.documentElement.dataset.theme = name;
  $("meta[name=theme-color]").content = themes[name][1];
  paintBars(["dark", "terminal"].includes(name));
  return pref;
}
export function font(next) {
  const pref = choice("font", next) === "serif" ? "serif" : "sans";
  document.documentElement.dataset.font = pref;
  return pref;
}
font();
theme();
night?.addEventListener?.("change", () => theme());
