import { study, sampleWeek, shareWeek, br } from "./study.js";
import {
  achievements,
  dailyProblems,
  feats,
  isHard,
  worth,
  DAILY,
  EXTRA_XP,
  HARD_XP,
  PHOTO_XP,
  XP,
} from "./training.js";
import { atcoderTask, submissionOf } from "./links.js";
import { beeProblemId, beeClipboard, beeRunLink } from "./beecrowd.js";
import { beeActions, beeDate, beeDetails, beeForm, beeStatus, beeWhen } from "./bee-form.js";
import { monday, day, isOpen, playerDay, DAWN } from "./dates.js";
import "./retention.css";
import {
  filter,
  bounds,
  feedback,
  teamForm,
  share,
  invitation,
  party,
  alarm,
  star,
  confirmMember,
} from "./extras.js";
import { tour, say } from "./tour.js";
import { ask, closeHelp, explain, showHelp } from "./help.js";
import { feelings, training } from "./rating.js";
import {
  endGuide,
  guideList,
  nextStop,
  startGuide,
  tapped,
} from "./guide.js";
import {
  closeInvite,
  inviteIn,
  inviteKey,
  inviteLink,
  takeInvite,
} from "./invite.js";
import {
  agenda,
  keep,
  nextContest,
  refresh,
  relead,
  saved,
  toggle,
} from "./agenda.js";
import {
  native,
  syncContests,
  allowNotifications,
  reminderTime,
  setReminder,
  syncReminder,
  onTheDot,
  askOnTheDot,
  onBack,
  onLink,
  paintBars,
} from "./native.js";
import { newVersion } from "./update.js";
import "./extra.css";
import "@fontsource/instrument-sans/latin-400.css";
import "@fontsource/instrument-sans/latin-600.css";
import "@fontsource/instrument-sans/latin-700.css";
import "@fontsource/martian-mono/latin-700.css";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-600.css";
import "@fontsource/source-serif-4/latin-700.css";
import "./style.css";
import "./minimal.css";
import "./theme.css";
import {
  createIcons,
  Smartphone,
  Settings,
  Info,
  RefreshCw,
  ShieldCheck,
  Clock,
  House,
  CalendarDays,
  Trophy,
  UserRound,
  Bell,
  BellRing,
  CalendarClock,
  Crown,
  Camera,
  ArrowUpRight,
  Shuffle,
  Flame,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Star,
  ChartNoAxesColumn,
  ImagePlus,
  Plus,
  PartyPopper,
  Users,
  KeyRound,
  Unplug,
  Download,
  MessageCircle,
  Snowflake,
  Lock,
} from "lucide";
import { rat, portrait, balloon, logo } from "./art";
import { flame, shift } from "./dates";
import { choices } from "./problems";
import {
  fresh,
  matching,
  picker,
  results,
  suggestion,
  surprise,
} from "./picker.js";
const icons = () =>
  createIcons({
    icons: {
      Smartphone,
      Settings,
      Info,
      RefreshCw,
      ShieldCheck,
      Clock,
      House,
      CalendarDays,
      Trophy,
      UserRound,
      Bell,
      BellRing,
      CalendarClock,
      Crown,
      Camera,
      ArrowUpRight,
      Shuffle,
      Flame,
      Check,
      X,
      ChevronLeft,
      ChevronRight,
      CodeXml,
      Star,
      ChartNoAxesColumn,
      ImagePlus,
      Plus,
      PartyPopper,
      Users,
      KeyRound,
      Unplug,
      Download,
      MessageCircle,
      Snowflake,
      Lock,
    },
  });
const icon = (n) => '<i data-lucide="' + n + '"></i>';
import {
  auth,
  burning,
  community,
  identity,
  cfUrl,
  passwordField,
  publicProfile,
  person,
  proofForm,
  esc,
  options,
} from "./views.js";
import { problemIndex, family } from "./classify.js";
import {
  better,
  climbed,
  estimate,
  nextStep,
  problemFor,
  shortcut,
  solved,
  trail,
  trailPage,
} from "./trail.js";
let section = 1,
  lookup = problemIndex(),
  photoVersion = 0;
const $ = (s) => document.querySelector(s);
const app = $("#app"),
  dialog = $("dialog");
let u,
  days,
  today,
  count,
  month,
  p,
  // The suggestions follow the site of the last pick.
  site = "Todos",
  picking = fresh(),
  // Picked by hand, so a late catalog does not replace it.
  chosen = false,
  // Asked for one more after the three of the day.
  more = false,
  pool = [],
  remote = [],
  // Questions the administrator approved.
  added = [],
  // Solved on Codeforces before today.
  past = new Set(),
  upcoming = [],
  page = 5,
  photo = "",
  // What the problems are chosen by. The rating stays as the public number.
  skill = 800,
  timer;
// Name and the color of the phone's bar, the same as --surface in theme.css.
const themes = {
  light: ["Claro", "#ffffff"],
  dark: ["Escuro", "#241a33"],
  papel: ["Papel", "#fffdf8"],
  goiabada: ["Goiabada", "#ffffff"],
  terminal: ["Terminal", "#111c16"],
};
// Kept on this device only.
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
function theme(next) {
  const saved = choice("theme", next);
  const pref = Object.hasOwn(themes, saved || "") ? saved : "system";
  const name = pref === "system" ? (night?.matches ? "dark" : "light") : pref;
  document.documentElement.dataset.theme = name;
  $("meta[name=theme-color]").content = themes[name][1];
  paintBars(["dark", "terminal"].includes(name));
  return pref;
}
function font(next) {
  const pref = choice("font", next) === "serif" ? "serif" : "sans";
  document.documentElement.dataset.font = pref;
  return pref;
}
font();
theme();
night?.addEventListener?.("change", () => theme());
// One-line tips, shown once per account on this device.
function tip(key, text, guide = "", next = "") {
  try {
    const seen = localStorage.getItem("tips:" + u.login) || "";
    if (seen.split(",").includes(key)) return "";
  } catch {
    return "";
  }
  return `<button class="tip" data-do="tip" data-key="${key}" data-guide="${guide}" data-next="${next}">${say(text, "span")}${icon(guide || next ? "chevron-right" : "x")}</button>`;
}
// While true, the tutorial lets the person use the normal screens.
let roaming = false;
const tabs = ["Hoje", "Calendário", "Ranking", "Perfil", "Turma", "Solução"];
let mode = 1,
  search = "",
  attempt,
  accepted,
  opened,
  profilePage = 3,
  previousPage = -1;
const positions = new Map();
let draft = null,
  teamPhoto = "",
  ownPhoto = "",
  afterClose = null;
function changePage(next) {
  positions.set(page, window.scrollY);
  page = next;
  if (next === 3 || next === 1) profilePage = next;
  track("view", tabs[page]);
  render();
  window.scrollTo(0, positions.get(page) || 0);
}
function remember(q) {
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
const hourNow = () =>
  Number(
    new Date().toLocaleTimeString("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "America/Sao_Paulo",
    }),
  );
// After midnight there is only a hurry for who still has the last day to save.
const saving = () => hourNow() < DAWN && today === day();
// Pingo gets more worried as the day ends without a solution.
function mood() {
  if (days.has(today)) return "rest";
  const hour = hourNow();
  return hour >= 20 || saving()
    ? "typing hurry"
    : hour >= 17
      ? "typing think"
      : hour >= 12
        ? "typing muse"
        : "typing";
}
function state() {
  if (days.has(today)) return "done";
  const hour = hourNow();
  if (count && (hour >= 20 || saving())) return "risk";
  if (u.habit.protectedDays.includes(shift(today, -1))) return "safe";
  return "pending";
}
function scene() {
  const h = u.habit,
    st = state(),
    lost = !count && h.best > 0;
  const returning = h.losses.length && count > 0 && count < 3;
  const text = {
    done: returning
      ? "Voltando! " + count + " de 3 dias"
      : daily(["Tá pago por hoje!", "Accepted do dia!", "Meta batida!"]),
    risk: saving()
      ? "Salve o dia de ontem! TLE às " + DAWN + "h"
      : "Corre! TLE às " + DAWN + "h",
    safe: "Congelou ontem! Resolva hoje e acenda",
    pending: lost
      ? "Bora voltar? Meta: 3 dias"
      : count
        ? daily([
            "Falta o de hoje",
            "Cadê o AC de hoje?",
            "O Pingo tá esperando",
          ])
        : "Bora pro primeiro?",
  }[st];
  return `<div class="scene ${st} ${mood()} ${lost && st === "pending" ? "lost" : ""} ${!count ? "zero" : ""}" data-mood="${mood()}"><div><h1>${count}<small>${burning(flame(h, days.has(today), today))}${plural(count)}</small></h1><span>${text}</span></div>${rat}</div>
 ${h.active ? `<div class="progressLine"><span>Recorde · ${h.best}</span><button data-do="shields" class="${h.balance ? "" : "spent"}">${icon("shield-check")}${h.balance ? h.balance + (h.balance === 1 ? " escudo" : " escudos") : "Escudos voltam segunda"}</button></div>` : ""}`;
}
const colorOf = (d) =>
  family(u.logs.find((l) => l.credited && l.date === d).category);
function weekCell(d) {
  const kept = u.habit.protectedDays.includes(d);
  return kept
    ? icon("shield-check")
    : days.has(d)
      ? balloon(colorOf(d))
      : Number(d.slice(-2));
}
function shielded(d) {
  return u.habit.protectedDays.includes(d);
}

