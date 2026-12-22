// What was already solved: the month, each day of it and the notebook of
// problems to try or review again.
import { balloon } from "../art.js";
import { beeActions, beeStatus, beeWhen } from "../bee-form.js";
import { shift } from "../dates.js";
import { icon } from "../icons.js";
import { br, study } from "../study.js";
import { plural } from "../text.js";
import { isHard, worth } from "../training.js";
import { esc, options } from "../views.js";
import { dialog, modal, toast } from "./dom.js";
import { render } from "./navigation.js";
import { api } from "./server.js";
import { confirmed, days, today, u, update } from "./state.js";
import { colorOf, shielded, weekNames } from "./today.js";
let month;
const date = (d) => new Date(d + "T12:00:00Z");
const label = (d) =>
  date(d).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
const first = (d) => d.slice(0, 7) + "-01";
const shown = () => (month ??= first(today));
export const reset = () => (month = null);
export function draw() {
  const month = shown();
  const start = (date(month).getUTCDay() + 6) % 7,
    logs = u.logs
      .filter((l) => first(l.date) === month)
      .sort((a, b) => b.date.localeCompare(a.date) || b.n - a.n);
  // Only the months with something in them, up to this one.
  const oldest = u.logs.reduce((d, l) => (l.date < d ? l.date : d), today);
  let cells = "<span></span>".repeat(start);
  for (let d = month; d.slice(0, 7) === month.slice(0, 7); d = shift(d, 1)) {
    const has = logs.some((l) => l.date === d);
    cells += `<button aria-label="${br(d)} ${shielded(d) ? "protegido" : days.has(d) ? "treinado" : has ? "histórico" : ""}" class="${shielded(d) ? "kept" : days.has(d) ? "hit" : has ? "archived" : ""} ${d === today ? "current" : ""}" data-do="date" data-day="${d}" ${has || shielded(d) ? "" : "disabled"}>${shielded(d) ? icon("shield-check") : `${Number(d.slice(-2))}${days.has(d) ? balloon(colorOf(d)) : ""}`}</button>`;
  }
  return `<div class="pageHead"><button data-do="profileHome" aria-label="Voltar pro Perfil">${icon("chevron-left")}</button><h1>Calendário</h1></div><section class="card"><div class="heading"><button aria-label="Mês anterior" data-do="prev" ${month <= first(oldest) ? "disabled" : ""}>${icon("chevron-left")}</button><strong>${label(month)}</strong><button aria-label="Mês seguinte" data-do="next" ${month >= first(today) ? "disabled" : ""}>${icon("chevron-right")}</button></div><div class="grid">${weekNames.map((n) => "<b>" + n + "</b>").join("")}${cells}</div></section><h2>Treinos do mês</h2><p>${plural(new Set(logs.filter((l) => l.credited).map((l) => l.date)).size, "dia ativo", "dias ativos")} · ${logs.filter((l) => l.credited).reduce((n, l) => n + l.xp, 0)} XP</p>${logs.map((l) => `<button class="line" data-do="view" data-id="${l.n}"><span>${l.date.slice(-2)} · ${esc(l.title)}<em>${esc(l.category)} · ${l.verifiedBy ? "Verificado" : beeStatus(l)}${l.credited ? "" : " · Histórico"}</em></span> ${icon(l.hasPhoto ? "camera" : "check")}</button>`).join("") || "<p>Mês zerado por enquanto</p>"}`;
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
const entry = (l) =>
  `<h3>${esc(l.title)}</h3><p class="hint">${l.verifiedBy ? "✓ Verificado no " + esc(l.source) + " · " + esc(l.verifiedBy) : l.beeReview ? beeStatus(l) : "Declarado com foto"}${l.beeRun ? " · Submissão #" + l.beeRun : ""}${l.submittedAt ? " · Enviado em " + (l.beeRun ? beeWhen(l.submittedAt) + " (Brasília) · Treino de " + br(l.date) : br(l.date)) : ""} · Registrado em ${br(l.recordedOn)}${l.credited ? "" : " · Apenas histórico"}<br>${esc(l.method || "")}</p><p class="hint">${esc(l.source)} ${l.level ? "· " + l.level : ""} · ${esc(l.tags.join(", "))}</p>
 ${l.url ? `<a class="cf" href="${esc(l.url)}" target="_blank" rel="noopener">Abrir exercício ↗</a>` : ""}
 <form id="edit${l.n}"><input type="hidden" name="n" value="${l.n}"><label>Categoria<select name="category">${options(l.category)}</select></label><button class="external space">Atualizar categoria</button></form>${canConfirm(l)}<button class="center" data-do="review" data-n="${l.n}">Revisar em 3 dias</button>${l.hasPhoto ? `<img alt="Registro" src="/api/photo/${l.n}">` : ""}`;
const open = (wanted) =>
  modal("Treinos", u.logs.filter(wanted).map(entry).join(""));
const turnPage = (days) => () => {
  month = first(shift(shown(), days));
  render();
};
const notebook = () => modal("Caderno", study(u));
export const actions = {
  prev: turnPage(-1),
  next: turnPage(31),
  date(b, act) {
    const { day } = b.dataset;
    if (shielded(day) && !u.logs.some((l) => l.date === day))
      return act("shields", b);
    open((l) => l.date === day);
  },
  view: (b) => open((l) => l.n === Number(b.dataset.id)),
  async confirmLog(b) {
    update(await api("confirm", { n: b.dataset.n }));
    dialog.close();
    toast("AC confirmado!");
  },
  async cancelBee(b) {
    update(await api("beeReview", { n: Number(b.dataset.n), cancel: true }));
    dialog.close();
    toast("Conferência cancelada");
  },
  study: notebook,
  async review(b) {
    update(await api("review", { n: b.dataset.n, done: false }));
    dialog.close();
    toast("Revisão marcada pra daqui a 3 dias");
  },
  async reviewDone(b) {
    update(await api("review", { n: b.dataset.n, done: true }));
    notebook();
  },
};
export const forms = {
  // One for each solution, with its number at the end: edit12.
  async edit(data) {
    update(await api("category", data));
    dialog.close();
    toast("Categoria atualizada");
  },
};
