import { rat } from "./art.js";
import { categories } from "./classify.js";
export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (n) => '<i data-lucide="' + n + '"></i>';
export function auth(create) {
  return `<header><button disabled>${icon("square-terminal")}CodeRats</button></header>
 <div class="welcome"><div><small>PROGRAMAÇÃO COMPETITIVA</small><h1>Um problema<br>por dia.</h1></div>${rat}</div>
 <div class="switch"><button class="${create ? "active" : ""}" data-do="register">Criar conta</button><button class="${create ? "" : "active"}" data-do="login">Entrar</button></div>
 <form id="${create ? "register" : "login"}">
 ${create ? '<label>Nome no ranking<input name="name" maxlength="24" autocomplete="name" required placeholder="Como você quer aparecer?"></label>' : ""}
 <label>Usuário<input required name="login" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" minlength="3" placeholder="seu_usuario"></label>
 <label>Senha<input required name="password" type="password" autocomplete="${create ? "new" : "current"}-password" minlength="8" maxlength="128" placeholder="Pelo menos 8 caracteres"></label>
 ${create ? '<p class="hint">Seu nome, perfil, categorias e desempenho ficam visíveis no ranking. Os comprovantes são privados. O admin vê acessos, aberturas de problemas e erros.</p>' : ""}
 <button class="primary">${create ? "Criar conta e entrar" : "Entrar"}</button></form>`;
}
export function avatar(a) {
  return `<span class="avatar">${rat}${a.avatar ? `<img alt="" referrerpolicy="no-referrer" src="${esc(a.avatar)}">` : ""}</span>`;
}
export const xp = (n) => (n * 10).toLocaleString("pt-BR") + " XP";
const fire = (n) =>
  `<span class="fire">${icon("flame")}${n} ${n === 1 ? "dia" : "dias"}</span>`;
export const badge = (a) =>
  a.badge
    ? `<img class="badge" src="/api/badge/${a.teamId}" alt="">`
    : `<span class="art badge">${icon("users")}</span>`;
