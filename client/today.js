// "Hoje": the streak, the week, the problem of the day and what comes next.
import { rat, balloon } from "../art.js";
import { nextContest } from "../agenda.js";
import { family } from "../classify.js";
import { DAWN, day, flame, monday, shift } from "../dates.js";
import { icon } from "../icons.js";
import { feelings } from "../rating.js";
import { nextStep, shortcut } from "../trail.js";
import { DAILY, EXTRA_XP } from "../training.js";
import { burning, doorway, esc } from "../views.js";
import { crowd } from "../wall.js";
import { ask } from "../help.js";
import { tip } from "./coach.js";
import { card as firstSteps } from "./firsts.js";
import { guess, mode, more, ofTheDay, opened, pool, steps } from "./daily.js";
import { modal } from "./dom.js";
import { card as heldCard } from "./queue.js";
import { upcoming } from "./reminders.js";
import { api } from "./server.js";
import {
  canConfirmAC,
  connector,
  count,
  days,
  nextXp,
  noAccounts,
  today,
  turn,
  u,
  update,
} from "./state.js";
import { news } from "./wall.js";
export const weekNames = ["S", "T", "Q", "Q", "S", "S", "D"];
// Lines seen every day rotate so the joke does not wear out.
const daily = (list) => list[Number(today.slice(-2)) % list.length];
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
  if (shielded(shift(today, -1))) return "safe";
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
  return `<div class="scene ${st} ${mood()} ${lost && st === "pending" ? "lost" : ""} ${!count ? "zero" : ""}"><div><h1>${count}<small>${burning(flame(h, days.has(today), today))}${count === 1 ? "dia" : "dias"}</small></h1><span>${text}</span></div>${rat}</div>
 ${h.active ? `<div class="progressLine"><span>Recorde · ${h.best}</span><button data-do="shields" class="${h.balance ? "" : "spent"}">${icon("shield-check")}${h.balance ? h.balance + (h.balance === 1 ? " escudo" : " escudos") : "Escudos voltam segunda"}</button></div>` : ""}`;
}
export const shielded = (d) => u.habit.protectedDays.includes(d);
export const colorOf = (d) =>
  family(u.logs.find((l) => l.credited && l.date === d).category);
const weekCell = (d) =>
  shielded(d)
    ? icon("shield-check")
    : days.has(d)
      ? balloon(colorOf(d))
      : Number(d.slice(-2));
// The XP of each extra solution, with the next one marked.
function extraCard() {
  const at = Math.min(turn() - DAILY, EXTRA_XP.length - 1);
  return `<section class="card more"><h3>${turn() === DAILY ? "Fechou os três do dia!" : turn() + " no dia! Tá voando"}</h3>
 <div class="ladder" role="img" aria-label="O próximo vale ${EXTRA_XP[at]} XP">${EXTRA_XP.map((n, i) => `<b class="${i < at ? "past" : i === at ? "next" : ""}">+${n}</b>`).join("")}</div>
 <button class="primary" data-do="more">${icon("plus")} Mais um · +${EXTRA_XP[at]} XP</button>
 <button class="center" data-do="other">Já resolvi outro</button></section>`;
}
// One tap that tells how the level fits. Only the last one of the day asks.
export const feelRow = (l) =>
  l?.credited && l.level && !l.feel
    ? `<div class="feel" role="group" aria-label="Como foi ${esc(l.title)}?"><b>Como foi?</b><div>${feelings.map((t, i) => (i ? `<button type="button" data-do="feel" data-n="${l.n}" data-v="${i}">${t}</button>` : "")).join("")}</div></div>`
    : "";
// Once a week, for whoever could have the AC confirmed and does not yet.
function accountTip() {
  if (!u.logs.length) return "";
  const key = "conta" + monday(today);
  if (noAccounts() && !u.csesUser)
    return tip(
      key,
      "Conecte um site! AC confirmado vale mais que foto",
      "",
      "accounts",
    );
  if (u.verified || u.atVerified || u.csesUser || u.bee) return "";
  const site = u.handle ? "Codeforces" : "AtCoder";
  return tip(
    key,
    `Falta confirmar seu ${site}! Aí o AC vale sem foto`,
    "",
    connector(site),
  );
}
// Pingo says one thing at a time, the most recent news first.
const talk = () =>
  news() ||
  (crowd(u)
    ? tip(
        "wall",
        "Já viu o mural? A turma vê o que você resolve, menos a foto",
        "",
        "wall",
      )
    : "") ||
  // Whoever is starting already has the first steps to follow.
  (firstSteps() ? "" : advice());
