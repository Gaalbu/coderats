import { shift } from "./dates.js";
import { esc, avatar, badge, honor } from "./views.js";
import { rat, balloon, cheese } from "./art.js";
import { family } from "./classify.js";
import { icon } from "./icons.js";
import { tierOf, tiers } from "./training.js";
export const filter = { mode: "Mês", team: false, anchor: "", end: "" };
export function bounds(today) {
  const { mode, anchor, end } = filter;
  const d = anchor || today;
  let from = d,
    to = d;
  if (mode === "Mês") {
    from = d.slice(0, 7) + "-01";
    to = shift(shift(from, 31).slice(0, 7) + "-01", -1);
  }
  if (mode === "Semana") {
    from = shift(d, -((new Date(d + "T12:00Z").getUTCDay() + 6) % 7));
    to = shift(from, 6);
  }
  if (mode === "Ano") {
    from = d.slice(0, 4) + "-01-01";
    to = d.slice(0, 4) + "-12-31";
  }
  if (mode === "Tudo") {
    from = "0001-01-01";
    to = today;
  }
  if (mode === "Intervalo") to = end || today;
  if (to > today) to = today;
  const fmt = (s) => s.split("-").reverse().join("/");
  return {
    from,
    to,
    anchor: d,
    end: end || today,
    label:
      mode === "Tudo"
        ? "Todo o histórico"
        : fmt(from) + (from === to ? "" : " – " + fmt(to)),
  };
}
export function feedback() {
  return `<form id="feedback"><label>Assunto<select name="kind"><option>Bug</option><option>Ideia</option><option>Outro</option></select></label><label>Mensagem<textarea required maxlength="1200" name="message" placeholder="O que aconteceu? Em qual tela?"></textarea></label><p class="hint">Só o admin lê · Não mande senhas</p><button class="primary">Enviar feedback</button></form><a class="center" target="_blank" rel="noopener noreferrer" href="https://github.com/Gaalbu/coderats">☆ Dar uma estrela no GitHub ↗</a>`;
}
export function teamForm(me, edit, others = []) {
  const people = others
    .map(
      (a) =>
        `<div class="member">${avatar(a)}<b>${esc(a.name)}</b><button data-do="transfer" data-login="${a.login}">Passar liderança</button><button class="danger" data-do="kick" data-login="${a.login}">Remover</button></div>`,
    )
    .join("");
  return (
    (people && `<section class="members">${people}</section>`) +
    `<form id="team"><input type="hidden" name="mode" value="${edit ? "edit" : "create"}"><label>Nome da equipe<input name="name" value="${edit ? esc(me.team) : ""}" maxlength="40" required placeholder="Ex.: Trio do Segfault"></label><label class="upload"><input type="file" accept="image/*" id="teamPhoto"><img hidden alt="Foto da equipe"><span>Escolher foto da equipe</span></label>${edit && me.badge ? '<label class="remove"><input type="checkbox" name="remove"> Remover foto</label>' : ""}<p class="hint">Nome e foto aparecem pra todo mundo</p><button class="primary">${edit ? "Salvar equipe" : "Criar equipe"}</button></form>`
  );
}
// Both ask twice: the safe answer is always one tap away.
export function confirmMember(a, kick) {
  const back =
    '<button class="' +
    (kick ? "primary" : "center") +
    '" data-do="editTeam">Deixa pra lá</button>';
  return (
    `<div class="invite">${avatar(a)}<h2>${esc(a.name)}</h2></div>` +
    (kick
      ? `<p>Os treinos continuam com a pessoa, mas saem da soma da equipe</p><p>O código da equipe muda e os convites antigos param de valer</p><button class="external danger" data-do="kickNow" data-login="${a.login}">Sim, remover da equipe</button>${back}`
      : `<p>Só quem lidera edita a equipe e remove pessoas</p><p>Você continua no trio, mas só volta a liderar se a pessoa passar de volta</p><button class="primary" data-do="transferNow" data-login="${a.login}">Sim, passar a liderança</button>${back}`)
  );
}
export function star() {
  return `<div class="invite starry">${rat}<p>Uma estrela ajuda a galera a descobrir o ACaí. O Pingo agradece!</p></div><a class="primary" target="_blank" rel="noopener noreferrer" href="https://github.com/Gaalbu/coderats">${icon("star")} Dar uma estrela no GitHub</a><button class="center" data-do="close">Agora não</button>`;
}
const times = [
  ["07:00", "Cedinho"],
  ["12:00", "No almoço"],
  ["18:00", "Fim da tarde"],
  ["21:00", "De noite"],
];
// In the Android app this becomes a real notification. In the browser it is a
// calendar file.
export function alarm(first, native, current, late) {
  const listed = times.some(([t]) => t === current);
  const custom = current && !listed;
  const chosen = listed ? current : custom ? "" : "18:00";
  return `<form id="alarm">
 <div class="times" role="radiogroup" aria-label="Horário">${times.map(([t, name]) => `<label><input type="radio" name="time" value="${t}" ${t === chosen ? "checked" : ""}><span><b>${t}</b>${name}</span></label>`).join("")}<label class="other"><input type="radio" name="time" value="" ${custom ? "checked" : ""}><span>Outro horário</span></label></div>
 <label id="customTime" ${custom ? "" : "hidden"}>Seu horário<input type="time" name="custom" value="${custom ? current : "19:00"}"></label>
 <button class="primary">${current ? "Salvar horário" : "Quero o lembrete!"}</button>${current && late ? '<button type="button" class="center" data-do="alarmExact">Chegar na hora exata</button>' : ""}${current ? '<button type="button" class="center" data-do="alarmOff">Desligar lembrete</button>' : ""}${first ? '<button type="button" class="center" data-do="close">Agora não</button>' : ""}</form>`;
}
export function share(me, team, link) {
  const message =
    me.name +
    (team ? " chamou você pra equipe " + me.team : " quer treinar com você") +
    " no ACaí! " +
    link;
  return `<div class="invite">${team ? badge(me) : avatar(me)}<h2>${esc(team ? me.team : me.name)}</h2><p>${team ? "Falta você no trio!" : "Bora treinar junto?"}</p></div><p class="hint">Vale por 7 dias</p><input readonly id="shareUrl" value="${esc(link)}"><a class="primary" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(message)}">Mandar no WhatsApp ↗</a><button class="center" data-do="copy">Copiar link</button>`;
}
export const milestones = {
  3: "Aqueceu!",
  7: "Semana inteira, que fase!",
  14: "Duas semanas sem dar TLE!",
  30: "Um mês! Isso é maratona de verdade",
  50: "Meia centena, respeito!",
  100: "Três dígitos! O Pingo tá de festa!",
  200: "O juiz já te conhece pelo nome",
  365: "Um ano! Pode emoldurar o teclado",
};
// The rarest of the achievements that came together, and what to call it.
function rarest(names) {
  const [best] = names.toSorted((a, b) => tierOf(b) - tierOf(a)),
    tier = tierOf(best);
  return {
    best,
    tier,
    label: tier
      ? `Conquista ${tiers[tier].slice(0, -1).toLowerCase()}!`
      : "Conquista nova!",
  };
}
function medal(names, offer) {
  const { best, tier } = rarest(names),
    others = names.filter((name) => name !== best);
  return `<div class="medal t${tier}">${honor(best)}</div>${others.length ? `<em>e também ${others.join(", ")}</em>` : ""}${offer ? `<button class="center" data-do="wear" data-title="${best}">Usar como título</button>` : ""}`;
}
// For an achievement that came after the first solution of the day.
export const prize = (names) =>
  `<div class="reward"><div class="stage">${rat}${cheese}</div><h2>${rarest(names).label}</h2>${medal(names, true)}</div><button class="primary" data-do="close">Continuar</button>`;
