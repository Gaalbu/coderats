import { shift } from "./dates.js";
import { esc, avatar, badge } from "./views.js";
import { rat, balloon, cheese } from "./art.js";
import { family } from "./classify.js";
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
export function teamForm(me, edit) {
  return `<form id="team"><input type="hidden" name="mode" value="${edit ? "edit" : "create"}"><label>Nome da equipe<input name="name" value="${edit ? esc(me.team) : ""}" maxlength="40" required placeholder="Ex.: Ratos do Segfault"></label><label class="upload"><input type="file" accept="image/*" id="teamPhoto"><img hidden alt="Foto da equipe"><span>Escolher foto da equipe</span></label>${edit && me.badge ? '<label class="remove"><input type="checkbox" name="remove"> Remover foto</label>' : ""}<p class="hint">Nome e foto aparecem pra todo mundo</p><button class="primary">${edit ? "Salvar equipe" : "Criar equipe"}</button></form>`;
}
export function share(me, team, link) {
  const message =
    me.name +
    (team ? " chamou você pra equipe " + me.team : " quer treinar com você") +
    " no CodeRats! " +
    link;
  return `<div class="invite">${team ? badge(me) : avatar(me)}<h2>${esc(team ? me.team : me.name)}</h2><p>${team ? "Falta você no trio!" : "Bora treinar junto?"}</p></div><p class="hint">Vale por 7 dias, na mesma rede · Mande só pra quem você conhece</p><input readonly id="shareUrl" value="${esc(link)}"><a class="primary" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(message)}">Mandar no WhatsApp ↗</a><button class="center" data-do="copy">Copiar link</button>`;
}
const milestones = {
  3: "Aqueceu!",
  7: "Semana inteira, que fase!",
  14: "Duas semanas sem dar TLE!",
  30: "Um mês! Isso é maratona de verdade",
  50: "Meia centena, respeito!",
  100: "Três dígitos! Que rato é esse?",
  200: "O juiz já te conhece pelo nome",
  365: "Um ano! Pode emoldurar o teclado",
};
// First solution of the day gets the full scene. Extra ones only get a toast.
export function party({ category, count, xp, rank, debut }) {
  const big = !debut && milestones[count];
  return `<div class="reward ${big ? "milestone" : ""}"><div class="lift">${(big
    ? ["graph", "text", family(category), "dp", "code"]
    : [family(category)]
  )
    .map(balloon)
    .join("")}</div>
 ${debut ? "<h2>Primeiro balão!</h2>" : `<h2><b>${count}</b>${count === 1 ? "dia" : "dias seguidos"}</h2>${big ? `<p>${big}</p>` : ""}`}
 <div class="stage">${rat}${cheese}</div><p><b class="xpCount">${xp}</b> XP · ${rank}º no ranking</p></div>
 <button class="primary" data-do="close">${debut ? "Até amanhã!" : "Continuar"}</button>`;
}
export function invitation(sender, team) {
  return `<div class="invite">${avatar(sender)}<small>@${sender.login}</small><h2>${esc(sender.name)}</h2><p>${team ? "chamou você pra equipe <b>" + esc(sender.team) + "</b>" : "quer treinar com você!"}</p>${team ? badge(sender) : rat}</div><button class="primary" data-do="acceptLink">Aceitar convite</button><button class="center" data-do="declineLink">Agora não</button>`;
}
