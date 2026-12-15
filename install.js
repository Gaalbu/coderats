// The page every invitation opens. Phones that have the app go straight in.
import "@fontsource/instrument-sans/latin-400.css";
import "@fontsource/instrument-sans/latin-700.css";
import "@fontsource/martian-mono/latin-700.css";
import "./theme.css";
import "./install.css";
import { inviteIn, keepInvite } from "./invite.js";

const $ = (s) => document.querySelector(s);
const code = inviteIn(location.hash) || inviteIn(location.search);
const home = code ? "/#convite=" + code : "/";
const agent = navigator.userAgent;
const ios =
  /iPhone|iPad|iPod/.test(agent) ||
  (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
const android = /Android/.test(agent);
const inside =
  matchMedia("(display-mode: standalone)").matches ||
  navigator.standalone ||
  !!window.Capacitor?.isNativePlatform?.();
if (inside) location.replace(home);

$("#enter").href = home;
if (code) {
  // Chrome shares this storage with the installed app. The iPhone does not, so
  // there the invitation goes inside the icon itself.
  keepInvite(code);
  $("#lead").textContent = "Você recebeu um convite, instale pra aceitar!";
  if (ios) $("[rel=manifest]").href = "/api/manifest?convite=" + code;
}
const say = (text) => ($("#status").textContent = text);
for (const button of document.querySelectorAll("[data-copy]"))
  button.onclick = async () => {
    const link = location.origin + "/instalar" + home.slice(1);
    try {
      await navigator.clipboard.writeText(link);
      say("Link copiado!");
    } catch {
      say(link);
    }
  };
if (ios) {
  $("#ios").hidden = false;
  // Pages opened inside Instagram and the like cannot reach the home screen.
  $("#safari").hidden = /Safari\//.test(agent);
} else if (android) {
  $("#android").hidden = false;
  let prompt;
  const ready = new Promise((resolve) =>
    addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      prompt = e;
      resolve();
    }),
  );
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const chrome =
    /Chrome\//.test(agent) && !/SamsungBrowser|; wv\)|EdgA|OPR/.test(agent);
  $("#chrome").href =
    "intent://" +
    location.host +
    "/instalar" +
    (code ? "?convite=" + code : "") +
    "#Intent;scheme=https;package=com.android.chrome;end";
  function fallback() {
    $("#install").hidden = true;
    $("#chrome").hidden = chrome;
    $("#menu").hidden = !chrome;
  }
  $("#install").onclick = async () => {
    $("#install").disabled = true;
    if (!prompt) await Promise.race([ready, wait(4000)]);
    $("#install").disabled = false;
    if (!prompt) return fallback();
    const asked = prompt;
    prompt = null;
    asked.prompt();
    const { outcome } = await asked.userChoice;
    if (outcome === "accepted") {
      $("#install").hidden = true;
      say("Instalando, só um instante…");
    }
  };
  addEventListener("appinstalled", () => {
    $("#android").hidden = true;
    $("#enter").hidden = true;
    $("#lead").hidden = true;
    say("Pronto! Em instantes o Pingo aparece na sua tela inicial");
  });
} else $("#desktop").hidden = false;
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
