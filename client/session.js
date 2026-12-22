// Signing in and out, and what the app loads for whoever is in.
import { inviteIn, inviteKey, takeInvite } from "../invite.js";
import { onLink } from "../native.js";
import { auth } from "../views.js";
import { loadCatalog, loadPast } from "./daily.js";
import { $, afterClose, app, dropDialog, toast } from "./dom.js";
import { roam } from "./navigation.js";
import { answerInvite } from "./people.js";
import {
  followReminder,
  loadContests,
  offer,
  undecided,
} from "./reminders.js";
import { api, onExpired, track } from "./server.js";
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
  dropDialog();
}
onExpired(() => {
  signOut();
  showAuth(false);
});
function welcome() {
  track("view", tabs[page]);
  return answerInvite();
}
function loadLists() {
  loadCatalog();
  loadPast();
  loadContests();
}
export async function start() {
  try {
    update(await api("me"));
    welcome();
    followReminder().catch(() => {});
    loadLists();
  } catch (e) {
    if (e.message === "Entre na sua conta") showAuth(true);
    else
      app.innerHTML =
        '<p>Cadê o servidor? Sem conexão agora · <a href="/">Tentar de novo</a></p>';
  }
}
async function enter(route, data) {
  const account = await api(route, data);
  roam(false);
  update(account);
  if (route === "register" || undecided()) {
    // Reminder first, then any invitation that brought the person here.
    offer();
    afterClose(welcome);
  } else {
    welcome();
    followReminder(true).catch((err) => toast(err.message));
  }
  loadLists();
  window.scrollTo(0, 0);
}
export const actions = {
  login: () => showAuth(false),
  register: () => showAuth(true),
  async logout() {
    await api("logout", {});
    signOut();
    showAuth(false);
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
