import { esc } from "../views.js";

const when = (at) =>
  new Date(at * 1000).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
export function beePage({ ready, list }) {
  if (!ready)
    return '<p class="hint">A conferência do beecrowd fica disponível depois da atualização do banco.</p>';
  return `<section class="report messages">
    <h3>Capturas para conferir · ${list.length}</h3>
    ${
      list
        .map(
          ({ n, login, title, submittedAt, ticket }) =>
            `<article class="beeCase" data-n="${n}" data-ticket="${esc(ticket)}">
        <small>@${esc(login)} · ${when(submittedAt)} (Brasília)</small>
        <p><b>${esc(title)}</b></p>
        <button data-do="beePhoto">Abrir captura autorizada</button>
        <div hidden>
          <img alt="Comprovante do beecrowd">
          <p>Confira a conta, o problema, o resultado <b>Accepted</b> e o horário. Se algo estiver ilegível ou diferente, recuse o pedido.</p>
          <label>Número da submissão na captura
            <input inputmode="numeric" pattern="[1-9][0-9]{0,14}" autocomplete="off" maxlength="15" required>
          </label>
          <button class="action" data-do="approveBee">Confirmar AC</button>
          <button class="danger" data-do="declineBee">Recusar</button>
        </div>
      </article>`,
        )
        .join("") ||
      '<p class="hint">Nenhum pedido pendente. Só aparecem capturas que a pessoa autorizou compartilhar.</p>'
    }
  </section>`;
}

export async function reviewBee(button, api, ask, refresh) {
  const article = button.closest(".beeCase");
  const request = {
    n: Number(article.dataset.n),
    ticket: article.dataset.ticket,
  };
  const action = button.dataset.do;
  if (action === "beePhoto") {
    const { photo } = await api("beePhoto", request);
    if (!article.isConnected) return;
    article.querySelector("img").src = photo;
    article.querySelector("div").hidden = false;
    button.hidden = true;
    return;
  }
  const field = article.querySelector("input");
  const approve = action === "approveBee";
  if (approve && !field.reportValidity()) return;
  if (
    !(await ask(
      approve
        ? "O AC e os dados da captura conferem?"
        : "Recusar a conferência e manter o registro com foto?",
    ))
  )
    return;
  await api("decideBee", { ...request, approve, run: Number(field.value) });
  article.remove();
  await refresh();
}
