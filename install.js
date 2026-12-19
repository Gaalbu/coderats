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
// The iPhone icon may open this same address every time. As a query, an
// invitation already answered is not asked again.
if (inside)
  location.replace(code && !location.hash ? "/?convite=" + code : home);

// The iPhone keeps the first manifest it sees, so there is none in the page and
// the right one is added here, only once.
const manifest = document.createElement("link");
manifest.rel = "manifest";
manifest.href =
  ios && code ? "/api/manifest?convite=" + code : "/assets/app.webmanifest";
if (ios && code && !inside)
  history.replaceState(null, "", location.pathname + "?convite=" + code);
document.head.append(manifest);
$("#enter").href = home;
if (code) {
  // Chrome shares this storage with the installed app. The iPhone does not, so
  // there the invitation goes inside the icon itself.
  keepInvite(code);
  $("#lead").textContent = "Você recebeu um convite, instale pra aceitar!";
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
  // Only Safari's own steps are drawn here. Other browsers, and pages opened
  // inside Instagram and the like, are sent there first.
  const version = +/Version\/(\d+).*Safari\//.exec(agent)?.[1];
  const safari = version > 0 && !/(Cri|Fxi|Edgi|OPi|OPT)/.test(agent);
  $("#safari").hidden = safari;
  $("#steps").hidden = $("#done").hidden = $("#help").hidden = !safari;
  // Each Safari keeps Compartilhar somewhere else: behind the 3 lines since 27,
  // behind ••• on 26 and on the bar itself before that. iPads have it on the bar.
  const ipad = !/iPhone|iPod/.test(agent);
  const shown = ipad || version < 26 ? "old" : version === 26 ? "26" : "27";
  for (const part of document.querySelectorAll("[data-ios]"))
    if (!part.dataset.ios.split(" ").includes(shown)) part.remove();
  if (safari) {
    $("#language").hidden = false;
    const labels = $("#labels");
    labels.value = /^en\b/i.test(navigator.language) ? "en" : "pt";
    const names = [...document.querySelectorAll("#ios [data-en]")];
    for (const el of names) el.dataset.pt = el.textContent;
    function showLabels() {
      for (const el of names) {
        el.lang = labels.value;
        el.textContent = el.dataset[labels.value];
      }
    }
    labels.addEventListener("change", showLabels);
    showLabels();
  }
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
