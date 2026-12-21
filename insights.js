// What the panel says first: how the day is going, what is waiting for the
// administrator, and ideas that come with the number behind them.
const day = 86400000;
const between = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / day);
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const who = (list, most = 4) => {
  const names = list.slice(0, most).map((a) => "@" + a.login);
  if (list.length > most) return names.join(", ") + " e mais " + (list.length - most);
  return names.length > 1
    ? names.slice(0, -1).join(", ") + " e " + names.at(-1)
    : names.join("");
};
export const weekdays = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
// The day turns at 4 am, so the last block still belongs to it.
export const blocks = ["4h às 8h", "8h às 12h", "12h às 16h", "16h às 20h", "20h às 0h", "0h às 4h"];
export function insights(d, ops, now = Date.now()) {
  const people = d.people.filter((a) => !a.suspended),
    today = d.series.at(-1);
  const waiting = people.filter((a) => a.streak && a.flame !== "lit");
  const headline =
    (today.trained
      ? `${plural(today.trained, "pessoa treinou", "pessoas treinaram")} hoje, com ${plural(today.solved, "solução", "soluções")}`
      : "Ninguém treinou hoje ainda") +
    (waiting.length
      ? `. ${plural(waiting.length, "sequência espera", "sequências esperam")} o AC do dia`
      : people.some((a) => a.streak)
        ? ". Todas as sequências estão garantidas"
        : "");
  const todo = [],
    ideas = [];
  const need = (tone, title, text, page) => todo.push({ tone, title, text, page });
  const idea = (title, text, page) => ideas.push({ title, text, page });

  // Waiting for the administrator.
  if (ops.online === false)
    need("bad", "O app está fora do ar", "Não respondeu em " + ops.appUrl, "system");
  const open = d.feedback.filter((f) => !f.done),
    reports = open.filter((f) => f.kind === "Denúncia"),
    messages = open.filter((f) => f.kind !== "Denúncia");
  const oldest = (list) =>
    Math.max(...list.map((f) => between(f.date, d.today)));
  const age = (n) => (n ? "há " + plural(n, "dia", "dias") : "de hoje");
  if (reports.length)
    need("bad", plural(reports.length, "denúncia em aberto", "denúncias em aberto"), "A mais antiga é " + age(oldest(reports)), "inbox");
  if (messages.length)
    need(
      oldest(messages) >= 3 ? "warn" : "info",
      plural(messages.length, "mensagem sem resposta", "mensagens sem resposta"),
      `@${messages[0].login}: “${messages[0].message.replace(/\s+/g, " ").slice(0, 90)}${messages[0].message.length > 90 ? "…" : ""}”`,
      "inbox",
    );
  if (ops.waiting)
    need("info", plural(ops.waiting, "questão sugerida", "questões sugeridas"), "Só entra no app depois que você aprovar", "questions");
  if (ops.beeWaiting)
    need("info", plural(ops.beeWaiting, "captura do beecrowd para conferir", "capturas do beecrowd para conferir"), "A leitura automática não confirmou, falta você olhar", "beeReviews");
  const copy = ops.backup || {};
  if (copy.enabled && (copy.failed || !copy.last || now - copy.last > 2 * day))
    need("warn", copy.failed ? "O último backup falhou" : "Backup atrasado", copy.last ? "A última cópia tem " + plural(Math.floor((now - copy.last) / day), "dia", "dias") : "Ainda não há cópia neste computador", "system");
  if (d.errors) {
    const kinds = Map.groupBy(d.issues, (e) => e.detail),
      [detail, list] = [...kinds].sort((a, b) => b[1].length - a[1].length)[0];
    need(d.errors > d.previous.errors ? "warn" : "info", plural(d.errors, "erro nas telas", "erros nas telas"), `O mais comum é ${detail}, ${plural(list.length, "vez", "vezes")}`, "errors");
  }
  const strong = waiting.filter((a) => a.streak >= 3);
  if (strong.length)
    need("warn", plural(strong.length, "sequência em risco", "sequências em risco"), who(strong) + (strong.length === 1 ? " ainda não treinou hoje" : " ainda não treinaram hoje"), "accounts");
  const gone = people.filter((a) => a.last && between(a.last.slice(0, 10), d.today) >= 3);
  if (gone.length)
    need("warn", plural(gone.length, "pessoa sumida", "pessoas sumidas"), who(gone) + ", sem abrir o app há 3 dias ou mais", "accounts");
  const stuck = people.filter((a) => !a.total);
  if (stuck.length)
    need("info", plural(stuck.length, "conta sem nenhum treino", "contas sem nenhum treino"), who(stuck) + (stuck.length === 1 ? " entrou e não registrou nada" : " entraram e não registraram nada"), "accounts");

  // Ideas. Each one needs enough data to mean something.
  const total = d.solved,
    share = (n, all) => Math.round((n * 100) / all);
  const cells = d.heat.flatMap((row, w) => row.map((n, b) => ({ n, w, b })));
  const visits = cells.reduce((s, c) => s + c.n, 0);
  if (visits >= 10) {
    const byBlock = blocks.map((_, b) => d.heat.reduce((s, row) => s + row[b], 0)),
      top = byBlock.indexOf(Math.max(...byBlock));
    idea("Avise na hora certa", `${share(byBlock[top], visits)}% das visitas são das ${blocks[top]}. Novidade publicada um pouco antes pega mais gente`);
  }
  const observed = d.series.filter((s) => s.date >= (d.first || d.today));
  if (observed.length >= 14 && total >= 14) {
    const totals = weekdays.map((_, w) => {
      const days = observed.filter((s) => (new Date(s.date + "T12:00Z").getUTCDay() + 6) % 7 === w);
      return days.reduce((n, s) => n + s.solved, 0) / days.length;
    });
    const low = totals.indexOf(Math.min(...totals));
    if (totals[low] < total / observed.length / 2)
      idea(weekdays[low] + " é o dia mais fraco", `Média de ${totals[low].toFixed(1).replace(".", ",")} soluções, contra ${(total / observed.length).toFixed(1).replace(".", ",")} no geral. Um desafio da turma nesse dia pode ajudar`);
  }
  const unlinked = people.filter((a) => !a.linked),
    unproved = people.filter((a) => a.linked && !a.proved);
  if (unproved.length)
    idea("Peça a confirmação das contas", `${who(unproved)} já ${unproved.length === 1 ? "colocou" : "colocaram"} Codeforces ou AtCoder, mas sem confirmar. Com isso o AC vale por link, sem foto`, "accounts");
  if (unlinked.length)
    idea("Falta vincular um site", `${plural(unlinked.length, "conta está", "contas estão")} sem nenhum site conectado: ${who(unlinked)}`, "accounts");
  if (total >= 5 && d.confirmed / total < 0.5)
    idea("Quase tudo entra por foto", `Só ${share(d.confirmed, total)}% das soluções têm AC confirmado. Mostre que dá pra colar o link da submissão`, "training");
  const [done, forms] = d.retention.forms;
  if (forms >= 8 && done / forms < 0.6)
    idea("O registro perde gente", `${forms - done} de ${forms} formulários foram abertos e não enviados. Pergunte pra alguém onde travou`, "retention");
  const hard = d.problems
    .filter((p) => p.opens >= 2 && !p.completed)
    .sort((a, b) => b.opens - a.opens)[0];
  if (hard)
    idea("Um problema que trava", `${hard.title} foi aberto por ${hard.opens} pessoas e ninguém terminou. Rende uma dica ou um papo em grupo`, "training");
  for (const [list, text] of [
    [d.categories, "o assunto. Sugira questões de outro tema"],
    [d.sources, "o site. Vale divulgar os outros"],
  ])
    if (total >= 10 && list[0]?.[1] / total >= 0.6)
      idea(`Muito ${list[0][0]}`, `${share(list[0][1], total)}% das soluções repetem ${text}`, "training");
  const alone = people.filter((a) => !a.room);
  if (d.accounts >= 3 && alone.length >= 2)
    idea("Dá pra formar trio", `${who(alone)} estão sem equipe. Treinar junto costuma segurar a sequência`, "accounts");
  const order = { bad: 0, warn: 1, info: 2 };
  todo.sort((a, b) => order[a.tone] - order[b.tone]);
  return { headline, todo, ideas: ideas.slice(0, 5) };
}
