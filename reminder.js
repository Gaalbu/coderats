import { check } from "./accounts.js";
import { day } from "./dates.js";
// A daily event the phone calendar can import. Same id, so a new time
// replaces the old one in calendars that support updates.
export function reminder(login, time, host) {
  check(/^([01]\d|2[0-3]):[0-5]\d$/.test(time), "Escolha um horário");
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ACaí//Treino//PT",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    "UID:daily-" + login + "@coderats",
    "SEQUENCE:" + Math.floor(Date.now() / 60000),
    "DTSTAMP:" + stamp,
    "DTSTART:" + day().replaceAll("-", "") + "T" + time.replace(":", "") + "00",
    "DURATION:PT15M",
    "RRULE:FREQ=DAILY",
    "SUMMARY:ACaí · Hora do balão",
    "URL:http://" + host,
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    "DESCRIPTION:O Pingo te chama pro treino de hoje!",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
