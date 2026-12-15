import { esc } from "./views.js";
const fmt = (d) =>
  d.slice(0, 10).split("-").reverse().join("/") + d.slice(10, 16);
const empty = '<p class="hint">Sem registros neste período.</p>';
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
    )}</div><p class="hint" id="point">${metrics[i]} · Pico diário de ${max === 1 && !d.series.some((a) => a[field]) ? 0 : max}. Toque em um dia para ver o valor.</p>`;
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
 ${box("Problemas", `<select id="problemOrder" aria-label="Ordenar problemas"><option>Mais resolvidos</option><option>Maior taxa de conclusão</option></select><p class="hint">Cada pessoa conta uma vez. A taxa considera quem abriu pelo app e registrou a solução depois, no período selecionado.</p><div id="problemRows">${problemTable(d)}</div>`, true)}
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
 </div><p class="hint">Acessos, aberturas e erros são medidos desde a atualização. Dias anteriores sem medição aparecem zerados.</p>`;
}
