import { esc, options } from "./views.js";
import { ratings } from "./picker.js";
const fmt = (d) =>
  d.slice(0, 10).split("-").reverse().join("/") + d.slice(10, 16);
const empty = '<p class="hint">Nada por aqui nesse período</p>';
function table(headers, rows) {
  return rows.length
    ? `<div class="scroll"><table><thead><tr>${headers
        .split("|")
        .map((v) => "<th>" + v + "</th>")
        .join(
          "",
        )}</tr></thead><tbody>${rows.map((row) => "<tr>" + row.map((v) => "<td>" + v + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`
    : empty;
}
const box = (title, body, wide = false) =>
  `<section class="report ${wide ? "wide" : ""}"><h3>${title}</h3>${body}</section>`;
function bars(title, data) {
  return box(
    title,
    data
      .map(
        ([k, n]) =>
          `<div class="measure"><span>${esc(k)}</span><b>${n}</b><progress max="${data[0][1]}" value="${n}"></progress></div>`,
      )
      .join("") || empty,
  );
}
const metrics = ["Visitantes", "Telas vistas", "Soluções", "Erros e recusas"];
export function chart(d, i = 1) {
  const field = ["people", "views", "solved", "errors"][i],
    max = Math.max(1, ...d.series.map((a) => a[field]));
  return `<div class="bars">${d.series
    .map((a, index) => {
      const hint = fmt(a.date) + " · " + metrics[i] + ": " + a[field];
      return `<button data-do="bar" aria-label="${hint}" title="${hint}"><svg viewBox="0 0 10 100" preserveAspectRatio="none"><rect x="0" width="10" rx=".7" y="${100 - (100 * a[field]) / max}" height="${(100 * a[field]) / max}"/></svg><span>${index % Math.ceil(d.days / 6) === 0 ? fmt(a.date).slice(0, 5) : ""}</span></button>`;
    })
    .join(
      "",
    )}</div><p class="hint" id="point">${metrics[i]} · Pico diário de ${max === 1 && !d.series.some((a) => a[field]) ? 0 : max} · Toque em um dia para ver o valor</p>`;
}
export function problemTable(d, rate = false) {
  const list = rate
    ? d.problems
        .filter((p) => p.opens)
        .sort((a, b) => b.rate - a.rate || b.opens - a.opens)
    : d.problems;
  return table(
    "Problema|Rating|Resolveram|Concluíram após abrir",
    list.map((a) => [
      /^https:\/\/(?:codeforces\.com|atcoder\.jp|judge\.beecrowd\.com|cses\.fi)\//.test(a.url)
        ? `<a target="_blank" rel="noopener" href="${esc(a.url)}">${esc(a.title)} ↗</a>`
        : esc(a.title),
      a.level || "—",
      a.solvers,
      a.rate == null ? "—" : a.rate + "% (" + a.completed + "/" + a.opens + ")",
    ]),
  );
}
function habitReports(r) {
  const ratio = ([n, d]) =>
    d ? Math.round((n * 100) / d) + "% (" + n + "/" + d + ")" : "Sem amostra";
  return (
    box(
      "Retenção por semana de cadastro",
      table(
        "Semana de|Cadastros|D1|D7|D14",
        r.cohorts.map((c) => [
          fmt(c.week),
          c.n,
          ...c.rates.map((v) => ratio([v.back, v.eligible])),
        ]),
      ) +
        '<p class="hint">Acesso no dia exato após o cadastro<br>Só entram dias completos e cadastros datados no período</p>',
      true,
    ) +
    box(
      "Hábitos e recuperação",
      table("Indicador|Parcela", [
        ["Ativos com sequência atual de 7+ dias", ratio(r.regular)],
        ["Formulários enviados entre os abertos", ratio(r.forms)],
        ["Retomadas em até 7 dias após uma perda", ratio(r.returns)],
      ]) +
        '<p class="hint">Ativo = visita ou treino no período<br>Cada perda precisa de sete dias completos de observação</p>',
    ) +
    box(
      "Jornada de novos usuários",
      table(
        "Ação|Contas",
        [
          "Cadastro",
          "Abriu um enunciado",
          "Registrou uma solução",
          "Voltou em outro dia",
          "Atingiu 7 dias",
        ].map((name, i) => [name, r.journey[i]]),
      ) +
        '<p class="hint">Etapas independentes entre os cadastrados no período<br>É possível registrar sem abrir o enunciado pelo app</p>',
    ) +
    box(
      "Onde o treino parou",
      table("Sinal|Parcela", [
        ["Sem solução no dia do cadastro", ratio(r.dropoff[0])],
        [
          "Formulário aberto antes de hoje e ainda sem envio",
          ratio(r.dropoff[1]),
        ],
        [
          "Sem novo treino nos 7 dias após a primeira solução",
          ratio(r.dropoff[2]),
        ],
      ]) +
        '<p class="hint">Indicadores de possível abandono<br>Consideram cadastros do período com a janela completa e formulários do período</p>',
      true,
    )
  );
}
const folders=[
  ["new","Novas","inbox","Nenhuma mensagem nova"],
  ["priority","Denúncias","triangle-alert","Nenhuma denúncia em aberto"],
  ["done","Resolvidas","circle-check","Nada resolvido ainda"]
];
const folder=f=>f.done?"done":f.kind==="Denúncia"?"priority":"new";
// A reopened message goes back to the tab it came from.
export function inbox(list,tab="new"){
  const tags={new:"Nova",priority:"Prioridade",done:"Resolvida"};
  const shown=list.filter(f=>folder(f)===tab);
  return `<div class="tabs" role="group" aria-label="Mensagens">${folders.map(([id,label,icon])=>{
    const n=list.filter(f=>folder(f)===id).length;
    return `<button data-do="folder" data-id="${id}" aria-pressed="${id===tab}" class="${id} ${n?"some":""}"><i data-lucide="${icon}"></i>${label}<b>${n}</b></button>`;
  }).join("")}</div><section class="report messages">${shown.map(f=>`<article class="${tab}"><small><b class="tag">${tags[tab]}</b> ${esc(f.kind)} · @${esc(f.login)} · ${fmt(f.date)}</small>
    ${f.target?`<button data-do="account" data-login="${esc(f.target)}">Ver conta denunciada · @${esc(f.target)}</button>`:""}
    <p>${esc(f.message)}</p><button data-do="resolve" data-n="${f.n}" data-done="${f.done}">${f.done?"Reabrir":"Marcar como resolvida"}</button></article>`).join("") ||
    '<p class="hint">'+folders.find(([id])=>id===tab)[3]+"</p>"}</section>`;
}
function questionForm(q={}){
  return `<form class="question" data-n="${q.n||""}"><label>Nome<input name="name" required maxlength="80" value="${esc(q.name||"")}"></label>
    <label>Link<input name="url" type="url" required maxlength="300" placeholder="https://" value="${esc(q.url||"")}"></label>
    <label>Rating<select name="level" required><option value="">Escolha</option>${ratings(q.level)}</select></label>
    <label>Assunto<select name="category" required><option value="">Escolha</option>${options(q.category)}</select></label>
    <button class="action">${q.n?(q.status?"Salvar":"Aprovar"):"Adicionar"}</button></form>`;
}
export function questionsPage({ready,list}){
  if(!ready)return box("Questões",'<p class="hint">Esta parte começa a funcionar quando a versão nova do app for publicada</p>');
  const waiting=list.filter(q=>!q.status),live=list.filter(q=>q.status);
  const item=q=>`<article class="${q.status?"done":"new"}"><small><b class="tag">${q.status?"No app":"Sugestão"}</b> ${q.login?"@"+esc(q.login)+" · ":""}${fmt(q.date)}</small>
    <a target="_blank" rel="noopener noreferrer" href="${esc(q.url)}">${esc(q.url)} ↗</a>${questionForm(q)}
    <button class="danger" data-do="removeQuestion" data-n="${q.n}">${q.status?"Tirar do app":"Recusar"}</button></article>`;
  return box("Adicionar questão",questionForm())+
    `<section class="report messages"><h3>Sugestões · ${waiting.length}</h3>${waiting.map(item).join("")||'<p class="hint">Nenhuma sugestão esperando</p>'}</section>
    <section class="report messages"><h3>No app · ${live.length}</h3>${live.map(item).join("")||'<p class="hint">Nenhuma questão sua ainda</p>'}</section>`;
}
export function dashboard(d, page, ops, tab) {
  const eventRows = (list) =>
    table(
      "Quando|Conta|Detalhes|Dispositivo",
      list.map((a) => [fmt(a.date)+" "+a.time, "@"+esc(a.login),esc(a.detail),esc(a.device||"Servidor")]),
    );
  const userSelect=`<select id="who" aria-label="Conta"><option value="">Todas as contas</option>${d.options.map((a) => `<option value="${esc(a)}" ${a === d.login ? "selected" : ""}>@${esc(a)}</option>`).join("")}</select>`;
  const toolbar=`<div class="toolbar"><span>${d.accounts} contas · ${d.teams} equipes</span>${userSelect}
    <select id="period" aria-label="Período">${[7,30,90].map(n=>`<option value="${n}" ${n===d.days?"selected":""}>Últimos ${n} dias</option>`).join("")}</select></div>`;
  if(page==="retention")return toolbar+'<div class="reports">'+habitReports(d.retention)+'</div>';
  if(page==="accounts"){
    const users=new Map(ops.users.map(a=>[a.login,a]));
    return toolbar+box("Contas e sequências", table(
      "Maratonista|Sequência|XP total|Soluções no período|Telas vistas|Último acesso|Categoria favorita|Acesso",
      d.people.map(a=>{
        const u=users.get(a.login);
        return [
          `<button data-do="filterUser" data-login="${esc(a.login)}">${esc(a.name)} · @${esc(a.login)}</button>`,
          a.streak+" d",a.xp,a.period,a.views,a.last?fmt(a.last):"—",esc(a.category||"—"),
          (u?.admin ? '<strong>Administrador</strong>' : u ? `<button data-do="suspend" data-login="${esc(a.login)}" data-flag="${u.suspended}" class="${u.suspended?"":"danger"}">${u.suspended?"Reativar":"Suspender"}</button>`:"")+
          `<button data-do="revokeAll" data-login="${esc(a.login)}">Sair do app em todos os dispositivos</button>`
        ]
      })));
  }
  if(page==="inbox"){
    return inbox(d.feedback,tab);
  }
  if(page==="training")return toolbar+`<div class="reports">
    ${box("Problemas",`<select id="problemOrder" aria-label="Ordenar problemas"><option>Mais resolvidos</option><option>Maior taxa de conclusão</option></select><p class="hint">Cada pessoa conta uma vez. A taxa considera quem abriu o problema pelo app.</p><div id="problemRows">${problemTable(d)}</div>`,true)}
    ${bars("Categorias",d.categories)}${bars("Plataformas",d.sources)}
    ${box("Últimas soluções",table("Dia|Conta|Problema|Categoria", d.recent.map(l=>[fmt(l.date),"@"+esc(l.login),esc(l.title),esc(l.category)])),true)}</div>`;
  if(page==="errors")return toolbar+box("Erros e requisições recusadas",eventRows(d.issues));
  return toolbar+`<div class="kpis">${[d.visitors,d.views,d.solved,d.errors].map((n,i)=>`<button data-do="metric" data-i="${i}" class="${i===1?"picked":""}">${metrics[i]}<b>${n}</b><em>Anterior · ${d.previous[i]}</em></button>`).join("")}</div>
   <div class="reports">${box("Atividade diária",'<div id="plot">'+chart(d)+'</div>',true)}
   ${bars("Telas visitadas", d.screens)}${bars("Dispositivos por visualização", d.devices)}
   ${box("Últimos acessos",eventRows(d.accesses),true)}</div>`;
}

