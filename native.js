// Everything that only exists inside the Android app.
import { Capacitor, SystemBars } from "@capacitor/core";
import { App } from "@capacitor/app";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { shift, DAWN } from "./dates.js";
import { planContests } from "./agenda.js";

export const native = Capacitor.isNativePlatform();
// After a month away the reminders stop by themselves.
const DAYS = 30;
const lines = [
  "Cadê o AC de hoje?",
  "O Pingo tá com o terminal aberto",
  "Um problema e tá pago!",
  "Bora encher o balão de hoje?",
  "Sua sequência mandou lembranças",
];
const key = (login) => "reminder:" + login;
export function reminderTime(login) {
  try {
    return localStorage.getItem(key(login)) || "";
  } catch {
    return "";
  }
}
// One notification per day, so a day already trained can be skipped.
export function plan(time, today, done, now = new Date(), exact = false) {
  // Before the day turns, the clock is already on the next date.
  const late = Number(time.slice(0, 2)) < DAWN ? 1 : 0;
  return Array.from({ length: DAYS }, (_, i) => ({
    id: i + 1,
    title: "Hora do balão!",
    body: lines[(Number(today.slice(-2)) + i) % lines.length],
    channelId: "treino",
    isExactNotification: exact,
    schedule: {
      at: new Date(shift(today, i + late) + "T" + time + ":00"),
      allowWhileIdle: true,
    },
  })).filter((n) => n.schedule.at > now && !(done && n.id === 1));
}
// Without this permission Android may deliver up to an hour late.
export async function onTheDot() {
  if (!native) return true;
  const { exact_alarm } =
    await LocalNotifications.checkExactNotificationSetting();
  return exact_alarm === "granted";
}
// Opens the system "Alarmes e lembretes" screen and plans again on return.
export async function askOnTheDot(login, today, done) {
  await LocalNotifications.changeExactNotificationSetting();
  planned = "";
  plannedContests = "";
  await syncReminder(login, today, done);
  return onTheDot();
}
// The daily reminder and the contests do not erase each other.
async function clear(mine) {
  const pending = await LocalNotifications.getPending();
  const notifications = pending.notifications.filter((n) => mine(n.id));
  if (notifications.length) await LocalNotifications.cancel({ notifications });
}
let planned = "";
export async function syncReminder(login, today, done) {
  if (!native) return;
  const time = login && reminderTime(login);
  const next = [login, today, done, time].join();
  if (next === planned) return;
  planned = next;
  await clear((id) => id <= DAYS);
  if (!time) return;
  await LocalNotifications.createChannel({
    id: "treino",
    name: "Lembrete de treino",
    importance: 4,
  });
  const notifications = plan(time, today, done, new Date(), await onTheDot());
  if (notifications.length)
    await LocalNotifications.schedule({ notifications });
}
let plannedContests = "";
export async function syncContests(list) {
  if (!native) return;
  const next = JSON.stringify(list);
  if (next === plannedContests) return;
  plannedContests = next;
  await clear((id) => id > 1000);
  if (!list.length) return;
  await LocalNotifications.createChannel({
    id: "contests",
    name: "Contests",
    importance: 4,
  });
  const notifications = planContests(list, Date.now(), await onTheDot());
  if (notifications.length)
    await LocalNotifications.schedule({ notifications });
}
export async function allowNotifications() {
  const { display } = await LocalNotifications.requestPermissions();
  if (display !== "granted")
    throw Error("Libere as notificações do ACaí nos ajustes do celular");
}
// Opens the system "Permitir notificações" popup the first time.
export async function setReminder(login, time, today, done) {
  if (time) {
    await allowNotifications();
    localStorage.setItem(key(login), time);
  } else localStorage.removeItem(key(login));
  await syncReminder(login, today, done);
}
export async function shareImage(name, dataUrl) {
  const { uri } = await Filesystem.writeFile({
    path: name,
    data: dataUrl.split(",")[1],
    directory: Directory.Cache,
  });
  await Share.share({ files: [uri] }).catch(() => {});
}
// `back` returns false when there is nowhere left to go inside the app.
export function onBack(back) {
  if (native)
    App.addListener("backButton", () => {
      if (!back()) App.minimizeApp();
    });
}
// Links opened from other apps, both at launch and while already running.
export function onLink(open) {
  if (!native) return;
  App.addListener("appUrlOpen", ({ url }) => open(url, false));
  App.getLaunchUrl().then((launch) => launch?.url && open(launch.url, true));
}
export function paintBars(dark) {
  if (native)
    SystemBars.setStyle({ style: dark ? "DARK" : "LIGHT" }).catch(() => {});
}
