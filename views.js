import { methods, distance, places, tierOf, PHOTO_XP } from "./training.js";
import { rat, portrait, balloon, logo } from "./art.js";
import { categories, family, parents } from "./classify.js";
import { ask } from "./help.js";
import { icon } from "./icons.js";
import { plural } from "./text.js";
export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const menuItem = (action, label, svg) =>
  `<button class="menuItem" data-do="${action}">${icon(svg)}<span>${label}</span>${icon("chevron-right")}</button>`;
// A row on "Hoje" that opens something with news in it.
export const doorway = (action, svg, title, ...lines) =>
  `<button class="doorway" data-do="${action}">${icon(svg)}<span><b>${title}</b>${lines
    .filter(Boolean)
    .map((line) => `<em>${line}</em>`)
    .join("")}</span>${icon("chevron-right")}</button>`;
export function passwordField(create, name = "password", label = "Senha") {
  const rule = create
    ? `pattern="(?=.*\\p{Lu})(?=.*[^\\p{L}\\p{N}\\s]).{6,}" title="Use 6 ou mais caracteres, com uma maiúscula e um símbolo" placeholder="6 ou mais, com maiúscula e símbolo"`
    : 'placeholder="Sua senha"';
  return `<label>${label}<input required name="${name}" type="password" autocomplete="${create ? "new" : "current"}-password" maxlength="128" ${rule}></label>`;
}
export function auth(create) {
  return `<header><button disabled>${logo}ACaí</button></header>
 <div class="welcome"><div><h1>Um problema<br>por dia!</h1><div class="bunch">${["math", "text", "graph"].map(balloon).join("")}</div></div>${rat}</div>
 <div class="switch"><button class="${create ? "active" : ""}" data-do="register">Criar conta</button><button class="${create ? "" : "active"}" data-do="login">Entrar</button></div>
 <form id="${create ? "register" : "login"}">
 ${create ? '<label>Nome no ranking<input name="name" maxlength="24" autocomplete="name" required placeholder="Como te chamam na maratona?"></label>' : ""}
 <label>Usuário<input required name="login" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" minlength="3" placeholder="seu_usuario"></label>
 ${passwordField(create)}
 ${create ? '<p class="hint">Suas fotos ficam privadas ' + ask("privacy") + "</p>" : ""}
 <button class="primary">${create ? "Criar conta" : "Entrar"}</button>${create ? "" : '<button type="button" class="center" data-do="forgot">Esqueci a senha</button>'}</form>
 ${create ? '<div class="legal"><a href="/privacidade">Privacidade</a></div>' : ""}`;
}
export function avatar(a) {
  return `<span class="avatar">${portrait}${a.avatar ? `<img alt="" referrerpolicy="no-referrer" src="${esc(a.avatar)}">` : ""}</span>`;
}
export const xp = (n) => n.toLocaleString("pt-BR") + " XP";
const moods = {
  lit: "",
  ice: "sequência congelada",
  out: "falta o de hoje",
};
export const burning = (mood = "lit") =>
  `<i class="flame ${mood}" ${moods[mood] ? `role="img" aria-label="${moods[mood]}" title="${moods[mood]}"` : ""}>${icon("flame")}${mood === "ice" ? icon("snowflake") : ""}</i>`;
const fire = (a) =>
  `<span class="fire ${a.flame || "lit"}">${burning(a.flame)}${plural(a.streak, "dia", "dias")}</span>`;
export const badge = (a) =>
  a.badge
    ? `<img class="badge" src="/api/badge/${a.teamId}?v=${a.badge}" alt="">`
    : `<span class="art badge">${icon("users")}</span>`;
// The title somebody chose. The rarer it is, the more it shines.
export function honor(name) {
  if (!name) return "";
  const tier = tierOf(name);
  return `<em class="honor t${tier}">${tier === 3 ? icon("crown") : ""}${esc(name)}</em>`;
}
// What the ranking counts, for a person or a team.
const effort = ({ days, total }) =>
  `<b class="points">${plural(days, "dia", "dias")}<em>${plural(total, "feito", "feitos")}</em></b>`;
