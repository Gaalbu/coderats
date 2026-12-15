import { shift } from "./dates.js";
import { esc, avatar, badge } from "./views.js";
import { rat } from "./art.js";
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
  return `<form id="feedback"><label>Assunto<select name="kind"><option>Bug</option><option>Ideia</option><option>Outro</option></select></label><label>Mensagem<textarea required maxlength="1200" name="message" placeholder="O que aconteceu? Em qual tela?"></textarea></label><p class="hint">Só o administrador vê seu relato e seu usuário. Não envie senhas ou código privado.</p><button class="primary">Enviar feedback</button></form><a class="center" target="_blank" rel="noopener noreferrer" href="https://github.com/Gaalbu/coderats">☆ Dar uma estrela no GitHub ↗</a>`;
}
export function teamForm(me, edit) {
  return `<form id="team"><input type="hidden" name="mode" value="${edit ? "edit" : "create"}"><label>Nome da equipe<input name="name" value="${edit ? esc(me.team) : ""}" maxlength="40" required placeholder="Nome do seu trio"></label><label class="upload"><input type="file" accept="image/*" id="teamPhoto"><img hidden alt="Foto da equipe"><span>Escolher foto da equipe</span></label>${edit && me.badge ? '<label class="remove"><input type="checkbox" name="remove"> Remover foto</label>' : ""}<p class="hint">Nome e foto aparecem no ranking público.</p><button class="primary">${edit ? "Salvar equipe" : "Criar equipe"}</button></form>`;
}
export function share(me, team, link) {
  const message =
    me.name +
    (team ? " convidou você para a equipe " + me.team : " quer ser seu amigo") +
    " no CodeRats! " +
    link;
  return `<div class="invite">${team ? badge(me) : avatar(me)}<h2>${esc(team ? me.team : me.name)}</h2><p>${team ? "Vamos treinar em equipe?" : "Vamos treinar juntos?"}</p></div><p class="hint">Link válido por 7 dias. Use na mesma rede. Quem receber o link poderá aceitar o convite.</p><input readonly id="shareUrl" value="${esc(link)}"><a class="primary" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(message)}">Compartilhar pelo WhatsApp ↗</a><button class="center" data-do="copy">Copiar link</button>`;
}
export function invitation(sender, team) {
  return `<div class="invite">${avatar(sender)}<small>@${sender.login}</small><h2>${esc(sender.name)}</h2><p>${team ? "convidou você para a equipe <b>" + esc(sender.team) + "</b>" : "quer ser seu amigo no CodeRats."}</p>${team ? badge(sender) : rat}</div><button class="primary" data-do="acceptLink">Aceitar convite</button><button class="center" data-do="declineLink">Agora não</button>`;
}
