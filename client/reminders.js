// The daily reminder and the ones of the next contests. In the Android app they
// are notifications; in the browser, events for the phone calendar.
import {
  agenda,
  keep,
  refresh,
  relead,
  saved,
  toggle,
} from "../agenda.js";
import { alarm } from "../extras.js";
import {
  allowNotifications,
  askOnTheDot,
  native,
  onTheDot,
  reminderTime,
  setReminder,
  syncContests,
  syncReminder,
} from "../native.js";
import { $, dialog, modal, toast } from "./dom.js";
import { render } from "./navigation.js";
import { api } from "./server.js";
import { days, page, today, u } from "./state.js";
export let upcoming = [];
const plan = (time) => setReminder(u.login, time, today, days.has(today));
const answer = async (time) =>
  (u.reminder = (await api("remind", { time })).reminder);
// A day already trained does not ring.
export const follow = () =>
  syncReminder(u.login, today, days.has(today)).catch(() => {});
export function reset() {
  syncReminder("").catch(() => {});
  syncContests([]).catch(() => {});
}
// The account remembers the reminder, so another phone does not ask again.
export async function followReminder(entering) {
  if (!native) return;
  const here = reminderTime(u.login),
    { reminder } = u;
  if (here && !reminder) await api("remind", { time: here });
  else if (
    reminder === "off"
      ? here
      : here
        ? here !== reminder
        : entering && reminder
  )
    await plan(reminder === "off" ? "" : reminder);
}
// Neither this phone nor the account has an answer yet.
export const undecided = () =>
  native && !reminderTime(u.login) && !u.reminder;
export const offer = () =>
  modal("Quer um lembrete?", alarm(true, native), "alarm");
export async function loadContests() {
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
// The phone opens calendar files served by address; blobs only download.
function download(query) {
  const link = document.createElement("a");
  link.href = "/api/reminder?" + query;
  link.click();
}
document.addEventListener("change", ({ target: t }) => {
  if (t.name !== "time" || t.type !== "radio") return;
  $("#customTime").hidden = !!t.value;
  if (!t.value) $("#customTime input").focus();
});
export const actions = {
  bell: async () =>
    modal(
      "Lembrete diário",
      alarm(
        false,
        native,
        reminderTime(u.login),
        native && !(await onTheDot()),
      ),
      "alarm",
    ),
  async alarmOff() {
    await plan("");
    await answer("");
    dialog.close();
    toast("Lembrete desligado");
  },
  async alarmExact() {
    const ok = await askOnTheDot(u.login, today, days.has(today));
    await syncContests(saved(u.login).list);
    dialog.close();
    toast(
      ok ? "Agora é no minuto certo!" : "Tudo bem, pode atrasar um pouco",
    );
  },
  contests: openAgenda,
  contestLead: (b) =>
    setContests(relead(saved(u.login), Number(b.dataset.m))),
  async contestBell(b) {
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
    download(new URLSearchParams({ contest: id, lead: next.lead }));
    toast("Agora abra o arquivo e salve na agenda!");
  },
};
export const forms = {
  async alarm(data) {
    const time = data.time || data.custom;
    if (!time) throw Error("Escolha um horário");
    if (native) await plan(time);
    else download("time=" + time);
    await answer(time);
    dialog.close();
    toast(
      native
        ? "O Pingo te chama às " + time
        : "Agora abra o arquivo e salve na agenda!",
    );
  },
};
