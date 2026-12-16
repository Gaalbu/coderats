// Upcoming contests on the phone: the list, the choices and their reminders.
import { esc } from "./views.js";
const icon = (n) => '<i data-lucide="' + n + '"></i>';
export const leads = [
  [15, "15 min"],
  [60, "1 hora"],
  [180, "3 horas"],
  [1440, "1 dia"],
];
const name = (lead) => leads.find(([m]) => m === lead)[1];
const key = (login) => "contests:" + login;
export function saved(login) {
  try {
    const data = JSON.parse(localStorage.getItem(key(login)));
    if (Array.isArray(data?.list) && leads.some(([m]) => m === data.lead))
      return data;
  } catch {}
  return { lead: 60, list: [] };
}
export function keep(login, data) {
  localStorage.setItem(key(login), JSON.stringify(data));
}
const early = (c, lead, now) => c.start - lead * 60000 > now;
export function toggle(data, contest, now = Date.now()) {
  if (data.list.some((c) => c.id === contest.id))
    return { ...data, list: data.list.filter((c) => c.id !== contest.id) };
  if (!early(contest, data.lead, now))
    throw Error("Falta menos que isso! Escolha um aviso mais curto");
  return { ...data, list: [...data.list, { ...contest, lead: data.lead }] };
}
// A contest too close for the new lead keeps the reminder it already had.
export function relead(data, lead, now = Date.now()) {
  return {
    lead,
    list: data.list.map((c) => (early(c, lead, now) ? { ...c, lead } : c)),
  };
}
// Follows new times and forgets what is over or was cancelled.
export function refresh(data, { list, sites }, now = Date.now()) {
  const current = new Map(list.map((c) => [c.id, c]));
  return {
    ...data,
    list: data.list
      .filter((c) => c.start > now)
      .filter((c) => current.has(c.id) || !sites.includes(c.site))
      .map((c) => ({ ...c, ...current.get(c.id) })),
  };
}
export function when(start) {
  const d = new Date(start);
  const day = d.toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
  const time = d.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return day.replace(".", "") + " · " + time;
}
const length = (m) =>
  m >= 1440
    ? Math.round(m / 1440) + (m < 2160 ? " dia" : " dias")
    : Math.floor(m / 60) +
      "h" +
      (m % 60 ? String(m % 60).padStart(2, "0") : "");
export function nextContest(list) {
  const c = list.find((v) => v.start > Date.now());
  return c
    ? `<button class="nextContest" data-do="contests">${icon("calendar-clock")}<span><b>Próximo contest</b><em>${esc(c.name)}</em><em>${when(c.start)}</em></span>${icon("chevron-right")}</button>`
    : "";
}
export function agenda(list, data, native, late) {
  const rows = list
    .filter((c) => c.start > Date.now())
    .map((c) => {
      const on = data.list.find((v) => v.id === c.id);
      const bell = native
        ? `<button class="bell ${on ? "on" : ""}" data-do="contestBell" data-id="${esc(c.id)}" aria-pressed="${!!on}" aria-label="Lembrar de ${esc(c.name)}">${icon(on ? "bell-ring" : "bell")}${on ? name(on.lead) + " antes" : "Lembrar"}</button>`
        : `<button class="bell" data-do="contestBell" data-id="${esc(c.id)}" aria-label="Pôr ${esc(c.name)} na agenda">${icon("bell")}Lembrar</button>`;
      return `<article class="contest"><div><small>${c.site}</small><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a><em>${when(c.start)} · ${length(c.minutes)}</em></div>${bell}</article>`;
    })
    .join("");
  if (!rows) return "<p>Nenhum contest marcado por enquanto</p>";
  return `<p class="hint">${native ? "Toque em Lembrar e o Pingo te avisa antes" : "Toque em Lembrar e salve na agenda do celular"}</p>
 <div class="switch leads" role="group" aria-label="Avisar quanto tempo antes">${leads.map(([m, label]) => `<button data-do="contestLead" data-m="${m}" aria-pressed="${m === data.lead}" class="${m === data.lead ? "active" : ""}">${label}</button>`).join("")}</div>${rows}${late && data.list.length ? '<button class="center" data-do="alarmExact">Chegar na hora exata</button>' : ""}`;
}
// Ids start far from the ones of the daily reminder.
export function planContests(list, now = Date.now(), exact = false) {
  return list
    .filter((c) => early(c, c.lead, now))
    .map((c, i) => ({
      id: 1001 + i,
      title: "Contest em " + name(c.lead) + "!",
      body: c.name + " · " + when(c.start),
      channelId: "contests",
      isExactNotification: exact,
      schedule: {
        at: new Date(c.start - c.lead * 60000),
        allowWhileIdle: true,
      },
    }));
}