// First solution of the day gets the full scene. Extra ones only get a toast.
export function party({ category, count, xp, rank, debut, points, ask, won }) {
  const big = !debut && milestones[count];
  return `<div class="reward ${big ? "milestone" : ""}"><div class="lift">${(big
    ? ["graph", "text", family(category), "dp", "code"]
    : [family(category)]
  )
    .map(balloon)
    .join("")}</div>
 ${debut ? "<h2>Primeiro balão!</h2>" : `<h2><b>${count}</b>${count === 1 ? "dia" : "dias seguidos"}</h2>${big ? `<p>${big}</p>` : ""}`}
 <div class="stage">${rat}${cheese}</div><p><b class="xpCount">${xp}</b> XP · ${rank}º no ranking${points ? `<br>Rating +${points}` : ""}</p>${won.length ? `<div class="unlocked"><b>${rarest(won).label}</b>${medal(won, !debut)}</div>` : ""}</div>${ask}
 <button class="primary" data-do="close">${debut ? "Até amanhã!" : "Continuar"}</button>`;
}
export function invitation(sender, team) {
  return `<div class="invite">${avatar(sender)}<small>@${sender.login}</small><h2>${esc(sender.name)}</h2><p>${team ? "chamou você pra equipe <b>" + esc(sender.team) + "</b>" : "quer treinar com você!"}</p>${team ? badge(sender) : rat}</div><button class="primary" data-do="acceptLink">Aceitar convite</button><button class="center" data-do="declineLink">Agora não</button>`;
}