// A photo of the day can still become a confirmed AC.
function canConfirm(l) {
  if (l.source === "beecrowd") return beeActions(l, u.bee);
  if (!l.credited || l.verifiedBy || !confirmed(l.source)) return "";
  const earlier = u.logs.filter(
    (o) => o.credited && o.recordedOn === l.recordedOn && o.n < l.n,
  ).length;
  const gain = worth(earlier, true, isHard(l.level, u.rating)) - l.xp;
  return `<button class="external space" data-do="confirmLog" data-n="${l.n}">Confirmar AC${gain > 0 ? ` · +${gain} XP` : ""}</button>`;
}
const date = (d) => new Date(d + "T12:00:00Z");
const label = (d) =>
  date(d).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
// Lines seen every day rotate so the joke does not wear out.
const daily = (list) => list[Number(today.slice(-2)) % list.length];
const plural = (n) => (n === 1 ? "dia" : "dias");
let inviteTeam;
takeInvite();
function track(kind, detail) {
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
async function welcome() {
  track("view", tabs[page]);
  if (!u || !inviteKey()) return;
  try {
    const data = await api("invite", { key: inviteKey() });
    inviteTeam = data.team;
    update(await api("me"));
    modal(
      "Chegou convite!",
      invitation(
        u.board.find((a) => a.login === data.login),
        data.team,
      ),
    );
  } catch (e) {
    if (!e.message.startsWith("Sem conexão")) closeInvite();
    toast(e.message);
  }
}
window.addEventListener("hashchange", () => {
  if (!location.hash) return;
  takeInvite();
  if (u) welcome();
  else showAuth(true);
});
onLink((url, launch) => {
  const code = inviteIn(url);
  if (!code) return;
  // A reload reports the launch link again, so there it counts only once.
  takeInvite({
    hash: launch ? "" : "#convite=" + code,
    search: "?convite=" + code,
    pathname: "/",
  });
  if (u) welcome();
  else if ($(".welcome")) showAuth(true);
});
function toast(msg) {
  clearTimeout(timer);
  (dialog.open ? dialog : document.body).append(
    document.querySelector("output"),
  );
  $("output").textContent = msg;
  $("output").hidden = false;
  timer = setTimeout(() => ($("output").hidden = true), 4000);
}
async function api(route, body) {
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
  if (res.status === 401 && u) {
    signOut();
    showAuth(false);
  }
  if (!res.ok) throw Error(data.error);
  return data;
}
const available = () => choices({ ...u, past }, "Todos", remote, added);
const steps = (rating = u.rating) =>
  trail(solved(u.logs, past, remote), remote, rating);
// Offered only when the rating is not the official one.
function guess() {
  const level = estimate(solved(u.logs, past, remote));
  return u.ratingFrom === "own" && level >= u.rating + 100
    ? better(level, u.rating)
    : "";
}
const openTrail = () => {
  const all = steps();
  modal("Trilha", trailPage(all, nextStep(all), guess(), skill), "trail");
};
function update(user) {
  if (today && today !== user.today) {
    remember(null);
    month = null;
    p = null;
    chosen = false;
    more = false;
  }
  u = user;
  today = u.today;
  month ??= today.slice(0, 7) + "-01";
  days = new Set(u.logs.filter((l) => l.credited).map((l) => l.date));
  count = u.habit.count;
  if (opened && u.logs.some((l) => l.title === opened.title)) remember(null);
  skill = training(u.rating, u.logs);
  pool = available();
  if (!opened) restore();
  syncReminder(u.login, today, days.has(today)).catch(() => {});
  if (u.tour) mode = 0;
  p = suggest(mode);
  render();
}
// How many solutions today already has, and what the next one is worth.
const turn = (date = today) =>
  u.logs.filter((l) => l.credited && l.recordedOn === date).length;
const nextXp = (confirmed, level, date) =>
  worth(turn(date), confirmed, isHard(level, u.rating));
const canConfirmAC = (s) => ["Codeforces", "AtCoder", "beecrowd", "CSES"].includes(s);
// The XP of each extra solution, with the next one marked.
function extraCard() {
  const at = Math.min(turn() - DAILY, EXTRA_XP.length - 1);
  return `<section class="card more"><h3>${turn() === DAILY ? "Fechou os três do dia!" : turn() + " no dia! Tá voando"}</h3>
 <div class="ladder" role="img" aria-label="O próximo vale ${EXTRA_XP[at]} XP">${EXTRA_XP.map((n, i) => `<b class="${i < at ? "past" : i === at ? "next" : ""}">+${n}</b>`).join("")}</div>
 <button class="primary" data-do="more">${icon("plus")} Mais um · +${EXTRA_XP[at]} XP</button>
 <button class="center" data-do="other">Já resolvi outro</button></section>`;
}
const weekNames = ["S", "T", "Q", "Q", "S", "S", "D"];
// One tap that tells how the level fits. Only the last one of the day asks.
const feelRow = (l) =>
  l?.credited && l.level && !l.feel
    ? `<div class="feel" role="group" aria-label="Como foi ${esc(l.title)}?"><b>Como foi?</b><div>${feelings.map((t, i) => (i ? `<button type="button" data-do="feel" data-n="${l.n}" data-v="${i}">${t}</button>` : "")).join("")}</div></div>`
    : "";
// Once a week, for whoever could have the AC confirmed and does not yet.
function accountTip() {
  if (!u.logs.length) return "";
  const key = "conta" + monday(today);
  if (noAccounts() && !u.csesUser)
    return tip(key, "Conecte um site! AC confirmado vale mais que foto", "", "accounts");
  if (u.verified || u.atVerified || u.csesUser || u.bee) return "";
  const site = u.handle ? "Codeforces" : "AtCoder";
  return tip(key, `Falta confirmar seu ${site}! Aí o AC vale sem foto`, "", connector(site));
}
// What to tap so that the AC of a site can be confirmed.
const connector = (site) =>
  site === "CSES" ? "verifyCses" : !linked(site) ? "editProfile" : site === "AtCoder" ? "verifyAt" : "verify";
function home() {
  if (!catalogReady && !reserved[mode]) p = suggest(mode);
  const done = days.has(today);
  const start = monday(today);
  const started = p && opened?.title === p.title;
  const extra = turn() >= DAILY;
  const closed = extra && !more && !opened;
  return `${(u.habit.active && u.habit.balance ? tip("twoShields", "Agora são 2 escudos por semana! Cada um segura um dia de folga") : "") || accountTip()}<section class="hero">${scene()}
 <button aria-label="Abrir calendário" class="week" data-do="1">${weekNames
   .map((w, i) => {
     const d = shift(start, i);
     return `<span class="${d === today ? "now" : ""}"><b class="${shielded(d) ? "kept" : days.has(d) ? "hit" : ""}">${weekCell(d)}</b>${w}</span>`;
   })
   .join("")}</button></section>
 ${feelRow(u.logs.find((l) => l.credited && l.recordedOn === today))}
 <div class="heading"><h2>${extra ? "Mais um?" : done ? "Saideira?" : "Desafio do dia"}</h2>${closed ? "" : `<button data-do="swap">${icon("shuffle")} Trocar</button>`}</div>
 ${closed ? "" : `<div class="switch modes">${["Aquecimento", "Treino", "Desafio"].map((m, i) => `<button data-do="mode" data-i="${i}" class="${i === mode ? "active" : ""}">${m}</button>`).join("")}</div>`}
 ${opened && opened.title !== p?.title ? `<button class="center" data-do="resumeOpened">Retomar · ${esc(opened.name)}</button>` : ""}
 ${u.practice.length || u.logs.some((l) => l.reviewOn && l.reviewOn <= today) ? '<button class="center" data-do="study">Abrir caderno</button>' : ""}
 ${
   closed
     ? extraCard()
     : p
     ? `<section class="card challenge"><div class="row">${balloon(family(p.tag))}<div><small>${esc(p.s)} · ${p.id}</small><h3>${esc(p.name)}</h3></div></div>
 <div class="tags"><span>${icon("chart-no-axes-column")} ${p.s === "Codeforces" ? "" : "≈ "}${p.r}</span><span>${esc(p.tag)}</span><span>${icon("star")} ${canConfirmAC(p.s) && !extra ? "até " + nextXp(true, p.r) : "+" + nextXp(false)} XP</span></div>
 <a data-do="open" class="${started ? "external" : "primary"}" target="_blank" rel="noopener" href="${p.url}">${started ? "Abrir de novo" : "Resolver"} ${icon("arrow-up-right")}</a>
 <button class="${started ? "primary" : "center"}" data-do="proof">Já resolvi</button></section>`
     : pool.length ? "<p>Não há outra questão disponível para esta aba.</p>" : "<p>Zerou a lista! Respeito</p>"
 }
 ${shortcut(nextStep(steps()), guess())}
 ${nextContest(upcoming)}
`;
}
function calendar() {
  const start = (date(month).getUTCDay() + 6) % 7,
    logs = u.logs.filter((l) => l.date.startsWith(month.slice(0, 7)));
  let cells = "<span></span>".repeat(start);
  for (let d = month; d.slice(0, 7) === month.slice(0, 7); d = shift(d, 1)) {
    const has = logs.some((l) => l.date === d);
    cells += `<button aria-label="${br(d)} ${shielded(d) ? "protegido" : days.has(d) ? "treinado" : has ? "histórico" : ""}" class="${shielded(d) ? "kept" : days.has(d) ? "hit" : has ? "archived" : ""} ${d === today ? "current" : ""}" data-do="date" data-day="${d}" ${has || shielded(d) ? "" : "disabled"}>${shielded(d) ? icon("shield-check") : `${Number(d.slice(-2))}${days.has(d) ? balloon(colorOf(d)) : ""}`}</button>`;
  }
  return `<button class="center" data-do="profileHome">← Perfil</button><h1>Calendário</h1><section class="card"><div class="heading"><button aria-label="Mês anterior" data-do="prev">${icon("chevron-left")}</button><strong>${label(month)}</strong><button aria-label="Mês seguinte" data-do="next">${icon("chevron-right")}</button></div><div class="grid">${weekNames.map((n) => "<b>" + n + "</b>").join("")}${cells}</div></section><h2>Treinos do mês</h2><p>${new Set(logs.filter((l) => l.credited).map((l) => l.date)).size} dias ativos · ${logs.filter((l) => l.credited).reduce((n, l) => n + l.xp, 0)} XP</p>${logs.map((l) => `<button class="line" data-do="view" data-id="${l.n}"><span>${l.date.slice(-2)} · ${esc(l.title)}<em>${esc(l.category)} · ${l.verifiedBy ? "Verificado" : beeStatus(l)}${l.credited ? "" : " · Histórico"}</em></span> ${icon(l.hasPhoto ? "camera" : "check")}</button>`).join("") || "<p>Mês zerado por enquanto</p>"}`;
}
function ranking() {
  const list = community(u, page === 4 ? section : 0, {
    ...filter,
    ...bounds(today),
  });
  return (
    (page === 4
      ? u.group
        ? ""
        : tip("trio", "Monte seu trio! Te mostro como", "team")
      : tip("ranking", "Aqui sobe quem aparece mais!")) + list
  );
}
function menuItem(action, label, svg) {
  return `<button class="menuItem" data-do="${action}">${icon(svg)}<span>${label}</span>${icon("chevron-right")}</button>`;
}
function profile() {
  return `<div class="pageHead"><h1>Perfil</h1><button data-do="settings" aria-label="Configurações">${icon("settings")}</button></div>
 ${tip("perfil", "Deixa com a sua cara! Te mostro", "profile")}
 ${identity(
   u.board.find((a) => a.me),
   true,
 )}
 <section class="profileMenu">${menuItem("1", "Calendário", "calendar-days")}${menuItem("trail", "Trilha", "chart-no-axes-column")}${menuItem("study", "Caderno", "code-xml")}${menuItem("week", "Resumo semanal", "calendar-clock")}${menuItem("titles", "Conquistas", "trophy")}</section>`;
}
const installable =
  !native &&
  /Android|iPhone|iPad/.test(navigator.userAgent) &&
  !window.matchMedia?.("(display-mode: standalone)").matches;
function settings() {
  const now = theme(),
    type = font();
  const pick = (action, v, on, body) =>
    `<button data-do="${action}" data-v="${v}" aria-pressed="${on}" class="${on ? "active" : ""}">${body}</button>`;
  const sample = (...names) =>
    `<span>${names.map((n) => `<i data-theme="${n}"></i>`).join("")}</span>`;
  return `<div class="themes" role="group" aria-label="Tema">${pick("theme", "system", now === "system", sample("light", "dark") + "Auto")}${Object.entries(
    themes,
  )
    .map(([v, [name]]) => pick("theme", v, now === v, sample(v) + name))
    .join("")}</div>
 <div class="switch" role="group" aria-label="Fonte">${pick("font", "sans", type === "sans", "Padrão")}${pick("font", "serif", type === "serif", "Com serifa")}</div>
 ${menuItem("editProfile", "Editar perfil", "user-round")}
 ${u.handle && !u.verified ? menuItem("verify", "Confirmar Codeforces", "shield-check") : ""}
 ${u.atHandle && !u.atVerified ? menuItem("verifyAt", "Confirmar AtCoder", "shield-check") : ""}
 ${u.csesUser ? menuItem("leaveCses", "Desconectar CSES · " + esc(u.csesUser), "unplug") : menuItem("verifyCses", "Conectar CSES", "shield-check")}
 ${menuItem("password", "Trocar senha", "key-round")}
 ${menuItem("bell", "Lembretes", "bell")}
 ${installable ? `<a class="menuItem" href="/instalar">${icon("smartphone")}<span>Instalar no celular</span>${icon("chevron-right")}</a>` : ""}
 ${menuItem("guides", "Tutoriais", "party-popper")}
 ${menuItem("feedback", "Feedback e GitHub", "star")}
 <button class="center" data-do="logout">Sair da conta</button>`;
}
function editProfile() {
  const pick = (v, art, name, tag = "button") =>
    `<${tag} ${tag === "button" ? 'type="button" data-do="pic"' : ""} data-v="${v}" class="pic ${u.picture === v ? "active" : ""}"><span class="avatar">${art}</span>${name}`;
  const own = u.picture === "own";
  return `<form id="profile"><input type="hidden" name="picture" value="${u.picture}"><div class="pics">
 ${pick("own", `${icon("image-plus")}<img alt="" ${own ? `src="${esc(u.avatar)}"` : "hidden"}>`, own ? "Trocar foto" : "Sua foto", "label")}<input id="ownPhoto" type="file" accept="image/*"></label>
 ${u.handle ? pick("cf", u.cfPhoto ? `<img alt="" referrerpolicy="no-referrer" src="${esc(u.cfPhoto)}">` : icon("code-xml"), "Codeforces") + "</button>" : ""}
 ${pick("rat", portrait, "Pingo")}</button></div>
 <label>Nome<input required name="name" maxlength="24" value="${esc(u.name)}"></label>
 <label>Codeforces<input name="handle" autocapitalize="none" placeholder="Usuário ou link" value="${esc(u.handle)}"></label>
 <label>AtCoder<input name="atHandle" autocapitalize="none" placeholder="Usuário ou link" value="${esc(u.atHandle)}"></label>
 <label>Rating<select name="ratingFrom"><option value="cf">Seguir o Codeforces</option><option value="own" ${u.ratingFrom === "own" ? "selected" : ""}>Definir na mão</option></select></label>
 <label id="ownRating" ${u.ratingFrom === "own" ? "" : "hidden"}>Começar em<input name="rating" type="number" min="0" max="5000" required value="${u.rating}"></label>
 <button class="primary">Salvar</button></form>`;
}
function registration() {
  if (u.tour)
    return `${say("Cole o problema e mande a foto!")}<div id="formSlot"></div>`;
  return `<div class="entry"><div><h1>${days.has(today) ? "Mais um?" : "Resolveu?"}</h1><button data-do="1" class="fire ${flame(u.habit, days.has(today), today)}">${burning(flame(u.habit, days.has(today), today))}${count} ${plural(count)}</button></div>${rat}</div>
 <div id="formSlot"></div>
 <button class="suggestLink" data-do="0">Ainda não fiz, me sugere um ${icon("chevron-right")}</button>`;
}
function navigation(coach) {
  const pending = u.board.filter((a) => a.relation === "received").length;
  return `<nav class="${coach ? "coach" : ""}">${[0, 2, -1, 4, 3].map((i) => (i === -1 ? `<button class="register ${page === 5 ? "active" : ""} ${coach ? "pulse" : ""}" data-do="quick">${icon("plus")}Registrar</button>` : `<button ${coach ? "disabled" : ""} data-do="${i}" class="${page === i || (page === 1 && i === 3) ? "active" : ""}">${icon(["house", "", "trophy", "user-round", "users"][i])}${tabs[i]}${i === 4 && pending ? `<b class="notice">${pending}</b>` : ""}</button>`)).join("")}</nav>`;
}
function render() {
  if (u.tour && !roaming) {
    previousPage = -1;
    app.innerHTML =
      tour(u.tour, opened || p) + (u.tour === 3 ? navigation(true) : "");
    icons();
    return;
  }
  const changed = previousPage !== page;
  previousPage = page;
  app.innerHTML = `<header><button data-do="0">${logo}ACaí</button><button class="starLink" aria-label="Dar uma estrela no GitHub" data-do="star">${icon("star")}</button><button aria-label="Lembrete" data-do="bell">${icon("bell")}</button></header>

 <main class="${changed ? "enter" : ""}">${[home, calendar, ranking, profile, ranking, registration][page]()}</main>

 ${navigation()}`;

  if (page === 5) mountForm();
  icons();
  if ($("#search") && search) {
    $("#search").value = search;
    $("#search").dispatchEvent(new Event("input", { bubbles: true }));
  }
}
function modal(title, body, help) {
  document.body.append(document.querySelector("output"));
  dialog.classList.remove("party");
  dialog.innerHTML = `<div class="heading"><h2>${title}</h2>${help ? ask(help) : ""}<button data-do="close" aria-label="Fechar">${icon("x")}</button></div>${body}`;
  if (!dialog.open) dialog.showModal();

  dialog.scrollTop = 0;
  icons();
}
// The account remembers the reminder, so another phone does not ask again.
async function followReminder(entering) {
  if (!native) return;
  const here = reminderTime(u.login),
    { login, reminder } = u;
  if (here && !reminder) await api("remind", { time: here });
  else if (reminder === "off" ? here : here ? here !== reminder : entering && reminder)
    await setReminder(
      login,
      reminder === "off" ? "" : reminder,
      today,
      days.has(today),
    );
}
async function loadContests() {
  const owner = u.login;
  // The reminders already planned stay as they are when this fails.
  const data = await api("contests").catch(() => null);
  if (!Array.isArray(data?.list) || u?.login !== owner) return;
  upcoming = data.list;
  try {
    const mine = refresh(saved(owner), data);
    keep(owner, mine);
    await syncContests(mine.list);
  } catch {}
  if (u && page === 0 && !dialog.open) render();
}
async function loadPast() {
  const { login, handle } = u;
  const codes = handle ? await api("history").catch(() => null) : [];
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
async function openAgenda() {
  modal(
    "Próximos contests",
    agenda(
      upcoming,
      saved(u.login),
      native,
      native && !(await onTheDot().catch(() => true)),
    ),
  );
}
async function setContests(next) {
  keep(u.login, next);
  await syncContests(next.list);
  const top = dialog.scrollTop;
  await openAgenda();
  dialog.scrollTop = top;
}
let dailyKey, dailyDate, reserved = [], slots = [], catalogReady = false;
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
const target = () =>
  Math.max(800, skill + [-200, 0, 200][mode]);
const picks = () => matching(pool, picking, target());
function showPicks() {
  $("#picks").innerHTML = results(picks(), picking, p?.title);
}
// Unlocked first, then the ones closest to the goal.
function trophies() {
  const me = {
    ...u.board.find((a) => a.me),
    ...feats(u.logs, u.habit.best),
  };
  const list = achievements
    .map(([name, goal, unit, read]) => ({ name, goal, unit, n: read(me) }))
    .sort((a, b) => Math.min(1, b.n / b.goal) - Math.min(1, a.n / a.goal));
  const won = list.filter((t) => t.n >= t.goal).length;
  return `<h3>${won} de ${list.length} conquistas</h3><div class="trophies">${list
    .map(
      (t) =>
        `<div class="${t.n >= t.goal ? "won" : ""}">${icon(t.n >= t.goal ? "trophy" : "lock")}<span><b>${t.name}</b><em>${t.goal} ${t.unit}</em>${t.n >= t.goal ? "" : `<progress max="${t.goal}" value="${t.n}" aria-label="${t.n} de ${t.goal}"></progress>`}</span>${t.n >= t.goal ? "" : `<small>${t.n}/${t.goal}</small>`}</div>`,
    )
    .join("")}</div>`;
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
let beeReceipt;
function clearBee() {
  beeReceipt = null;
  $("#beeDetails")?.replaceChildren();
}
function importBee(log, paste) {
  const form = $("#log");
  // Pasting into the title can replace a prefilled suggestion. In the
  // importer itself, keep the selected problem or run as a constraint.
  const input = log ? log.url : paste ? "" : form.elements.title.value;
  const q = lookup(input);
  const link = submissionOf(input);
  const code = log ? beeProblemId(log.url) : q?.s === "beecrowd" ? q.id : beeProblemId(input);
  const previous = paste ? null : beeReceipt || (accepted?.site === "beecrowd" ? accepted : null);
  const run = log ? log.beeRun : link?.site === "beecrowd" ? link.id : previous?.run || previous?.id;
  beeForm({
    modal, lookup, code, run, log, paste, linked: u.bee,
    submittedAt: log ? log.submittedAt : previous?.submittedAt,
    async apply(receipt, question) {
      if (log) {
        update(await api("beeReview", { n: log.n, receipt: { ...receipt, share: true } }));
        dialog.close();
        toast(u.logs.find((l) => l.n === log.n)?.beeReview === "auto" ? "AC conferido pela captura!" : "Não li o AC na captura, o admin vai conferir");
        return;
      }
      if (form !== draft || !form.isConnected) return;
      clearTimeout(reading);
      accepted = null;
      beeReceipt = receipt;
      form.elements.title.value = question.title;
      delete form.elements.category.dataset.manual;
      form.elements.category.dataset.settled = "1";
      $("#matches").replaceChildren();
      $("#beeDetails").innerHTML = beeDetails(receipt, u.bee);
      $("#logError").textContent = "";
      dialog.close();
      infer();
      evidence();
    },
  });
}
// Also knows the AtCoder problems that are not in the catalog.
const problem = (text) => lookup(text) || atcoderTask(text);
function infer() {
  const f = $("#log");
  if (!f) return;
  const value = f.elements.title.value.trim();
  const q = problem(value);
  const beeCode = q?.s === "beecrowd" ? q.id : !q && beeProblemId(value);
  if (beeReceipt && beeReceipt.code !== beeCode) clearBee();
  const bee = $("#beeBox");
  bee.hidden = !!value && !beeCode && submissionOf(value)?.site !== "beecrowd";
  bee.querySelector("button").textContent = beeReceipt
    ? "Editar submissão do beecrowd"
    : accepted?.site === "beecrowd" ? "Usar captura do beecrowd" : "Importar do beecrowd";
  // The suggestion taken today is one tap away, never in the way.
  const taken = !value && opened;
  $("#taken").hidden = !taken;
  if (taken) $("#taken").textContent = "Fiz o " + opened.name;
  const select = f.elements.category;
  if (!select.dataset.manual) select.value = q?.tag || "";
  // The category list only shows up when the problem is unknown.
  select.hidden = q?.tag
    ? !select.dataset.manual
    : !q && (!value || !select.dataset.settled);
  const tag = select.value || q?.tag;
  $("#found").hidden = !q;
  $("#found").innerHTML = q
    ? `${balloon(family(tag))}<div><b>${esc(q.name)}</b><em>${esc([tag || q.s, q.r].filter(Boolean).join(" · "))}</em></div>${select.hidden ? '<button type="button" data-do="recat">Trocar</button>' : ""}`
    : "";
}
const confirmed = (s) =>
  s === "beecrowd" ? !!u.bee : s === "CSES" ? !!u.csesUser : s === "AtCoder" ? u.atVerified : s === "Codeforces" && u.verified;
const linked = (s) =>
  s === "CSES" ? u.csesUser : s === "AtCoder" ? u.atHandle : s === "Codeforces" && u.handle;
const noAccounts = () => !u.handle && !u.atHandle && !u.bee;
function evidence() {
  const f = $("#log");
  if (!f) return;
  const canSkip = accepted && confirmed(accepted.site);
  const title = f.elements.title.value.trim(),
    known = problem(title),
    level = known?.r || accepted?.level;
  const beeTime = beeReceipt?.submittedAt || (accepted?.site === "beecrowd" && accepted.submittedAt);
  const date = beeTime ? beeDate(beeTime, today) : accepted?.date;
  const old = date && !isOpen(date, today);
  const canProve = beeReceipt || (canConfirmAC(known?.s) && (known.s !== "beecrowd" || u.bee));
  if (beeReceipt)
    $("#beeDay").textContent = "Dia de treino · " + br(date);
  $("#evidence").textContent =
    old
      ? "Aceite de " + br(date) + " · Só histórico"
      : canSkip
        ? "✓ AC confirmado"
        : title && !known && !accepted && !submissionOf(title) && !beeProblemId(title) && f.elements.category.dataset.settled
          ? "Não achei, tente o link do problema"
          : "";
  // Offered right when it is worth something.
  const connect = $("#connect");
  connect.hidden = old || beeReceipt || known?.s === "beecrowd" || !canProve || confirmed(known.s);
  if (!connect.hidden) {
    connect.dataset.do = connector(known.s);
    connect.textContent = (linked(known.s) ? "Confirmar " : "Conectar ") + known.s;
  }
  if (canSkip && beeTime)
    $("#evidence").textContent += " · Treino de " + br(date);
  const btn = f.querySelector(".primary");
  btn.disabled = (!canSkip && !photo) || submissionOf(f.elements.title.value)?.site === "beecrowd";
  const xp = nextXp(canSkip, level, date);
  btn.textContent =
    old
      ? "Guardar no histórico"
      : "Registrar · +" + xp + " XP";
}
function mountForm() {
  const slot = $("#formSlot");
  if (draft) {
    slot.append(draft);
    const recentButton = draft.querySelector('[data-do="recent"]');
    if (recentButton) recentButton.hidden = noAccounts();
    infer();
    evidence();
    // Connecting an account empties the answers, so the title is read again.
    if (!accepted && !beeReceipt && !draft.querySelector("#matches").hasChildNodes())
      readTitle(draft);
    return;
  }
  // Only the tutorial fills the problem in. Anyone else may have another one.
  const q = u.tour ? opened : null;
  slot.innerHTML = proofForm(q);
  slot.querySelector('[data-do="recent"]').hidden = noAccounts();
  draft = $("#log");
  attempt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  accepted = null;
  photo = "";
  infer();
  evidence();
  if (linked(q?.s)) loadAccepts(draft, q.id);
}
let reading;
// The form is the first screen, so it only counts as open once it is used.
let started;
function touch() {
  if (!attempt || started === attempt) return;
  started = attempt;
  track("form", attempt);
}
function resetDraft() {
  clearTimeout(reading);
  clearBee();
  draft = null;
  accepted = null;
  photo = "";
  attempt = null;
}
function proof(other, custom) {
  const q = custom || (other ? null : p);
  if (dialog.open) dialog.close();
  if (
    q &&
    draft &&
    draft.elements.title.value !== q.title &&
    draft.elements.title.value.trim() &&
    photo
  ) {
    changePage(5);
    toast("Termine este registro primeiro");
    return;
  }

  changePage(5);
  if (q) {
    const f = $("#log");
    f.elements.title.value = q.title;
    touch();
    accepted = null;
    delete f.elements.category.dataset.manual;
    f.elements.category.dataset.settled = "1";
    infer();
    evidence();
    if (!f.elements.category.value && q.category)
      f.elements.category.value = q.category;
    const known = lookup(q.title);
    if (linked(known?.s)) loadAccepts(f, known.id);
  }
}
async function loadAccepts(form, code, includeBee = false) {
  const target = $("#matches");
  if (!target) return;
  target.textContent = "Procurando seus aceites…";
  try {
    const task = code && lookup(form.elements.title.value)?.s === "CSES";
    const list = await api(includeBee ? "recent?bee=1" : task ? "recent?cses=" + code : "recent");
    if (
      !form.isConnected ||
      form !== draft ||
      (code && problem(form.elements.title.value)?.id !== code)
    )
      return;
    const matches = code ? list.filter((a) => a.code === code) : list;
    target.innerHTML =
      matches
        .map(
          (a) =>
            `<button class="line" type="button" data-do="pick" data-code="${esc(a.code)}" data-site="${a.site}" data-date="${a.date}" data-id="${a.id}" data-at="${Number(a.submittedAt)}">${esc((["beecrowd", "CSES"].includes(a.site) ? a.site + " " : "") + a.code + (a.name ? " · " + a.name : ""))} · ${br(a.date)}</button>`,
        )
        .join("") ||
      `<p class="hint">Nenhum AC recente${code ? ", mande a foto" : ""}</p>`;
    if (code && matches.length) target.querySelector("button").click();
  } catch (e) {
    if (form.isConnected)
      target.textContent = includeBee ? e.message : "Não deu pra ver seus aceites, tente de novo";
  }
}
// Looks for the AC behind a link or a CSES problem, once the typing stops.
function readTitle(form) {
  clearTimeout(reading);
  const address = form.elements.title.value;
  if (submissionOf(address))
    reading = setTimeout(() => openLink(form, address), 400);
  else {
    const q = problem(address);
    if (linked(q?.s))
      reading = setTimeout(() => {
        if (form === draft && form.elements.title.value === address)
          loadAccepts(form, q.id);
      }, 500);
  }
}
// A pasted address of an AC fills in the problem and dispenses with the photo.
async function openLink(form, address) {
  if (!form.isConnected || form !== draft || form.elements.title.value !== address) return;
  const target = $("#matches");
  const link = submissionOf(address);
  if (link.site === "beecrowd" && !u.bee) {
    target.textContent = "Essa submissão é privada, use Importar do beecrowd";
    return;
  }
  if (link.site === "CSES" && !u.csesUser) {
    target.innerHTML = `<p class="hint">Conecte o CSES pra usar esse link</p><button type="button" class="external" data-do="verifyCses">Conectar CSES</button>`;
    return;
  }
  target.innerHTML = `<p class="hint">Conferindo o AC no ${link.site}…</p>`;
  const current = () =>
    form.isConnected && form === draft && form.elements.title.value === address;
  try {
    const canonical = link.site === "beecrowd" ? beeRunLink(link.id) : address;
    const found = await api("submission", { link: canonical });
    if (!current()) return;
    accepted = { ...found, level: found.rating, link: canonical };
    form.elements.title.value =
      found.title ||
      found.site + " " + found.code + (found.name ? " · " + found.name : "");
    form.elements.category.dataset.settled = "1";
    target.innerHTML = confirmed(found.site)
      ? ""
      : `<p class="hint">Achei seu AC! Falta confirmar a conta</p><button type="button" class="external" data-do="${found.site === "AtCoder" ? "verifyAt" : "verify"}">Confirmar ${esc(found.site)}</button>`;
    infer();
    evidence();
  } catch (e) {
    if (current())
      target.innerHTML = `<p class="hint" role="alert">${esc(e.message)}</p>`;
  }
}
document.addEventListener("paste", (e) => {
  if (!e.target.matches("#log [name=title]")) return;
  const text = e.clipboardData?.getData("text/plain");
  if (!text || !beeClipboard(text)) return;
  e.preventDefault();
  importBee(null, text);
});
document.addEventListener("input", (e) => {
  if (e.target.form?.id === "log") touch();
  if (e.target.matches("#log [name=title]")) {
    accepted = null;
    clearBee();
    $("#matches").innerHTML = "";
    clearTimeout(reading);
    // Some mobile keyboards insert clipboard text without a paste event.
    const inserted = e.data || e.target.value;
    if (beeClipboard(inserted)) {
      e.target.value = "";
      infer();
      evidence();
      return importBee(null, inserted);
    }
    readTitle(e.target.form);
    delete $("#log").elements.category.dataset.manual;
    infer();
    evidence();
  }
  if (e.target.matches("#log select[name=category]")) {
    e.target.dataset.manual = "1";
    infer();
  }
  // Someone who just typed a Codeforces account most likely wants its rating.
  if (e.target.matches("#profile [name=handle]") && !u.handle) {
    const from = e.target.form.elements.ratingFrom;
    from.value = e.target.value.trim() ? "cf" : "own";
    $("#ownRating").hidden = from.value === "cf";
  }
  if (e.target.id === "pickText") {
    picking.text = e.target.value;
    picking.shown = fresh().shown;
    showPicks();
  }
  if (e.target.id === "search") {
    search = e.target.value;
    const rows = [...document.querySelectorAll("main .player")];
    rows.forEach(
      (r) =>
        (r.hidden = !(r.dataset.search || r.textContent)
          .toLowerCase()
          .includes(e.target.value.toLowerCase().trim())),
    );
    $("#empty").hidden = rows.some((r) => !r.hidden);
  }
});
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.(".avatar img")) e.target.remove();
  },
  true,
);
document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.form?.id === "log") touch();
  if (t.id === "problem") {
    t.form.elements.category.dataset.settled = "1";
    infer();
    evidence();
    return;
  }
  if (t.name === "ratingFrom") {
    $("#ownRating").hidden = t.value === "cf";
    return;
  }
  if (t.id === "pickLevel" || t.id === "pickTag") {
    picking[t.id === "pickLevel" ? "level" : "tag"] = t.value;
    picking.shown = fresh().shown;
    showPicks();
    return;
  }
  if (t.id === "range" || t.id === "groupBy") {
    if (t.id === "range") {
      if (t.value === "Intervalo") {
        t.value = filter.mode;
        action("dates", t);
        return;
      }
      filter.mode = t.value;
      filter.anchor = "";
      filter.end = "";
    } else filter.team = t.selectedIndex === 1;
    api("me")
      .then(update)
      .catch((err) => toast(err.message));
    return;
  }
  if (t.name === "time" && t.type === "radio") {
    $("#customTime").hidden = !!t.value;
    if (!t.value) $("#customTime input").focus();
    return;
  }
  if (t.id === "ownPhoto" && !t.files[0]) return;
  if (!["file", "camera", "teamPhoto", "ownPhoto"].includes(t.id)) return;
  const version = ++photoVersion;
  const file = e.target.files[0],
    form = e.target.form;
  const before = form.querySelector("img").src;
  if (form.id === "team") teamPhoto = "";
  else if (form.id === "log") {
    if (photo && $("#shareBee")) $("#shareBee").checked = false;
    photo = "";
  }
  form.querySelector(".primary").disabled = true;
  form.querySelector("img").hidden = true;
  if (!file) return form.id === "log" ? evidence() : undefined;
  try {
    const img = await createImageBitmap(file),
      c = document.createElement("canvas");
    // Keep the small text of a tall phone screenshot legible.
    // The server refuses more than 5 million pixels, whatever the shape.
    const scale = Math.min(
      1,
      (beeReceipt && form.id === "log" ? 2400 : 1600) / Math.max(img.width, img.height),
      Math.sqrt(4.8e6 / (img.width * img.height)),
    );
    c.width = img.width * scale;
    c.height = img.height * scale;
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    img.close();
    if (
      version !== photoVersion ||
      !form.isConnected ||
      file !== e.target.files[0]
    )
      return;
    const src = c.toDataURL("image/jpeg", 0.85);
    if (form.id === "team") teamPhoto = src;
    else if (form.id === "log") photo = src;
    else {
      ownPhoto = src;
      pickPicture("own");
    }
    Object.assign(form.querySelector("img"), { src, hidden: false });
    if (form.id === "log") evidence();
    else form.querySelector(".primary").disabled = false;
  } catch {
    track("error", "Imagem 0:0");
    toast("Essa imagem não abriu, use JPG ou PNG");
    if (form.id === "profile") {
      form.querySelector("img").hidden = !before;
      form.querySelector(".primary").disabled = false;
    }
  }
});
function pickPicture(v) {
  $("#profile").elements.picture.value = v;
  document
    .querySelectorAll(".pic")
    .forEach((p) => p.classList.toggle("active", p.dataset.v === v));
}
onBack(() => {
  if (closeHelp()) return true;
  if (dialog.open) dialog.close();
  else if (u && !u.tour && page !== 5) changePage(page === 1 ? 3 : 5);
  else return false;
  return true;
});
async function action(a, b) {
  if (!a) return;
  if (a === "importBee") return importBee();
  if (a === "checkBee") {
    const receipt = beeReceipt;
    const link = beeRunLink(receipt.run);
    const found = await api("submission", { link });
    if (!b.isConnected || receipt !== beeReceipt) return;
    if (found.site !== "beecrowd" || found.code !== receipt.code)
      throw Error("O problema não confere com o AC do beecrowd");
    clearBee();
    accepted = { ...found, link };
    infer();
    return evidence();
  }
  if (a === "clearBee") {
    clearBee();
    infer();
    return evidence();
  }
  if (a === "requestBee") return importBee(u.logs.find((l) => l.n === Number(b.dataset.n)));
  if (a === "cancelBee") {
    update(await api("beeReview", { n: Number(b.dataset.n), cancel: true }));
    dialog.close();
    return toast("Conferência cancelada");
  }
  if (a === "alarmOff") {
    await setReminder(u.login, "", today, days.has(today));
    u.reminder = (await api("remind", { time: "" })).reminder;
    dialog.close();
    return toast("Lembrete desligado");
  }
  if (a === "alarmExact") {
    const ok = await askOnTheDot(u.login, today, days.has(today));
    await syncContests(saved(u.login).list);
    dialog.close();
    return toast(
      ok ? "Agora é no minuto certo!" : "Tudo bem, pode atrasar um pouco",
    );
  }
  if (a === "suggestQuestion")
    return modal("Sugerir questão", suggestion(), "suggest");
  if (a === "trail") return openTrail();
  if (a === "useGuess") {
    const user = await api("rating", { rating: Number(b.dataset.level) });
    p = null;
    chosen = false;
    update(user);
    openTrail();
    return toast("Rating ajustado! Dá pra mudar no perfil");
  }
  if (a === "climb") {
    const step = steps().find((s) => s.name === b.dataset.name);
    const q = problemFor(pool, step);
    if (!q) return toast("Zerou esse assunto! Respeito");
    choose(q);
    return changePage(0);
  }
  if (a === "contests") return openAgenda();
  if (a === "contestLead")
    return setContests(relead(saved(u.login), Number(b.dataset.m)));
  if (a === "contestBell") {
    const { id } = b.dataset;
    const contest = upcoming.find((c) => c.id === id);
    const next = toggle(saved(u.login), contest);
    if (native) {
      const on = next.list.some((c) => c.id === id);
      if (on) await allowNotifications();
      await setContests(next);
      return toast(on ? "Marcado! O Pingo te avisa" : "Lembrete desligado");
    }
    // The phone calendar keeps it from here on.
    const link = document.createElement("a");
    link.href =
      "/api/reminder?" + new URLSearchParams({ contest: id, lead: next.lead });
    link.click();
    return toast("Agora abra o arquivo e salve na agenda!");
  }
  if (a === "pic") return pickPicture(b.dataset.v);
  if (a === "star") return modal("Curtiu o ACaí?", star());
  if (a === "kick" || a === "transfer")
    return modal(
      a === "kick" ? "Remover do trio?" : "Passar a liderança?",
      confirmMember(
        u.board.find((v) => v.login === b.dataset.login),
        a === "kick",
      ),
    );
  if (a === "kickNow" || a === "transferNow") {
    const kick = a === "kickNow";
    b.disabled = true;
    try {
      update(
        await api("room", { [kick ? "kick" : "transfer"]: b.dataset.login }),
      );
    } finally {
      b.disabled = false;
    }
    dialog.close();
    toast(kick ? "Pessoa removida da equipe" : "Liderança passada!");
    return;
  }
  if (a === "more") {
    more = true;
    p = suggest(mode);
    return render();
  }
  if (a === "mode") {
    mode = Number(b.dataset.i);
    chosen = false;
    p = suggest(mode);
    render();
    return;
  }
  if (a === "ask") return showHelp(b.dataset.help);
  if (a === "closeHelp") return closeHelp();
  if (a === "feel") {
    const box = b.closest(".feel");
    for (const el of box.querySelectorAll("button")) el.disabled = true;
    try {
      update(await api("feel", { n: Number(b.dataset.n), feel: Number(b.dataset.v) }));
    } catch (e) {
      for (const el of box.querySelectorAll("button")) el.disabled = false;
      throw e;
    }
    if (box.isConnected) box.innerHTML = "<b>Anotado!</b>";
    return;
  }
  if (a === "theme" || a === "font") {
    (a === "theme" ? theme : font)(b.dataset.v);
    return modal("Configurações", settings());
  }
  if (a === "tip") {
    try {
      const key = "tips:" + u.login;
      localStorage.setItem(
        key,
        [localStorage.getItem(key), b.dataset.key].filter(Boolean).join(),
      );
    } catch {}
    b.remove();
    if (b.dataset.guide) startGuide(b.dataset.guide, icons);
    if (b.dataset.next) return action(b.dataset.next, b);
    return;
  }
  if (a === "recat") {
    const select = $("#log").elements.category;
    select.dataset.manual = "1";
    infer();
    select.focus();
    return;
  }
  if (a === "tourLevel") {
    b.disabled = true;
    const user = await api("tour", { step: 2, level: Number(b.dataset.i) });
    p = null;
    return update(user);
  }
  if (a === "tourOpen") {
    remember(p);
    track("open", p.title);
    return update(await api("tour", { step: 3 }));
  }
  if (a === "tourReady") {
    roaming = true;
    page = 5;
    return update(await api("tour", { step: 3 }));
  }
  if (a === "tourSkip") {
    page = 5;
    return update(await api("tour", { step: 0 }));
  }
  if (a === "guides")
    return modal("Tutoriais", guideList(menuItem));
  if (a === "guideNext") return nextStop();
  if (a === "guideEnd") return endGuide();
  if (a.startsWith("guide")) {
    dialog.close();
    return startGuide(a.slice(5).toLowerCase(), icons);
  }
  if (a === "tourAgain") {
    dialog.close();
    roaming = false;
    return update(await api("tour", { step: 2 }));
  }
  if (a === "profileHome") return changePage(3);
  if (a === "settings") return modal("Configurações", settings());
  if (a === "password")
    return modal(
      "Trocar senha",
      `<form id="password"><input hidden name="username" autocomplete="username" value="${u.login}">${passwordField(false, "current", "Senha atual")}${passwordField(true, "password", "Senha nova")}<p class="hint">Os outros aparelhos saem da conta</p><button class="primary">Trocar senha</button></form>`,
    );
  if (a === "updateLater") {
    ignored = release.name;
    return $("#update").remove();
  }
  if (a === "update") {
    b.disabled = true;
    b.textContent = "Baixando…";
    try {
      await release.install((n) => 
          (b.textContent = n < 100 ? "Baixando… " + n + "%" : "Instalando…"));
      b.textContent = "Atualizar";
    } catch (e) {
      b.textContent = "Tentar de novo";
      throw e;
    } finally {
      b.disabled = false;
    }
    return;
  }
  if (a === "accounts")
    return modal(
      "Conectar conta",
      `${["Codeforces", "AtCoder", "CSES"].map((s) => menuItem(connector(s), s, "shield-check")).join("")}`,
      "accounts",
    );
  if (a === "editProfile") {
    ownPhoto = "";
    return modal("Editar perfil", editProfile());
  }
  if (a === "rankingInfo")
    return modal(
      "Ranking",
      explain("ranking"),
    );
  if (a === "dates") {
    const d = bounds(today),
      custom = b.id === "range" || filter.mode === "Intervalo";
    return modal(
      "Período",
      `<form id="dates"><label>${custom ? "De" : "Data"}<input required type="date" name="anchor" max="${today}" value="${d.anchor}"></label>${custom ? `<label>Até<input required type="date" name="end" max="${today}" value="${d.end}"></label>` : ""}<button class="primary">Aplicar</button></form>`,
    );
  }
  if (a === "quick") {
    roaming = true;
    return proof(
      true,
      u.tour && opened && !draft?.elements.title.value ? opened : null,
    );
  }
  if (a === "resumeOpened") return proof(false, opened);
  if (a === "resume") return proof(false, u.practice[Number(b.dataset.i)]);
  if (a === "practice") {
    const f = $("#log");
    if (!f.elements.title.reportValidity()) return;
    b.disabled = true;
    try {
      const saved = await api("practice", Object.fromEntries(new FormData(f)));
      resetDraft();
      page = 0;
      update(saved);
      window.scrollTo(0, 0);
      dialog.close();
      toast("Tá no caderno, a revanche vem aí!");
    } finally {
      b.disabled = false;
    }
    return;
  }
  if (a === "study") return modal("Caderno", study(u));
  if (a === "reviewDone" || a === "review") {
    update(await api("review", { n: b.dataset.n, done: a === "reviewDone" }));
    if (a === "reviewDone") modal("Caderno", study(u));
    else {
      dialog.close();
      toast("Revisão marcada pra daqui a 3 dias");
    }
    return;
  }
  if (a === "week") return modal("Resumo semanal", sampleWeek(u, native));
  if (a === "shareWeek" || a === "saveWeek") {
    const msg = await shareWeek(u, a === "shareWeek");
    if (msg) toast(msg);
    return;
  }
  if (a === "titles")
    return modal(
      "Títulos e conquistas",
      `<p>Recorde de ${u.habit.best} dias · ${days.size} dias ativos</p><form id="titles"><label>Título público<select name="title"><option value="">Sem título</option>${u.titles.map((t) => `<option ${u.board.find((a) => a.me).titleBadge === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label><button class="primary">Exibir no ranking</button></form>${trophies()}`,
    );
  if (a === "shields")
    return modal(
      "Escudos de sequência",
      `<h3>${u.habit.balance === 2 ? "Dois prontos pra usar" : u.habit.balance ? "Sobrou um nesta semana" : "Os dois já foram usados"}</h3><p>São dois por semana, renovados na segunda</p><p>Cada um segura um dia sem treino. Com três faltas na semana, a sequência zera</p>`,
    );
  if (a === "verify") {
    const { challenge } = await api("verify", { start: true });
    return modal(
      "Confirmar Codeforces",
      `<p>Na conta <b>${esc(u.handle)}</b>, cole este código em First name ou Last name e salve</p><input readonly aria-label="Código" value="${challenge}"><a class="center" href="https://codeforces.com/settings/social" target="_blank" rel="noopener">Editar perfil no Codeforces ↗</a><button class="primary" data-do="checkCF">Já salvei, confirmar</button>`,
      "code",
    );
  }
  if (a === "verifyAt") {
    const { challenge } = await api("verify", { start: true, site: "AtCoder" });
    return modal(
      "Confirmar AtCoder",
      `<p>Na conta <b>${esc(u.atHandle)}</b>, cole este código em Affiliation e salve</p><input readonly aria-label="Código" value="${challenge}"><a class="center" href="https://atcoder.jp/settings" target="_blank" rel="noopener">Editar perfil no AtCoder ↗</a><button class="primary" data-do="checkAt">Já salvei, confirmar</button>`,
      "code",
    );
  }
  if (a === "verifyCses") {
    const { url } = await api("verify", { start: true, site: "CSES" });
    return modal(
      "Conectar CSES",
      `<a class="center" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Autorizar no CSES ↗</a><p class="hint">A permissão do CSES também deixa enviar soluções, mas o ACaí só lê seus envios</p><button class="primary" data-do="checkCses">Já autorizei, conectar</button>`,
      "cses",
    );
  }
  if (a === "checkCses" || a === "leaveCses") {
    const leave = a === "leaveCses";
    const user = await api("verify", { site: "CSES", leave });
    draft?.querySelector("#matches")?.replaceChildren();
    update(user);
    if (dialog.open) dialog.close();
    return toast(leave ? "CSES desconectado" : "CSES conectado! Seus ACs agora valem sem foto");
  }
  if (a === "checkAt") {
    const user = await api("verify", { site: "AtCoder" });
    draft?.querySelector("#matches")?.replaceChildren();
    update(user);
    dialog.close();
    return toast("Conta confirmada! Já pode voltar seu perfil no AtCoder");
  }
  if (a === "confirmLog") {
    update(await api("confirm", { n: b.dataset.n }));
    dialog.close();
    return toast("AC confirmado!");
  }
  if (a === "checkCF") {
    const user = await api("verify", {});
    draft?.querySelector("#matches")?.replaceChildren();
    update(user);
    dialog.close();
    toast("Conta confirmada! Já pode voltar seu nome no Codeforces");
    return;
  }

  if (a === "login" || a === "register") return showAuth(a === "register");
  if (a === "logout") {
    await api("logout", {});
    signOut();
    return showAuth(false);
  }
  if (a === "reportUser") {
    const login = b.dataset.login;
    return modal("Denunciar @" + esc(login),
      `<form id="feedback"><input type="hidden" name="kind" value="Denúncia"><input type="hidden" name="target" value="${esc(login)}"><label>O que aconteceu?<textarea name="message" required maxlength="1200"></textarea></label><p class="hint">Só o administrador recebe a denúncia.</p><button class="primary">Enviar denúncia</button></form>`);
  }
  if (a === "feedback") {
    track("view", "Feedback");
    return modal("Feedback do projeto", feedback());
  }
  if (a === "open") {
    remember(p);
    track("open", p.title);
    // Let the link open before the buttons swap places.
    setTimeout(() => u && page === 0 && render(), 400);
    return;
  }
  if (a === "roster") {
    const members = u.board.filter((v) => v.teamId === Number(b.dataset.id));
    return modal(esc(members[0].team), members.map((v) => person(v)).join(""));
  }
  if (a === "create" || a === "editTeam") {
    teamPhoto = "";
    return modal(
      a === "create" ? "Criar equipe" : "Gerenciar equipe",
      teamForm(
        u.board.find((v) => v.me),
        a === "editTeam",
        a === "editTeam" ? u.board.filter((v) => v.teammate && !v.me) : [],
      ),
    );
  }
  if (a === "shareFriend" || a === "shareTeam") {
    const team = a === "shareTeam",
      invite = await api("invite", { make: team ? "team" : "friend" });
    return modal(
      team ? "Chame pro trio" : "Chame a galera",
      share(
        u.board.find((v) => v.me),
        team,
        inviteLink(invite.origin || location.origin, invite.key),
      ),
    );
  }
  if (a === "copy") {
    const inp = $("#shareUrl");
    inp.select();
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(inp.value);
      else if (!document.execCommand("copy")) throw Error();
      toast("Link copiado!");
    } catch {
      toast("Link selecionado, agora toque em Copiar");
    }
    return;
  }
  if (a === "acceptLink" || a === "declineLink") {
    if (a === "acceptLink") {
      await api("invite", { key: inviteKey(), accept: true });
      page = 4;
      section = inviteTeam ? 2 : 1;
      update(await api("me"));
    }
    history.replaceState(null, "", location.pathname);
    dialog.close();
    if (a === "acceptLink") toast("Convite aceito, bora treinar!");
    return;
  }
  if (a === "section" || a === "goFriends" || a === "goTeam") {
    section = a === "section" ? Number(b.dataset.i) : a === "goFriends" ? 1 : 2;

    if (!section) {
      section = 1;
      changePage(2);
      return;
    }
    changePage(4);
    track("view", ["Ranking", "Amigos", "Equipe"][section]);
    update(await api("me"));
    window.scrollTo(0, 0);
    return;
  }
  if (a === "person")
    return modal(
      "Perfil público",
      publicProfile(u.board.find((v) => v.login === b.dataset.login)),
    );
  if (a === "friend") {
    update(
      await api("friend", { login: b.dataset.login, action: b.dataset.action }),
    );
    dialog.close();
    toast(
      b.dataset.action === "request"
        ? "Pedido enviado!"
        : b.dataset.action === "accept"
          ? "Agora vocês são amigos!"
          : "Lista atualizada",
    );
    return;
  }
  if (a === "recent") {
    const f = $("#log");

    return loadAccepts(
      f,
      f.elements.title.readOnly ? lookup(f.elements.title.value)?.id : null,
      !!u.bee,
    );
  }
  if (a === "pick") {
    const f = $("#log");
    const { id, date, site } = b.dataset;
    touch();
    clearBee();
    accepted = { id: Number(id), date, site, submittedAt: Number(b.dataset.at) };
    if (!f.elements.title.readOnly) f.elements.title.value = (site === "CSES" ? "CSES " : "") + b.dataset.code;
    $("#matches").innerHTML = "";
    f.elements.category.dataset.settled = "1";
    infer();
    evidence();
    return;
  }
  if (/^[0-4]$/.test(a)) {
    changePage(a === "3" ? profilePage : Number(a));
    if (page === 2 || page === 4) {
      const key = page,
        session = u;
      const current = await api("me");
      if (page === key && u === session) update(current);
    }
  } else if (a === "close") dialog.close();
  else if (a === "proof" || a === "other") proof(a === "other" || !p);
  else if (a === "swap") {
    picking.text = "";
    picking.shown = fresh().shown;
    openPicker();
  } else if (a === "pickSite") {
    // Each site has its own levels and subjects.
    picking = { ...fresh(), site: b.dataset.site, text: picking.text };
    openPicker();
  } else if (a === "pickMore") {
    const from = picking.shown;
    picking.shown += fresh().shown;
    showPicks();
    document.querySelectorAll("#picks .pick")[from]?.focus();
  } else if (a === "pickAny") {
    const q = surprise(picks(), p?.title);
    if (!q) return toast("Nada por aqui, tente outro filtro");
    choose(q);
  } else if (a === "choose") {
    const q = pool.find((v) => v.title === b.dataset.title);
    if (q) choose(q);
  } else if (a === "bell")
    modal(
      "Lembrete diário",
      alarm(
        false,
        native,
        reminderTime(u.login),
        native && !(await onTheDot()),
      ),
      "alarm",
    );
  else if (a === "prev" || a === "next") {
    month = shift(month, a === "prev" ? -1 : 31).slice(0, 7) + "-01";
    render();
  } else if (
    a === "date" &&
    shielded(b.dataset.day) &&
    !u.logs.some((l) => l.date === b.dataset.day)
  )
    return action("shields", b);
  else if (a === "date" || a === "view")
    modal(
      "Treinos",
      u.logs
        .filter((l) =>
          a === "date"
            ? l.date === b.dataset.day
            : l.n === Number(b.dataset.id),
        )
        .map(
          (l) =>
            `<h3>${esc(l.title)}</h3><p class="hint">${l.verifiedBy ? "✓ Verificado no " + esc(l.source) + " · " + esc(l.verifiedBy) : l.beeReview ? beeStatus(l) : "Declarado com foto"}${l.beeRun ? " · Submissão #" + l.beeRun : ""}${l.submittedAt ? " · Enviado em " + (l.beeRun ? beeWhen(l.submittedAt) + " (Brasília) · Treino de " + br(l.date) : br(l.date)) : ""} · Registrado em ${br(l.recordedOn)}${l.credited ? "" : " · Apenas histórico"}<br>${esc(l.method || "")}</p><p class="hint">${esc(l.source)} ${l.level ? "· " + l.level : ""} · ${esc(l.tags.join(", "))}</p>
 ${l.url ? `<a class="cf" href="${esc(l.url)}" target="_blank" rel="noopener">Abrir exercício ↗</a>` : ""}
 <form id="edit${l.n}"><input type="hidden" name="n" value="${l.n}"><label>Categoria<select name="category">${options(l.category)}</select></label><button class="external space">Atualizar categoria</button></form>${canConfirm(l)}<button class="center" data-do="review" data-n="${l.n}">Revisar em 3 dias</button>${l.hasPhoto ? `<img alt="Registro" src="/api/photo/${l.n}">` : ""}`,
        )
        .join(""),
    );
  else if (a === "refresh") {
    update(await api("me"));
    toast("Ranking atualizado");
  } else if (a === "leave")
    modal(
      "Sair da equipe?",
      `<p>Seus treinos continuam com você</p>${u.board.some((v) => v.me && v.captain) && u.board.filter((v) => v.teammate).length > 1 ? "<p>A liderança passa pra outra pessoa do trio</p>" : ""}<p>Se você for a última pessoa, a equipe acaba e o código para de funcionar</p><button class="primary" data-do="confirm">Sair</button>`,
    );
  else if (a === "confirm") {
    update(await api("room", { leave: true }));
    dialog.close();
  }
}
document.addEventListener("click", (e) => {
  tapped(e.target);
  const b = e.target.closest("[data-do]");
  if (b) action(b.dataset.do, b).catch((err) => toast(err.message));
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target,
    b = f.querySelector("button:not([type=button])"),
    data = Object.fromEntries(new FormData(f));
  b.disabled = true;
  try {
    if (f.id === "titles") {
      update(await api("title", data));
      dialog.close();
      toast("Título atualizado!");
    } else if (f.id === "dates") {
      if (data.end && data.anchor > data.end)
        throw Error("A data final não pode vir antes da inicial");
      if (data.end) filter.mode = "Intervalo";
      filter.anchor = data.anchor;
      filter.end = data.end || "";
      update(await api("me"));
      dialog.close();
    } else if (f.id === "team") {
      update(
        await api("room", {
          [data.mode]: true,
          name: data.name,
          badge: teamPhoto,
          remove: !!data.remove,
        }),
      );
      dialog.close();
    } else if (f.id === "suggest") {
      await api("suggest", data);
      dialog.close();
      toast("Valeu! O admin vai dar uma olhada");
    } else if (f.id === "feedback") {
      await api("feedback", data);
      endGuide();
      dialog.close();
      toast(data.kind==="Denúncia" ? "Denúncia enviada para análise" : "Valeu pelo feedback!");
    } else if (["register", "login"].includes(f.id)) {
      const account = await api(f.id, data);
      roaming = false;
      update(account);
      if (f.id === "register") {
        // Reminder first, then any invitation that brought the person here.
        modal("Quer um lembrete?", alarm(true, native), "alarm");
        afterClose = welcome;
      } else if (native && !reminderTime(u.login) && !u.reminder) {
        // Neither this phone nor the account has an answer yet.
        modal("Quer um lembrete?", alarm(true, native), "alarm");
        afterClose = welcome;
      } else {
        welcome();
        followReminder(true).catch((err) => toast(err.message));
      }
      loadCatalog();
      loadPast();
      loadContests();
      window.scrollTo(0, 0);
    } else if (f.id.startsWith("edit")) {
      update(await api("category", data));
      dialog.close();
      toast("Categoria atualizada");
    } else if (f.id === "alarm") {
      const time = data.time || data.custom;
      if (!time) throw Error("Escolha um horário");
      if (native) {
        await setReminder(u.login, time, today, days.has(today));
        u.reminder = (await api("remind", { time })).reminder;
        dialog.close();
        toast("O Pingo te chama às " + time);
        return;
      }
      // The phone opens calendar files served by address; blobs only download.
      const a = document.createElement("a");
      a.href = "/api/reminder?time=" + time;
      a.click();
      u.reminder = (await api("remind", { time })).reminder;
      dialog.close();
      toast("Agora abra o arquivo e salve na agenda!");
    } else if (f.id === "log") {
      if (!photo && !(accepted && confirmed(accepted.site))) throw Error("Faltou a foto");
      const rank = () => u.board.findIndex((a) => a.me) + 1;
      const before = {
        rank: rank(),
        done: days.has(today),
        tour: u.tour,
        rating: u.rating,
        xp: u.board.find((a) => a.me).xp,
      };
      b.textContent = "Enchendo o balão…";
      const ladder = steps();
      const sentBee = !!beeReceipt;
      const updated = await api("log", {
        ...data,
        bee: beeReceipt ? { ...beeReceipt, share: $("#shareBee").checked } : undefined,
        photo,
        attempt,
        submission: accepted?.id,
        site: accepted?.site,
        link: accepted?.link,
      });
      const log = updated.logs.find((l) => l.attempt === attempt);
      resetDraft();
      page = 0;
      more = false;
      update(updated);
      window.scrollTo(0, 0);
      if (opened?.title === log?.title) remember(null);
      photo = "";
      const after = u.board.find((a) => a.me).xp;
      const points = u.rating - before.rating;
      const first = log?.credited && !before.done;
      if (!log?.credited) toast("Guardado no histórico · sem XP");
      else if (!first) toast("Mais um balão!" + (log.xp ? " +" + log.xp + " XP" : "") + (points > 0 ? " · Rating +" + points : ""));
      else {
        modal(
          "",
          party({
            category: log.category,
            count,
            xp: after,
            rank: rank(),
            debut: before.tour,
            points: Math.max(0, points),
            ask: feelRow(log),
          }),
        );
        dialog.classList.add("party");
      }
      if (
        first &&
        window.requestAnimationFrame &&
        !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ) {
        const xpNode = $(".reward .xpCount");
        const start = performance.now();
        const tick = (t) => {
          if (!xpNode?.isConnected) return;
          const f = Math.min(1, Math.max(0, (t - start - 400) / 650));
          xpNode.textContent = Math.round(before.xp + (after - before.xp) * f);
          if (f < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
      if (first && page === 0 && days.has(today)) $(".now")?.classList.add("earned");
      if (sentBee && log?.credited)
        toast(
          log.beeReview === "auto"
            ? "AC conferido pela captura! +" + log.xp + " XP"
            : log.beeReview === "pending"
              ? "Não li o AC na captura, o admin vai conferir"
              : "Não li o AC na captura. Dá pra pedir conferência no calendário",
        );
      // The rating may have moved too, and that alone climbs nothing.
      const up = climbed(ladder, steps(before.rating));
      if (up) toast("Subiu de nível! " + up.name + " agora é " + up.level);
    } else if (f.id === "password") {
      update(await api("password", data));
      dialog.close();
      toast("Senha trocada!");
    } else if (f.id === "profile") {
      if (data.ratingFrom === "cf" && !data.handle.trim())
        throw Error("Coloque seu usuário do Codeforces pra seguir o rating de lá");
      const user = await api("profile", {
        ...data,
        photo: data.picture === "own" ? ownPhoto : "",
      });
      p = null;
      site = "Todos";
      picking = fresh();
      const changed = user.handle !== u.handle,
        moved = user.atHandle !== u.atHandle;
      update(user);
      if (changed) {
        past = new Set();
        loadPast();
      }
      if (changed || moved) {
        accepted = null;
        draft?.querySelector("#matches")?.replaceChildren();
      }
      if (
        (changed && user.handle && !user.verified) ||
        (moved && user.atHandle)
      )
        modal("Configurações", settings());
      else dialog.close();
      toast("Perfil salvo!");
    } else update(await api("room", data));
  } catch (err) {
    if (f.id === "log" && f.isConnected) {
      $("#logError").textContent = err.message;
      b.textContent = "Tentar de novo";
    } else toast(err.message);
  } finally {
    b.disabled = false;
  }
});
function showAuth(create) {
  app.innerHTML = auth(create);
  if (inviteKey())
    $(".welcome").insertAdjacentHTML(
      "afterend",
      '<p class="card">Você tem um convite! Entre pra aceitar</p>',
    );
  icons();
}
function signOut() {
  endGuide();
  past = new Set();
  syncReminder("").catch(() => {});
  syncContests([]).catch(() => {});
  u = null;
  resetDraft();
  teamPhoto = "";
  today = null;
  Object.assign(filter, { mode: "Mês", team: false, anchor: "", end: "" });
  roaming = false;
  page = 5;
  section = 1;
  profilePage = 3;
  opened = null;
  month = null;
  search = "";
  positions.clear();
  mode = 1;
  dailyKey = null;
  p = null;
  photo = "";
  site = "Todos";
  picking = fresh();
  chosen = false;
  dialog.close();
  dialog.innerHTML = "";
  document.body.append(outputNode);
}
const outputNode = $("output");
dialog.addEventListener("close", () => {
  if (!dialog.open) {
    if (dialog.querySelector("[data-do=acceptLink]"))
      closeInvite();
    document.body.append(outputNode);
    dialog.innerHTML = "";
    teamPhoto = "";
    const next = afterClose;
    afterClose = null;
    if (u) next?.();
  }
});
async function loadCatalog() {
  try {
    const [all, extra] = await Promise.all([
      api("catalog").catch(() => null),
      api("questions").catch(() => []),
    ]);
    added = Array.isArray(extra) ? extra : [];
    lookup = problemIndex(all || [], added);
    // The approved questions still work while Codeforces is down.
    if (!all) {
      if (u) pool = available();
      throw Error();
    }
    remote = all.filter(
      ([, r, , , , labels]) => r && !labels.includes("Interativo"),
    );
    catalogReady = true;
    if (!u) return;
    pool = available();
    if ($("#log")?.isConnected && !$("#log").elements.category.dataset.manual)
      infer();
    if (!opened) {
      restore();
      if (opened) {
        if (!p) p = opened;
        if (page === 5) infer();
      }
    }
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
    if (opened || !p || p.distance > 0 || reserved[mode] !== p.url) {
      if (page === 0) {
        p = null;
        update(u);
      } else if (!showing) p = suggest(mode);
    }
  } catch {
    if (u) toast("Catálogo fora do ar, usando a lista reserva");
  }
}
async function init() {
  try {
    update(await api("me"));
    welcome();
    followReminder().catch(() => {});
    loadCatalog();
    loadPast();
    loadContests();
  } catch (e) {
    if (e.message === "Entre na sua conta") showAuth(true);
    else
      app.innerHTML =
        '<p>Cadê o servidor? Sem conexão agora · <a href="/">Tentar de novo</a></p>';
  }
}
init();
// After a while without a touch, the star asks for attention.
let resting;
function awake() {
  clearTimeout(resting);
  document.documentElement.classList.remove("idle");
  resting = setTimeout(
    () => document.documentElement.classList.add("idle"),
    5000,
  );
  resting.unref?.();
}
for (const kind of ["pointerdown", "pointermove", "keydown", "scroll"])
  window.addEventListener(kind, awake, { capture: true, passive: true });
awake();
// A strip at the bottom of the screen, gone after one tap.
let release,
  ignored = "";
async function lookForUpdate() {
  const found = await newVersion().catch(() => null);
  if (!found || found.name === ignored || $("#update")) return;
  release = found;
  document.body.insertAdjacentHTML(
    "beforeend",
    `<aside id="update" role="status"><b>Saiu versão nova!${found.notes ? `<small>${esc(found.notes)}</small>` : ""}</b><button class="primary" data-do="update">Atualizar</button><button data-do="updateLater" aria-label="Agora não">${icon("x")}</button></aside>`,
  );
  icons();
}
lookForUpdate();
setInterval(() => !document.hidden && lookForUpdate(), 1800000).unref?.();
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) lookForUpdate();
  if (!document.hidden && u && !dialog.open)
    api("me")
      .then((data) => {
        if (u && (data.today !== today || page === 2 || page === 4))
          update(data);
      })
      .catch((err) => toast(err.message));
});

setInterval(() => {
  if (u && !document.hidden && !dialog.open) {
    if (today !== playerDay((d) => days.has(d)))
      api("me")
        .then(update)
        .catch(() => {});
    else if (page === 0 && ($(".scene")?.dataset.mood !== mood() ||
        !$(".scene").classList.contains(state()))) render();
  }
}, 60000).unref?.();
