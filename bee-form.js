import {
  beeLocalTime,
  beeRows,
  beeTime,
  beeReceiptError,
  uncataloguedBee,
} from "./beecrowd.js";
import { dayOf } from "./dates.js";

export const beeDate = (at, today) => dayOf(new Date(at * 1000), today);
export const beeWhen = (at) =>
  new Date(at * 1000).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });

export function beeStatus(log) {
  return (
    {
      pending: "Em conferência",
      auto: "✓ AC conferido pela captura",
      approved: "Conferido pelo admin",
      declined: "Conferência recusada · foto",
    }[log.beeReview] || "Foto"
  );
}

export function beeActions(log, linked) {
  if (
    !log.hasPhoto ||
    log.verifiedBy ||
    ["approved", "auto"].includes(log.beeReview)
  )
    return "";
  const check =
    linked && log.beeRun && log.credited
      ? `<button class="external space" data-do="confirmLog" data-n="${log.n}">Confirmar pelo beecrowd</button>`
      : "";
  return (
    check +
    (log.beeReview === "pending"
      ? `<button class="external space" data-do="cancelBee" data-n="${log.n}">Cancelar conferência</button>`
      : `<button class="external space" data-do="requestBee" data-n="${log.n}">Pedir conferência do AC</button>`)
  );
}

export function beeDetails(receipt, linked) {
  return `<p class="hint">Submissão #${receipt.run} · ${beeWhen(receipt.submittedAt)} (Brasília)</p>
    <p id="beeDay" class="hint"></p>
    ${linked ? '<button type="button" data-do="checkBee">Confirmar pelo beecrowd sem foto</button>' : ""}
    <p class="hint">Na captura, mostre a linha inteira de Minhas submissões, com número, problema, Accepted e horário. O ACaí confere na hora! Recorte o e-mail e o código-fonte.</p>
    <label class="beeConsent"><input type="checkbox" id="shareBee">Se a leitura falhar, autorizo o admin a ver esta captura para conferir o AC.</label>
    <button type="button" data-do="clearBee">Remover dados da submissão</button>`;
}

// The raw text never goes to the server, even when it contains several runs.
export function beeForm({
  modal,
  lookup,
  apply,
  code,
  run,
  submittedAt,
  log,
  linked,
  paste = "",
}) {
  modal(
    log ? "Pedir conferência" : "Importar do beecrowd",
    `<form id="beeForm">
      ${linked && !log ? `<p class="hint">Conta #${linked.id} vinculada. Para usar Aceites recentes, <a class="cf" href="${linked.authorize}" target="_blank" rel="noopener noreferrer">autorize o ACaí no beecrowd</a>.</p>` : ""}
      <label>Cole uma ou mais linhas de “Minhas submissões”
        <textarea id="beePaste" maxlength="32000" autocomplete="off" spellcheck="false" placeholder="Copie só as linhas da tabela, sem código-fonte"></textarea>
      </label>
      <div id="beeRows" role="status"></div>
      <p class="hint">Você também pode preencher os dados do Accepted à mão.</p>
      <div class="beeIds">
        <label>Problema<input name="code" inputmode="numeric" pattern="[1-9][0-9]{3}" maxlength="4" required ${code ? "readonly" : ""}></label>
        <label>Nº da submissão<input name="run" inputmode="numeric" pattern="[1-9][0-9]{0,14}" maxlength="15" required></label>
      </div>
      <p id="beeName" class="hint" role="status"></p>
      <label>Enviado em (Brasília)<input name="stamp" type="datetime-local" step="1" required></label>
      ${log ? '<label class="beeConsent"><input type="checkbox" required>Se a leitura falhar, autorizo o admin a ver a captura deste registro para conferir o AC.</label>' : '<p class="hint">Use o mesmo horário que aparece na captura. Você anexa ela na próxima tela.</p>'}
      <p id="beeError" role="alert"></p>
      <button class="primary">${log ? "Pedir conferência" : "Usar no registro"}</button>
    </form>`,
  );
  const form = document.querySelector("#beeForm");
  const fields = form.elements;
  const text = form.querySelector("textarea");
  const results = form.querySelector("#beeRows");
  const error = form.querySelector("#beeError");
  const button = form.querySelector(".primary");
  const question = () =>
    lookup("beecrowd " + fields.code.value) ||
    uncataloguedBee(fields.code.value);
  function preview() {
    const q = question();
    form.querySelector("#beeName").textContent =
      q?.name ||
      (q
        ? "Fora do catálogo. Confira o número no beecrowd." +
          (log ? "" : " Escolha a categoria no registro.")
        : "");
    error.textContent = "";
  }
  function fill(item) {
    fields.code.value = item.code || "";
    fields.run.value = item.run || "";
    fields.stamp.value = item.submittedAt ? beeLocalTime(item.submittedAt) : "";
    preview();
  }
  const initial = { code, run, submittedAt };
  fill(initial);
  form.addEventListener("input", (e) => {
    if (e.target !== text) return preview();
    fill(initial);
    results.replaceChildren();
    button.disabled = false;
    if (!text.value.trim()) return;
    if (text.value.length > 32000) {
      button.disabled = true;
      results.textContent =
        "A tabela é grande demais. Cole menos linhas por vez.";
      return;
    }
    const rows = beeRows(text.value);
    const matches = rows.filter(
      (row) => (!code || row.code === code) && (!run || row.run === run || log),
    );
    if (matches.length === 1) {
      fill(matches[0]);
      results.textContent = "Encontrei um Accepted. Confira os dados abaixo.";
      return;
    }
    button.disabled = true;
    if (!matches.length) {
      results.textContent = rows.length
        ? "Nenhum Accepted confere com estes dados. Confira a questão e a submissão."
        : "Não identifiquei um Accepted com os dois números. Confira a linha ou apague o texto para preencher à mão.";
      return;
    }
    results.textContent = "Escolha a submissão que quer registrar";
    for (const row of matches) {
      const choice = document.createElement("button");
      choice.type = "button";
      choice.className = "line";
      choice.textContent =
        row.code +
        " · " +
        (lookup("beecrowd " + row.code)?.name || "Fora do catálogo") +
        " · #" +
        row.run +
        (row.submittedAt ? " · " + beeWhen(row.submittedAt) : "");
      choice.addEventListener("click", () => {
        fill(row);
        results.replaceChildren();
        text.value = "";
        button.disabled = false;
      });
      results.append(choice);
    }
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (button.disabled) return;
    const q = question();
    const receipt = {
      run: Number(fields.run.value),
      code: fields.code.value,
      submittedAt: beeTime(fields.stamp.value),
    };
    const problem = beeReceiptError(receipt, q?.s === "beecrowd" && q.id);
    if (problem) {
      error.textContent = problem;
      return;
    }
    button.disabled = true;
    try {
      await apply(receipt, q);
    } catch (err) {
      error.textContent = err.message;
      button.disabled = false;
    }
  });
  if (paste) {
    text.value = paste;
    text.dispatchEvent(new Event("input", { bubbles: true }));
  }
}