const stamp=ms=>ms?new Date(ms).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"short"}):"—";
export function systemPage(page,ops) {
  if(page==="sessions")return box("Sessões ativas",table("Conta|Origem|Dispositivo|Entrada|Último uso|Expira|Ação",
    ops.sessions.map(s=>["@"+esc(s.login),s.panel?"Painel":"App",esc(s.device||"Anterior"),stamp(s.created),stamp(s.seen),stamp(s.expires),
      s.current?"Esta sessão":`<button class="danger" data-do="revoke" data-sid="${s.sid}" data-panel="${!!s.panel}" data-login="${esc(s.login)}">Encerrar</button>`])));
  if(page==="audit")return box("Histórico administrativo",table("Quando · Brasília|Ação|Responsável|Referência|Dispositivo",
    ops.audit.map(s=>[stamp(s.at),esc(s.event),esc(s.actor||"—"),esc(s.target||"—"),esc(s.device||"—")])));
  if(page==="logins"){
    const now=Date.now();
    return box("Falhas de login",table("IP|Conta tentada|Onde|Falhas|Barradas na espera|Última falha|Primeira|Dispositivo|Situação",
      ops.strikes.map(s=>[esc(s.ip),
        !s.login?"<strong>Toda a rede</strong>":s.login==="(inválido)"?"Usuário inválido":"@"+esc(s.login)+(s.known?"":" · não existe"),
        s.place==="painel"?"Painel":"App",s.tries,s.blocked,stamp(s.last),stamp(s.first),esc(s.device||"—"),
        s.until>now?`Espera até ${new Date(s.until).toLocaleTimeString("pt-BR",{timeZone:"America/Sao_Paulo"})}<button data-do="release" data-ip="${esc(s.ip)}">Liberar este IP</button>`:"Livre"]))+
      '<p class="hint">5 erros seguidos na mesma conta ou 25 na mesma rede fazem esperar 30 segundos, e a espera dobra a cada novo erro, até 15 minutos<br>O mesmo IP pode ser de várias pessoas, como no Wi-Fi da faculdade<br>Tudo some depois de 30 dias sem novas falhas</p>');
  }
  const copy=ops.backup;
  return `<div class="reports">${box("Aplicativo",`<dl><dt>Situação</dt><dd>${ops.online===null?"Local":ops.online?"No ar":"Fora do ar"}</dd><dt>Erros internos · 24 h</dt><dd>${ops.errors}</dd></dl><p class="hint">${esc(ops.appUrl||"Banco deste computador")}</p>`)}
  ${box("Backup automático",`<dl><dt>Última cópia</dt><dd>${stamp(copy.last)}</dd><dt>Retenção</dt><dd>7 dias</dd></dl><p class="hint">${copy.failed?"Falha na última tentativa":copy.enabled?"Cópia diária neste computador, com o painel aberto":"Indisponível neste ambiente"}</p><button class="action" data-do="backup" ${copy.busy||!copy.enabled?"disabled":""}>${copy.busy?"Salvando…":"Fazer backup agora"}</button>`)}
  ${box("Alertas · últimos 10 minutos",ops.alerts.map(s=>"<p>"+esc(s)+"</p>").join("") || '<p class="hint">Nenhum alerta ativo</p>',true)}</div>`;
}
