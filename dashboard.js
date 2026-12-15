import { esc } from "./views.js";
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
      a.url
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
export function dashboard(d) {
  const eventRows = (list) =>
    table(
      "Quando|Conta|Detalhes|Dispositivo",
      list.map((a) => [
        fmt(a.date) + " " + a.time,
        "@" + a.login,
        esc(a.detail),
        esc(a.device || "Servidor"),
      ]),
    );
  return `<div class="toolbar"><span>${d.accounts} contas · ${d.teams} equipes</span>
 <select id="who" aria-label="Conta"><option value="">Todas as contas</option>${d.options.map((a) => `<option value="${a}" ${a === d.login ? "selected" : ""}>@${a}</option>`).join("")}</select>
 <select id="period" aria-label="Período">${[7, 30, 90].map((n) => `<option value="${n}" ${n === d.days ? "selected" : ""}>Últimos ${n} dias</option>`).join("")}</select><button data-do="adminRefresh">Atualizar</button></div>
 <div class="kpis">${[d.visitors, d.views, d.solved, d.errors].map((n, i) => `<button data-do="metric" data-i="${i}" class="${i === 1 ? "picked" : ""}">${metrics[i]}<b>${n}</b><em>Anterior · ${d.previous[i]}</em></button>`).join("")}</div>
 <div class="reports">${box("Atividade diária", '<div id="plot">' + chart(d) + "</div>", true)}
 ${habitReports(d.retention)}
 ${box(
   "Contas e sequências",
   table(
     "Maratonista|Sequência atual|XP total|Soluções no período|Telas vistas|Último acesso|Categoria favorita",
     d.people.map((a) => [
       `<button data-do="filterUser" data-login="${a.login}">${esc(a.name)} · @${a.login}</button>`,
       a.streak + " d",
       a.total * 10,
       a.period,
       a.views,
       a.last ? fmt(a.last) : "—",
       esc(a.category || "—"),
     ]),
   ),
   true,
 )}
 ${box("Problemas", `<select id="problemOrder" aria-label="Ordenar problemas"><option>Mais resolvidos</option><option>Maior taxa de conclusão</option></select><p class="hint">Cada pessoa conta uma vez<br>A taxa considera quem abriu pelo app e registrou a solução depois, no período selecionado</p><div id="problemRows">${problemTable(d)}</div>`, true)}
 ${bars("Categorias", d.categories)}${bars("Plataformas", d.sources)}${bars("Telas visitadas", d.screens)}${bars("Dispositivos por visualização", d.devices)}
 ${box("Feedback · " + d.feedback.filter((f) => !f.done).length + " em aberto", `<p class="hint">Todos os períodos</p>` + d.feedback.map((f) => `<article><small>${f.kind} · @${f.login} · ${fmt(f.date)}</small><p>${esc(f.message)}</p><button data-do="resolve" data-n="${f.n}" data-done="${f.done}">${f.done ? "Reabrir" : "Marcar como resolvido"}</button></article>`).join(""), true)}
 ${box("Erros e requisições recusadas", eventRows(d.issues), true)}
 ${box("Últimos acessos", eventRows(d.accesses), true)}
 ${box(
   "Últimas soluções",
   table(
     "Dia|Conta|Problema|Categoria",
     d.recent.map((l) => [
       fmt(l.date),
       "@" + l.login,
       esc(l.title),
       esc(l.category),
     ]),
   ),
   true,
 )}
 </div><p class="hint">Acessos, aberturas e erros são medidos desde a atualização<br>Dias anteriores sem medição aparecem zerados</p>`;
}
