// Signing in and out, and what the app loads for whoever is in.
import { logo, rat } from "../art.js";
import { inviteIn, inviteKey, takeInvite } from "../invite.js";
import { onLink } from "../native.js";
import { plural } from "../text.js";
import { auth, esc } from "../views.js";
import { loadCatalog, loadPast } from "./daily.js";
import { $, afterClose, app, dropDialog, modal, toast } from "./dom.js";
import * as memory from "./memory.js";
import { roam } from "./navigation.js";
import { answerInvite } from "./people.js";
import { dropAll, send, waiting } from "./queue.js";
import { followReminder, loadContests, offer, undecided } from "./reminders.js";
import { api, excuse, onExpired, reload, track } from "./server.js";
import { arrive } from "./shortcuts.js";
import { forget, page, tabs, u, update } from "./state.js";
let clean;
// main.js says what each feature forgets when somebody leaves.
export const onSignOut = (next) => (clean = next);
export function showAuth(create) {
  app.innerHTML = auth(create);
  if (inviteKey())
    $(".welcome").insertAdjacentHTML(
      "afterend",
      '<p class="card">Você tem um convite! Entre pra aceitar</p>',
    );
}
function signOut() {
  forget();
  clean();
  offline(false);
  dropDialog();
}
// The person is not in anymore: by choice, or because the session is over.
export function leave(create = false) {
  signOut();
  showAuth(create);
}
onExpired(() => leave());
function welcome() {
  track("view", tabs[page]);
  arrive();
  return answerInvite();
}
function loadLists() {
  loadCatalog();
  loadPast();
  loadContests();
}
// Opens with what was on the screen last time, while the news arrive.
export function start() {
  show(memory.recall());
  return connect();
}
function show(last) {
  try {
    if (last) update(last);
  } catch {
    forget();
    memory.reset();
  }
  return !!u;
}
// Nobody asked for it, so without a network it stays quiet.
export const sendQuietly = () => u && send().catch(() => {});
// Runs again when the person asks or the network comes back.
async function connect() {
  const known = u;
  if (known) loadLists();
  try {
    if (known) await reload();
    else update(await api("me"));
  } catch (e) {
    const text = excuse(e),
      refused = e.status < 500;
    // An open session that ended already went back to the sign in.
    if (e.status === 401) return known || showAuth(true);
    if (!refused && (known || show(memory.recall(true)))) {
      if (!known) loadLists();
      arrive();
      return offline(true);
    }
    if (u) signOut();
    app.innerHTML = `<header><button disabled>${logo}ACaí</button></header><div class="empty">${rat}<h2>${refused ? "Não deu pra abrir" : "Cadê o servidor?"}</h2><p>${esc(text)}</p><button class="primary" data-do="connect">Tentar de novo</button>${refused ? '<button class="center" data-do="login">Entrar com outra conta</button>' : ""}</div>`;
    return;
  }
  if (!u) return;
  welcome();
  followReminder().catch(() => {});
  if (!known) loadLists();
  else if (known.handle !== u.handle) loadPast();
  sendQuietly();
}
// A strip that stays while the screen only shows what was saved.
export function offline(on) {
  const strip = $("#offline");
  if (!on) strip?.remove();
  else if (!strip)
    document.body.insertAdjacentHTML(
      "beforeend",
      '<aside id="offline" class="strip" role="status"><b>Sem conexão<small>Isto é o que ficou salvo aqui</small></b><button class="primary" data-do="connect">Tentar de novo</button></aside>',
    );
}
window.addEventListener("online", () =>
  $("#offline") ? connect() : sendQuietly(),
);
export async function enter(route, data) {
  const account = await api(route, data);
  dropDialog();
  roam(false);
  update(account);
  // A new account hears about the reminder after the first solution.
  if (route !== "register" && undecided()) {
    offer();
    afterClose(welcome);
  } else {
    welcome();
    followReminder(true).catch((err) => toast(excuse(err)));
  }
  loadLists();
  sendQuietly();
  window.scrollTo(0, 0);
}
export const actions = {
  connect,
  login: () => showAuth(false),
  register: () => showAuth(true),
  async logout(b) {
    if (!b.dataset.sure) {
      await send().catch(() => {});
      const left = u && waiting().length;
      if (left)
        return modal(
          "Sair da conta?",
          `<p>${plural(left, "solução guardada aqui não foi enviada. Se sair agora, ela se perde", "soluções guardadas aqui não foram enviadas. Se sair agora, elas se perdem")}</p><button class="external danger" data-do="logout" data-sure="1">Sair mesmo assim</button><button class="primary" data-do="close">Ficar</button>`,
        );
    }
    await api("logout", {});
    if (u) dropAll();
    leave();
  },
};
export const forms = {
  login: (data) => enter("login", data),
  register: (data) => enter("register", data),
};
// Invitations arrive in the address, or from another app to the Android one.
takeInvite();
window.addEventListener("hashchange", () => {
  if (!location.hash) return;
  takeInvite();
  if (u) welcome();
  else showAuth(true);
});
onLink((url, launch) => {
  const code = inviteIn(url);
  if (!code) return;
  // A reload reports the launch link again, so there it counts only once.
  takeInvite({
    hash: launch ? "" : "#convite=" + code,
    search: "?convite=" + code,
    pathname: "/",
  });
  if (u) welcome();
  else if ($(".welcome")) showAuth(true);
});
