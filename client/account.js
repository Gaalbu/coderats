// What only the owner of the account does: another password, the code that
// brings it back and the end of everything.
import { forgetAccount } from "../device.js";
import { esc, passwordField } from "../views.js";
import { $, copyField, dialog, modal, toast } from "./dom.js";
import { api } from "./server.js";
import { enter, leave } from "./session.js";
import { u, update } from "./state.js";
// So the phone knows which account the password is from.
const owner = () =>
  `<input hidden name="username" autocomplete="username" value="${u.login}">`;
function askErase() {
  const mates = u.board.filter((a) => a.teammate && !a.me).length;
  modal(
    "Excluir conta",
    `<p>Seus treinos, fotos, sequência e amizades somem pra sempre</p>${mates ? "<p>A equipe continua com quem ficar</p>" : ""}<form id="erase">${owner()}${passwordField(false, "password", "Sua senha")}<p class="hint">Não dá pra desfazer</p><button class="external danger">Excluir pra sempre</button><button type="button" class="primary" data-do="close">Deixa pra lá</button></form>`,
  );
}
export const actions = {
  password: () =>
    modal(
      "Trocar senha",
      `<form id="password">${owner()}${passwordField(false, "current", "Senha atual")}${passwordField(true, "password", "Senha nova")}<p class="hint">Os outros aparelhos saem da conta${u.rescue ? ", e o código de recuperação para de valer" : ""}</p><button class="primary">Trocar senha</button></form>`,
    ),
  // Without e-mails, this is the way back for whoever lost the password.
  forgot: () =>
    modal(
      "Recuperar a senha",
      `<form id="recover"><label>Usuário<input required name="login" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" minlength="3" placeholder="seu_usuario" value="${esc($("#login [name=login]")?.value || "")}"></label><label>Código de recuperação<input required name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="30" placeholder="XXXX-XXXX-XXXX-XXXX"></label>${passwordField(true, "password", "Senha nova")}<button class="primary">Trocar senha e entrar</button></form>`,
      "recover",
    ),
  rescue: () =>
    modal(
      "Código de recuperação",
      `<p>Esqueceu a senha? Com ele você cria outra</p><form id="rescue">${owner()}${passwordField(false, "password", "Sua senha")}${u.rescue ? '<p class="hint">O código que você já tem para de valer</p>' : ""}<button class="primary">${u.rescue ? "Gerar outro código" : "Gerar código"}</button></form>`,
      "rescue",
    ),
  copyCode: () => copyField($("#rescueCode"), "Código"),
  erase: askErase,
};
export const forms = {
  async password(data) {
    const lost = u.rescue;
    update(await api("password", data));
    dialog.close();
    toast(
      lost
        ? "Senha trocada! Gere outro código de recuperação"
        : "Senha trocada!",
    );
  },
  async recover(data) {
    await enter("recover", data);
    toast("Senha nova valendo! O código usado não serve mais");
  },
  // The answer brings only the code, because the rest of the account is kept on
  // this device and the code should not be.
  async rescue(data) {
    const { code } = await api("rescue", data);
    update({ ...u, rescue: true });
    modal(
      "Guarde seu código",
      `<input readonly id="rescueCode" aria-label="Código de recuperação" value="${code}"><p>Ele só aparece agora! Anote no papel ou onde você guarda suas senhas</p><button class="primary" data-do="copyCode">Copiar código</button><button class="center" data-do="close">Já guardei</button>`,
    );
  },
  async erase(data) {
    const { login } = u;
    await api("erase", { ...data, login }).catch((e) => {
      throw e.status === 403 ? Error("A senha não confere") : e;
    });
    leave(true);
    forgetAccount(login);
    toast("Conta excluída. Valeu por treinar com a gente!");
  },
};
