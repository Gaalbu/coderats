// The wall of "Turma": what friends and teammates solved in the last days.
import { balloon, cheese, rat } from "./art.js";
import { family } from "./classify.js";
import { shift } from "./dates.js";
import { milestones } from "./extras.js";
import { icon } from "./icons.js";
import { plural } from "./text.js";
import { avatar, burning, esc, honor } from "./views.js";
const week = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];
// After midnight a friend may already be playing the next day.
const dayName = (date, today) =>
  date >= today
    ? "Hoje"
    : date === shift(today, -1)
      ? "Ontem"
      : week[new Date(date + "T12:00Z").getUTCDay()];
const and = new Intl.ListFormat("pt-BR");
// "Bia", "Bia e Caio", "Bia, Caio e mais 2".
export const crew = (names) =>
  and.format(
    names.length > 3
      ? [...names.slice(0, 2), "mais " + (names.length - 2)]
      : names,
  );
// Friends and teammates: without any of them there is no wall.
export const crowd = (u) =>
  u.board.some((a) => !a.me && (a.teammate || a.relation === "friends"));
// "Codeforces 4A · Watermelon" shows the name first. What was typed by hand is
// only a name, and may have come without it.
function solution([title, category]) {
  const [code, ...rest] = title.split(" · "),
    name = rest.join(" · ") || code || "Um problema",
    about = [rest.length && code, category].filter(Boolean).join(" · ");
  return `<li>${balloon(family(category))}<span>${esc(name)}<em>${esc(about)}</em></span></li>`;
}
function effort({ streak, first }) {
  if (first) return `<em class="fire">Primeiro balão!</em>`;
  if (milestones[streak])
    return `<em class="fire">${burning()}${streak} dias seguidos!</em>`;
  return streak ? `<em>${burning()}${plural(streak, "dia", "dias")}</em>` : "";
}
export const cheerText = (n) => n || "Boa!";
const cheer = (c, a) =>
  `<button class="cheer" data-do="cheer" data-login="${a.login}" data-date="${c.date}" aria-pressed="${c.cheered}" aria-label="Mandar queijo pra ${esc(a.name)}">${cheese}<b>${cheerText(c.cheers)}</b></button>`;
const card = (c, a) =>
  `<section class="post"><button class="author" data-do="person" data-login="${a.login}">${avatar(a)}<span><b>${esc(a.name)}${a.me ? " · você" : ""}</b>${honor(a.titleBadge)}${effort(c)}</span></button>${a.me ? "" : cheer(c, a)}<ul>${c.team ? `<li>${icon("users")}<span>Entrou na equipe<em>${esc(c.team)}</em></span></li>` : ""}${c.done.map(solution).join("")}${c.more ? `<li><em>e mais ${c.more}</em></li>` : ""}${c.by?.length ? `<li>${cheese}<span>${esc(crew(c.by))}</span></li>` : ""}</ul></section>`;
export function wall(u) {
  const people = new Map(u.board.map((a) => [a.login, a]));
  // The copy kept on the device may be older than some of these people.
  const cards = (u.wall || []).filter((c) => people.has(c.login));
  if (!cards.length)
    return `<div class="empty">${rat}<h2>Tudo quieto por aqui</h2></div><button data-do="quick" class="primary">Puxar a fila!</button>`;
  let last;
  return cards
    .map((c) => {
      const name = dayName(c.date, u.today),
        title = name === last ? "" : `<h2>${name}</h2>`;
      last = name;
      return title + card(c, people.get(c.login));
    })
    .join("");
}