export function person(a, rank = "") {
  return `<button class="line player ${a.me ? "mine" : ""}" data-do="person" data-login="${a.login}">${rank ? `<b>${rank}º</b>` : ""}${avatar(a)}<span>${esc(a.name)}${a.me ? " · você" : ""}<em>@${a.login}${a.team ? " · " + esc(a.team) : ""}</em>${fire(a.streak)}</span><b class="points">${xp(a.all)}<em>Rating ${a.rating}</em>${rank ? `<em>${a.days} d · ${a.total} feitos</em>` : ""}</b></button>`;
}
export function teamList(people) {
  const groups = new Map();
  for (const a of people.filter((a) => a.team)) {
    if (!groups.has(a.teamId))
      groups.set(a.teamId, { a, members: [], total: 0, days: 0, all: 0 });
    const t = groups.get(a.teamId);
    t.members.push(a);
    t.total += a.total;
    t.days += a.days;
    t.all += a.all;
  }
  return (
    [...groups.values()]
      .sort((a, b) => b.days - a.days || b.total - a.total)
      .map(
        ({ a, members, total, days, all }, i) =>
          `<button data-do="roster" data-id="${a.teamId}" class="line player"><b>${i + 1}º</b>${badge(a)}<span>${esc(a.team)}<em>${members.map((m) => esc(m.name) + " @" + m.login).join(" · ")}</em></span><b class="points">${xp(all)}<em>${members.length} / 3</em><em>${days} d · ${total} feitos</em></b></button>`,
      )
      .join("") || "<p>Nenhuma equipe criada.</p>"
  );
}
export function community(u, section, filter) {
  const people = u.board,
    me = people.find((a) => a.me);
  const pending = people.filter((a) => a.relation === "received");
  const tabs = [
    "Geral",
    "Amigos" + (pending.length ? " (" + pending.length + ")" : ""),
    "Equipe",
  ];
  let body = "";
  if (section === 0)
    body = `<div class="rankfilter"><select id="groupBy" aria-label="Agrupar ranking"><option>Pessoas</option><option ${filter.team ? "selected" : ""}>Equipes</option></select><select id="range" aria-label="Período">${["Dia", "Semana", "Mês", "Ano", "Tudo", "Intervalo"].map((t) => `<option ${filter.mode === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
 ${filter.mode === "Tudo" ? "" : `<form id="dates" class="rankfilter"><input required type="date" aria-label="Data de referência" name="anchor" max="${u.today}" value="${filter.anchor}">${filter.mode === "Intervalo" ? `<input required type="date" aria-label="Até" name="end" max="${u.today}" value="${filter.end}">` : ""}<button>Ver</button></form>`}
 <div class="heading"><small>${filter.label}</small><button data-do="refresh">Atualizar</button></div>
 <p class="hint">${filter.team ? "Somamos os dias ativos dos integrantes atuais, inclusive antes da entrada." : "Ordem por dias ativos."} O total de soluções desempata. XP total e sequência independem do período.</p>
 <input id="search" type="search" placeholder="Buscar pessoa ou equipe" aria-label="Buscar no ranking">${filter.team ? teamList(people) : people.map((a, i) => person(a, i + 1)).join("")}<p hidden id="empty">Nenhum resultado.</p>`;
  if (section === 1) {
    const list = (title, data) =>
      data.length
        ? `<h2>${title}</h2>${data.map((a) => person(a)).join("")}`
        : "";
    body =
      list("Pedidos recebidos", pending) +
      list(
        "Meus amigos",
        people.filter((a) => a.relation === "friends"),
      ) +
      list(
        "Pedidos enviados",
        people.filter((a) => a.relation === "sent"),
      );
    body =
      '<button data-do="shareFriend" class="external space">Convidar amigo</button>' +
      body;
    body +=
      '<p>Abra um perfil no ranking geral para enviar um pedido de amizade.</p><button class="external" data-do="section" data-i="0">Encontrar pessoas</button>';
  }
  if (section === 2) {
    const members = people.filter((a) => a.teammate);
    body = u.group
      ? `<section class="card"><div class="row">${badge(me)}<h2>${esc(me.team)}</h2></div><small>CÓDIGO · ${u.group}</small>${members.length < 3 ? '<button class="primary" data-do="shareTeam">Convidar para a equipe</button>' : "<p>Equipe completa</p>"}${me.captain ? '<button class="center" data-do="editTeam">Editar nome e foto</button>' : ""}</section><div class="heading"><h2>Integrantes</h2><b>${members.length} / 3</b></div>${members.map((a) => person(a)).join("")}<button class="center" data-do="leave">Sair da equipe</button>`
      : `<section class="card"><div class="art">${icon("users")}</div><h2>Monte seu trio</h2><p>Treine com até dois colegas. Sua posição no ranking geral continua individual.</p><button data-do="create" class="primary">Criar equipe</button></section><form id="join"><label>Código de convite<input required name="code" maxlength="8" placeholder="Código de 8 caracteres"></label><button class="external">Entrar na equipe</button></form>`;
  }
  return `<h1>Ranking</h1><div class="switch">${tabs.map((t, i) => `<button data-do="section" data-i="${i}" class="${i === section ? "active" : ""}">${t}</button>`).join("")}</div>${body}`;
}
export const cfUrl = (a) =>
  "https://codeforces.com/profile/" + encodeURIComponent(a.handle);
export function identity(a) {
  return `<div class="row identity">${avatar(a)}<div><h3>${esc(a.name)}</h3>@${a.login}${a.team ? " · " + esc(a.team) : ""}<em>${xp(a.all)} no total</em></div></div>
 ${a.handle ? `<a class="cf" href="${cfUrl(a)}" target="_blank" rel="noopener noreferrer">codeforces.com/profile/${esc(a.handle)} ${icon("arrow-up-right")}</a>` : ""}
 <div class="stats"><div>${fire(a.streak)}<em>Sequência</em></div><div><b>${a.all}</b>Problemas</div><div><b>${a.rating}</b>Rating de treino</div></div>
 <small>CATEGORIA MAIS PRATICADA</small><h3>${esc(a.categories[0]?.[0] || "Sem treinos")}</h3>
 <div class="tags">${a.categories.map(([name, n]) => `<span>${esc(name)} · ${n}</span>`).join("")}</div>`;
}
export function publicProfile(a) {
  const act = (action, label, style = "primary") =>
    `<button class="${style}" data-do="friend" data-login="${a.login}" data-action="${action}">${label}</button>`;
  return (
    identity(a) +
    (a.me
      ? ""
      : a.relation === "friends"
        ? act("remove", "Remover amizade", "center")
        : a.relation === "sent"
          ? act("remove", "Cancelar pedido", "external")
          : a.relation === "received"
            ? act("accept", "Aceitar amizade") +
              act("remove", "Recusar", "center")
            : act("request", "Adicionar aos amigos"))
  );
}
export const options = (selected) =>
  categories
    .map((c) => `<option ${selected === c ? "selected" : ""}>${c}</option>`)
    .join("");
export function proofForm(q, linked) {
  return `<form id="log"><label>Exercício<input name="title" maxlength="220" required ${q ? 'readonly value="' + esc(q.title) + '"' : 'placeholder="URL, código ou nome do problema"'}></label>
 ${!q && linked ? '<button type="button" data-do="recent" class="external">Aceites recentes do Codeforces</button><div id="matches"></div>' : ""}
 <p id="match" class="hint"></p>
 <label>Categoria principal<select required name="category"><option value="">Selecione uma categoria</option>${options()}</select></label>
 <p class="hint">Fotografe o código ou envie um print do Accepted. Só você vê a imagem.</p>
 <div class="captures">${["Tirar foto", "Galeria"].map((name, i) => `<label class="upload"><input id="${i ? "file" : "camera"}" type="file" accept="image/*" ${i ? "" : 'capture="environment"'}><span>${icon(i ? "image-plus" : "camera")} ${name}</span></label>`).join("")}</div>
 <img hidden alt="Comprovante"><button disabled class="primary">Concluir treino · +10 XP</button></form>`;
}