// With a rank the row shows the period. Without it, the person as a whole.
export function person(a, rank) {
  const sub = esc(a.team || "@" + a.login);
  return `<button class="line player ${a.me ? "mine" : ""}" data-do="person" data-login="${a.login}" data-search="${esc("@" + a.login + " " + a.name + " " + (a.team || ""))}">${rank ? `<b>${rank}º</b>` : ""}${avatar(a)}<span>${esc(a.name)}${a.me ? " · você" : ""}<em>${rank && a.streak ? `${burning(a.flame)}${a.streak} · ` : ""}${sub}</em>${honor(a.titleBadge)}</span>${rank ? effort(a) : `<b class="points">${xp(a.xp)}${fire(a)}</b>`}</button>`;
}
function groupsOf(people) {
  const groups = new Map();
  for (const a of people.filter((a) => a.team)) {
    if (!groups.has(a.teamId))
      groups.set(a.teamId, { a, members: [], total: 0, days: 0 });
    const t = groups.get(a.teamId);
    t.members.push(a);
    t.total += a.total;
    t.days += a.days;
  }
  return [...groups.values()].sort(
    (a, b) => b.days - a.days || b.total - a.total,
  );
}
function teamList(groups) {
  const at = places(groups);
  return (
    groups
      .map(
        ({ a, members, total, days }, i) =>
          `<button data-do="roster" data-search="${esc(members.map((m) => m.login + " " + m.name + " " + m.team).join(" "))}" data-id="${a.teamId}" class="line player ${members.some((m) => m.me) ? "mine" : ""}"><b>${at[i]}º</b>${badge(a)}<span>${esc(a.team)}<em>${members.length} / 3 integrantes</em></span>${effort({ days, total })}</button>`,
      )
      .join("") || "<p>Nenhum trio ainda, bora criar o primeiro?</p>"
  );
}
// The title of "Turma" and its tabs, by the number of each one.
export function classHead(u, section) {
  const pending = u.board.filter((a) => a.relation === "received").length;
  const tabs = [
    [3, "Mural"],
    [1, "Amigos" + (pending ? ` (${pending})` : "")],
    [2, "Equipe"],
  ];
  return `<div class="pageHead"><h1>Turma</h1>${section === 3 ? ask("wall") : ""}</div><div class="switch">${tabs.map(([i, name]) => `<button data-do="section" data-i="${i}" class="${i === section ? "active" : ""}">${name}</button>`).join("")}</div>`;
}
// With fewer people than this, all of them are already on the screen.
const CROWD = 12;
export function community(u, section, filter) {
  const people = u.board,
    me = people.find((a) => a.me);
  const rows = filter.team ? groupsOf(people) : people;
  const at = places(rows),
    index = rows.findIndex((r) =>
      filter.team ? r.members.some((m) => m.me) : r.me,
    );
  // In a period that is over there is nobody left to catch.
  const chase = () =>
    filter.to < u.today ? "nesse período" : distance(rows, index);
  let body = "";
  if (section === 0)
    body = `<div class="rankfilter"><select id="groupBy" aria-label="Agrupar ranking"><option>Pessoas</option><option ${filter.team ? "selected" : ""}>Equipes</option></select><select id="range" aria-label="Período">${["Dia", "Semana", "Mês", "Ano", "Tudo", "Intervalo"].map((t) => `<option ${filter.mode === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
 <div class="periodBar">${filter.mode === "Tudo" ? "<span>Todo o histórico</span>" : `<button data-do="dates">${icon("calendar-days")}${filter.label}</button>`}<button aria-label="Atualizar" data-do="refresh">${icon("refresh-cw")}</button></div>
 ${index < 0 ? "" : `<div class="place"><b>${at[index]}º</b><span>${chase()}</span></div>`}
 ${rows.length > CROWD ? '<input id="search" type="search" placeholder="Buscar pessoa ou equipe" aria-label="Buscar no ranking">' : ""}${filter.team ? teamList(rows) : rows.map((a, i) => person(a, at[i])).join("")}<p hidden id="empty">Ninguém por aqui com esse nome</p>`;
  // With nobody yet, the wall has the same to say as the list of friends.
  if (section === 1 || section === 3) {
    const list = (title, data) =>
      data.length
        ? `<h2>${title}</h2>${data.map((a) => person(a)).join("")}`
        : "";
    body =
      list(
        "Querem treinar com você",
        people.filter((a) => a.relation === "received"),
      ) +
      list(
        "Sua galera",
        people.filter((a) => a.relation === "friends"),
      ) +
      list(
        "Esperando resposta",
        people.filter((a) => a.relation === "sent"),
      );
    body =
      (body || `<div class="empty">${rat}<h2>Cadê a galera?</h2></div>`) +
      '<button data-do="shareFriend" class="primary">Convidar amigo</button><button class="center" data-do="section" data-i="0">Achar gente no ranking</button>';
  }
  if (section === 2) {
    const members = people.filter((a) => a.teammate);
    body = u.group
      ? `<section class="card"><div class="row">${badge(me)}<h2>${esc(me.team)}</h2></div>${slots(members, "shareTeam")}${members.length < 3 ? `<button class="primary" data-do="shareTeam">Convidar</button><p class="hint code">Código · ${u.group}</p>` : ""}${me.captain ? '<button class="center" data-do="editTeam">Gerenciar equipe</button>' : ""}</section><details><summary>Ponto fraco do trio</summary>${preparation(members)}</details><button class="center" data-do="leave">Sair da equipe</button>`
      : `<section class="card"><h2>Monte seu trio!</h2>${slots([me], "create")}<button data-do="create" class="primary">Criar equipe</button></section><form id="join"><label>Código de convite<input required name="code" maxlength="8" placeholder="Código de 8 caracteres"></label><button class="external">Entrar na equipe</button></form>`;
  }
  if (!section)
    return `<div class="pageHead"><h1>Ranking</h1><button aria-label="Como funciona" data-do="rankingInfo">${icon("info")}</button></div>${body}`;
  return classHead(u, section) + body;
}
const slots = (members, invite) =>
  `<div class="slots">${[0, 1, 2]
    .map((i) => {
      const a = members[i];
      return a
        ? `<button data-do="person" data-login="${a.login}">${avatar(a)}<span>${a.me ? "Você" : esc(a.name)}${a.captain && members.length > 1 ? ` ${icon("crown")}` : ""}</span>${fire(a)}</button>`
        : `<button data-do="${invite}" aria-label="Chamar colega"><span class="free">${icon("plus")}</span></button>`;
    })
    .join("")}</div>`;
function preparation(members) {
  const topics = [
    ...new Set([
      "Grafos",
      "Matemática",
      "Strings",
      "Programação dinâmica",
      ...members.flatMap((a) => a.categories.map(([k]) => k)),
    ]),
  ];
  const rows = topics.map((k) => [
    k,
    members.map((a) => a.categories.find(([t]) => t === k)?.[1] || 0),
  ]);
  rows.sort(
    (a, b) => a[1].reduce((x, y) => x + y) - b[1].reduce((x, y) => x + y),
  );
  return `<p class="hint">Bora de ${esc(rows[0][0])}?</p><div class="scroll report"><table><thead><tr><th>Categoria</th>${members.map((a) => `<th>@${a.login}</th>`).join("")}</tr></thead><tbody>${rows.map(([k, ns]) => `<tr><td>${esc(k)}</td>${ns.map((n) => `<td>${n}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
export const cfUrl = (a) =>
  "https://codeforces.com/profile/" + encodeURIComponent(a.handle);
export function identity(a, editable) {
  const top = a.categories[0];
  return `<section class="who">${editable ? `<button class="editPic" aria-label="Trocar foto" data-do="editProfile">${avatar(a)}${icon("camera")}</button>` : avatar(a)}<div><h2>${esc(a.name)}</h2><em>@${a.login}${a.team ? " · " + esc(a.team) : ""}</em>${honor(a.titleBadge)}
 ${a.handle ? `<a class="cf" href="${cfUrl(a)}" target="_blank" rel="noopener noreferrer">CF · ${esc(a.handle)} ${icon("arrow-up-right")}</a>` : ""}
 ${a.atHandle ? `<a class="cf" href="https://atcoder.jp/users/${encodeURIComponent(a.atHandle)}" target="_blank" rel="noopener noreferrer">AtCoder · ${esc(a.atHandle)} ${icon("arrow-up-right")}</a>` : ""}</div></section>
 <section class="stats compactStats"><div><b>${burning(a.flame)}${a.streak}</b>${a.streak === 1 ? "Dia seguido" : "Dias seguidos"}</div><div><b>${a.xp.toLocaleString("pt-BR")}</b>XP</div><div><b>${a.rating}</b>Rating</div></section>
 ${top ? `<details class="topics"><summary><span>${balloon(family(top[0]))}${esc(top[0])}</span><em>${top[1]} de ${a.all}</em></summary>${a.categories.map(([k, n]) => `<div class="topic"><span>${balloon(family(k))}${esc(k)}</span><b>${n}</b></div>`).join("")}</details>` : ""}`;
}
export function publicProfile(a) {
  const act = (action, label, style = "primary") =>
    `<button class="${style}" data-do="friend" data-login="${a.login}" data-action="${action}">${label}</button>`;
  return (
    identity(a) +
    `<p class="hint">No período · ${plural(a.days, "dia", "dias")} · ${plural(a.total, "solução", "soluções")}</p>` +
    (a.me
      ? ""
      : a.relation === "friends"
        ? act("remove", "Remover amizade", "center")
        : a.relation === "sent"
          ? act("remove", "Cancelar pedido", "external")
          : a.relation === "received"
            ? act("accept", "Aceitar amizade") +
              act("remove", "Recusar", "center")
            : act("request", "Adicionar aos amigos")) +
    (a.me
      ? ""
      : `<button class="center" data-do="reportUser" data-login="${esc(a.login)}">Denunciar perfil</button>`)
  );
}
export const options = (selected) =>
  categories
    .map(
      (c) =>
        `<option value="${c}" ${selected === c ? "selected" : ""}>${c}${parents[c] ? " · " + parents[c] : ""}</option>`,
    )
    .join("");
export function proofForm(q) {
  return `<form id="log">
 <div class="fieldHead"><label for="problem">Problema</label>${ask("log")}<button type="button" data-do="recent">Aceites recentes ${icon("chevron-right")}</button></div>
 <input name="title" id="problem" maxlength="220" required placeholder="Link do AC, nome ou código" value="${esc(q?.title || "")}" autocomplete="off">
 <button type="button" id="taken" class="external" data-do="resumeOpened" hidden></button>
 <div id="matches"></div><div id="found" hidden></div>
 <div id="beeBox" hidden><button type="button" data-do="importBee">Importar do beecrowd</button><div id="beeDetails"></div></div>
 <select name="category" aria-label="Categoria" required hidden><option value="">Categoria</option>${options()}</select>
 <p id="evidence" class="hint" role="status"></p>
 <button type="button" id="connect" class="external" hidden></button>
 <div class="captures"><label class="upload"><input id="camera" type="file" accept="image/*" capture="environment"><span>${icon("camera")} Foto</span></label><label class="upload gallery"><input id="file" type="file" accept="image/*" aria-label="Galeria"><span>${icon("image-plus")}</span></label></div>
 <img hidden alt="Comprovante">
 <p class="wrong" id="logError" role="alert"></p>
 <button disabled class="primary">Registrar · +${PHOTO_XP} XP</button>
 <details class="logOptions"><summary>Mais opções</summary>
 <label>Como resolveu?<select name="method">${methods.map((m) => "<option>" + m + "</option>").join("")}</select></label>
 <button type="button" class="center" data-do="practice">Deu WA? Guardar tentativa · sem XP</button></details></form>`;
}