const advice = () =>
  (u.habit.active && u.habit.balance
    ? tip(
        "twoShields",
        "Vai folgar? São 2 escudos por semana, e cada um segura um dia",
      )
    : "") || accountTip();
// Only shows up when something waits in it.
function notebook() {
  const tries = u.practice.length,
    due = u.logs.filter((l) => l.reviewOn && l.reviewOn <= today).length;
  return tries || due
    ? doorway(
        "study",
        "code-xml",
        "Caderno",
        [tries && tries + " na briga", due && due + " pra revisar hoje"]
          .filter(Boolean)
          .join(" · "),
      )
    : "";
}
export function draw() {
  const p = ofTheDay();
  const done = days.has(today);
  const start = monday(today);
  const started = p && opened?.title === p.title;
  const extra = turn() >= DAILY;
  const closed = extra && !more && !opened;
  return `${talk()}<section class="hero">${scene()}
 <button aria-label="Abrir calendário" class="week" data-do="1">${weekNames
   .map((w, i) => {
     const d = shift(start, i);
     return `<span class="${d === today ? "now" : ""}"><b class="${shielded(d) ? "kept" : days.has(d) ? "hit" : ""}">${weekCell(d)}</b>${w}</span>`;
   })
   .join("")}</button></section>
 ${heldCard()}${firstSteps()}${feelRow(u.logs.find((l) => l.credited && l.recordedOn === today))}
 <div class="heading"><h2>${extra ? "Mais um?" : done ? "Saideira?" : "Desafio do dia"}</h2>${ask("today")}${closed ? "" : `<button data-do="swap">${icon("shuffle")} Trocar</button>`}</div>
 ${closed ? "" : `<div class="switch modes">${["Aquecimento", "Treino", "Desafio"].map((m, i) => `<button data-do="mode" data-i="${i}" class="${i === mode ? "active" : ""}">${m}</button>`).join("")}</div>`}
 ${opened && opened.title !== p?.title ? `<button class="center" data-do="resumeOpened">Retomar · ${esc(opened.name)}</button>` : ""}
 ${
   closed
     ? extraCard()
     : p
       ? `<section class="card challenge"><div class="row">${balloon(family(p.tag))}<div><small>${esc(p.s)} · ${p.id}</small><h3>${esc(p.name)}</h3></div></div>
 <div class="tags"><span>${icon("chart-no-axes-column")} ${p.s === "Codeforces" ? "" : "≈ "}${p.r}</span><span>${esc(p.tag)}</span><span>${icon("star")} ${canConfirmAC(p.s) && !extra ? "até " + nextXp(true, p.r) : "+" + nextXp(false)} XP</span></div>
 <a data-do="open" class="${started ? "external" : "primary"}" target="_blank" rel="noopener" href="${p.url}">${started ? "Abrir de novo" : "Resolver"} ${icon("arrow-up-right")}</a>
 <button class="${started ? "primary" : "center"}" data-do="proof">Já resolvi</button></section>`
       : pool.length
         ? "<p>Acabaram os problemas deste nível, tente outra aba</p>"
         : "<p>Zerou a lista! Respeito</p>"
 }
 ${notebook()}${shortcut(nextStep(steps()), guess())}${nextContest(upcoming)}
`;
}
export const actions = {
  async feel(b) {
    const box = b.closest(".feel");
    const lock = (on) => {
      for (const el of box.querySelectorAll("button")) el.disabled = on;
    };
    lock(true);
    try {
      update(
        await api("feel", {
          n: Number(b.dataset.n),
          feel: Number(b.dataset.v),
        }),
      );
    } catch (e) {
      lock(false);
      throw e;
    }
    if (box.isConnected) box.innerHTML = "<b>Anotado!</b>";
  },
  shields: () =>
    modal(
      "Escudos de sequência",
      `<h3>${u.habit.balance === 2 ? "Dois prontos pra usar" : u.habit.balance ? "Sobrou um nesta semana" : "Os dois já foram usados"}</h3><p>São dois por semana, renovados na segunda</p><p>Cada um segura um dia sem treino. Com três faltas na semana, a sequência zera</p>`,
    ),
};
