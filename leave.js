// Deleting the account without the app, for whoever has already removed it.
import "./page.js";
import { forgetAccount } from "./device.js";
const form = document.querySelector("form"),
  wrong = form.querySelector(".wrong"),
  button = form.querySelector("button");
function complain(text) {
  wrong.textContent = text;
  wrong.hidden = !text;
}
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  complain("");
  button.disabled = true;
  try {
    const r = await fetch("/api/erase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    // Something in the way may answer with a page, and then nothing was deleted.
    const answer = await r.json().catch(() => null);
    if (!r.ok || !answer)
      return complain(
        answer?.error || "O servidor não respondeu direito, tente de novo",
      );
    forgetAccount(data.login.trim().toLowerCase());
    form.outerHTML =
      '<p role="status"><b>Conta excluída.</b> Valeu por treinar com a gente!</p>';
  } catch {
    complain("Sem conexão com o servidor");
  } finally {
    button.disabled = false;
  }
});
