import { check } from "./accounts.js";
import { day } from "./dates.js";
const utc = (ms) =>
  new Date(ms).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
const escaped = (s) =>
  s.replace(/[\\;,]/g, "\\$&").replace(/\s+/g, " ");
// Calendars accept at most 75 bytes per line. The rest goes on the next one.
function fold(line) {
  let out = "",
    size = 0;
  for (const c of line) {
    const bytes = Buffer.byteLength(c);
    if (size + bytes > 74) {
      out += "\r\n ";
      size = 1;
    }
    out += c;
    size += bytes;
  }
  return out;
}
const calendar = (event) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ACaí//Treino//PT",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    "SEQUENCE:" + Math.floor(Date.now() / 60000),
    "DTSTAMP:" + utc(Date.now()),
    ...event,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
// A daily event the phone calendar can import. Same id, so a new time
// replaces the old one in calendars that support updates.
export function reminder(login, time, origin) {
  check(/^([01]\d|2[0-3]):[0-5]\d$/.test(time), "Escolha um horário");
  return calendar([
    "UID:daily-" + login + "@coderats",
    "DTSTART:" + day().replaceAll("-", "") + "T" + time.replace(":", "") + "00",
    "DURATION:PT15M",
    "RRULE:FREQ=DAILY",
    "SUMMARY:ACaí · Hora do balão",
    "URL:" + origin,
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    "DESCRIPTION:O Pingo te chama pro treino de hoje!",
    "END:VALARM",
  ]);
}
// The contest itself, with the alarm some time before it.
export function contestEvent(contest, lead) {
  check(contest, "Esse contest saiu da lista", 404);
  check([15, 60, 180, 1440].includes(lead), "Escolha quando avisar");
  return calendar([
    "UID:" + contest.id + "@coderats",
    "DTSTART:" + utc(contest.start),
    "DTEND:" + utc(contest.start + contest.minutes * 60000),
    "SUMMARY:" + escaped(contest.site + " · " + contest.name),
    "URL:" + contest.url,
    "BEGIN:VALARM",
    "TRIGGER:-PT" + lead + "M",
    "ACTION:DISPLAY",
    "DESCRIPTION:" + escaped("Vem aí: " + contest.name),
    "END:VALARM",
  ]);
}
