// Everything about the others: ranking, friends, the team and the invitations.
import {
  bounds,
  confirmMember,
  filter,
  invitation,
  share,
  teamForm,
} from "../extras.js";
import { explain } from "../help.js";
import { closeInvite, inviteKey, inviteLink } from "../invite.js";
import { classHead, community, esc, person, publicProfile } from "../views.js";
import { crowd, wall } from "../wall.js";
import { tip } from "./coach.js";
import { $, afterClose, copyField, dialog, modal, toast } from "./dom.js";
import { changePage, render } from "./navigation.js";
import { readPicture } from "./photos.js";
import { api, excuse, reload, track } from "./server.js";
import { goTo, today, u, update } from "./state.js";
import { visited } from "./wall.js";
// Inside "Turma", 1 shows friends, 2 the team and 3 the wall. It opens on the
// wall, unless somebody waits for an answer or there is nobody yet.
let section,
  search = "",
  teamPhoto = "";
const opening = () =>
  crowd(u) && !u.board.some((a) => a.relation === "received") ? 3 : 1;
export function reset() {
  section = null;
  search = "";
  teamPhoto = "";
  Object.assign(filter, { mode: "Mês", team: false, anchor: "", end: "" });
}
const me = () => u.board.find((v) => v.me);
const find = (b) => u.board.find((v) => v.login === b.dataset.login);
const list = (section) =>
  community(u, section, { ...filter, ...bounds(today) });
export const ranking = {
  draw: () => tip("ranking", "Aqui sobe quem aparece mais!") + list(0),
  ready() {
    // The box goes away when everybody fits on the screen.
    if (!$("#search")) search = "";
    if (!search) return;
    $("#search").value = search;
    narrow();
  },
};
export const friends = {
  draw() {
    section ??= opening();
    return (
      (u.group ? "" : tip("trio", "Monte seu trio! Te mostro como", "team")) +
      (section === 3 && crowd(u) ? classHead(u, 3) + wall(u) : list(section))
    );
  },
  ready: () => section === 3 && visited(),
};
// Hides who does not match what was typed.
function narrow() {
  search = $("#search").value;
  const text = search.toLowerCase().trim();
  const rows = [...document.querySelectorAll("main .player")];
  for (const r of rows)
    r.hidden = !(r.dataset.search || r.textContent)
      .toLowerCase()
      .includes(text);
  $("#empty").hidden = rows.some((r) => !r.hidden);
}
document.addEventListener("input", (e) => {
  if (e.target.id === "search") narrow();
});
document.addEventListener("change", ({ target: t }) => {
  if (t.id === "teamPhoto")
    readPicture(t, (src) => t.isConnected && (teamPhoto = src));
  if (t.id === "groupBy") {
    filter.team = t.selectedIndex === 1;
    return render();
  }
  if (t.id !== "range") return;
  if (t.value === "Intervalo") {
    t.value = filter.mode;
    return askDates(true);
  }
  period({ mode: t.value, anchor: "", end: "" }).catch((err) =>
    toast(excuse(err)),
  );
});
// The rows only change when the server answers, so the period waits with them.
async function period(next) {
  const before = { ...filter };
  Object.assign(filter, next);
  try {
    await reload();
  } catch (e) {
    Object.assign(filter, before);
    if (u) render();
    // Nothing to draw again also leaves the list with what was chosen in it.
    if ($("#range")) $("#range").value = filter.mode;
    throw e;
  }
}
function askDates(custom) {
  const d = bounds(today);
  modal(
    "Período",
    `<form id="dates"><label>${custom ? "De" : "Data"}<input required type="date" name="anchor" max="${today}" value="${d.anchor}"></label>${custom ? `<label>Até<input required type="date" name="end" max="${today}" value="${d.end}"></label>` : ""}<button class="primary">Aplicar</button></form>`,
  );
}
async function show(next) {
  section = next;
  if (!section) {
    section = 1;
    changePage(2);
    return;
  }
  changePage(4);
  track("view", ["Ranking", "Amigos", "Equipe", "Mural"][section]);
  window.scrollTo(0, 0);
  await reload();
}
function editTeam(creating) {
  teamPhoto = "";
  modal(
    creating ? "Criar equipe" : "Gerenciar equipe",
    teamForm(
      me(),
      !creating,
      creating ? [] : u.board.filter((v) => v.teammate && !v.me),
    ),
  );
}
const askMember = (title, kick) => (b) =>
  modal(title, confirmMember(find(b), kick));
const changeMember = (order, done) => async (b) => {
  update(await api("room", { [order]: b.dataset.login }));
  dialog.close();
  toast(done);
};
const invite = (team) => async () => {
  const made = await api("invite", { make: team ? "team" : "friend" });
  modal(
    team ? "Chame pro trio" : "Chame a galera",
    share(me(), team, inviteLink(made.origin || location.origin, made.key)),
  );
};
// Someone tapped an invitation before or after having an account.
let inviteTeam;
export async function answerInvite() {
  if (!u || !inviteKey()) return;
  try {
    const data = await api("invite", { key: inviteKey() });
    inviteTeam = data.team;
    update(await api("me"));
    modal(
      "Chegou convite!",
      invitation(
        u.board.find((a) => a.login === data.login),
        data.team,
      ),
    );
    // Closing it in any way also counts as an answer.
    afterClose(closeInvite);
  } catch (e) {
    // Without a real answer, the invitation waits for the next time.
    if (e.status < 500) closeInvite();
    toast(excuse(e));
  }
}
export const actions = {
  section: (b) => show(Number(b.dataset.i)),
  wall: () => show(3),
  async refresh() {
    await reload();
    toast("Ranking atualizado");
  },
  rankingInfo: () => modal("Ranking", explain("ranking")),
  dates: () => askDates(filter.mode === "Intervalo"),
  roster(b) {
    const members = u.board.filter((v) => v.teamId === Number(b.dataset.id));
    modal(esc(members[0].team), members.map((v) => person(v)).join(""));
  },
  person: (b) => modal("Perfil público", publicProfile(find(b))),
  async friend(b) {
    const { login, action } = b.dataset;
    update(await api("friend", { login, action }));
    dialog.close();
    toast(
      { request: "Pedido enviado!", accept: "Agora vocês são amigos!" }[
        action
      ] || "Lista atualizada",
    );
  },
  reportUser(b) {
    const login = esc(b.dataset.login);
    modal(
      "Denunciar @" + login,
      `<form id="feedback"><input type="hidden" name="kind" value="Denúncia"><input type="hidden" name="target" value="${login}"><label>O que aconteceu?<textarea name="message" required maxlength="1200"></textarea></label><p class="hint">Só o administrador recebe a denúncia.</p><button class="primary">Enviar denúncia</button></form>`,
    );
  },
  create: () => editTeam(true),
  editTeam: () => editTeam(false),
  kick: askMember("Remover do trio?", true),
  transfer: askMember("Passar a liderança?", false),
  kickNow: changeMember("kick", "Pessoa removida da equipe"),
  transferNow: changeMember("transfer", "Liderança passada!"),
  leave: () =>
    modal(
      "Sair da equipe?",
      `<p>Seus treinos continuam com você</p>${me().captain && u.board.filter((v) => v.teammate).length > 1 ? "<p>A liderança passa pra outra pessoa do trio</p>" : ""}<p>Se você for a última pessoa, a equipe acaba e o código para de funcionar</p><button class="primary" data-do="confirm">Sair</button>`,
    ),
  async confirm() {
    update(await api("room", { leave: true }));
    dialog.close();
  },
  shareFriend: invite(false),
  shareTeam: invite(true),
  copy: () => copyField($("#shareUrl"), "Link"),
  async acceptLink() {
    await api("invite", { key: inviteKey(), accept: true });
    goTo(4);
    section = inviteTeam ? 2 : 1;
    update(await api("me"));
    history.replaceState(null, "", location.pathname);
    dialog.close();
    toast("Convite aceito, bora treinar!");
  },
  declineLink() {
    history.replaceState(null, "", location.pathname);
    dialog.close();
  },
};
export const forms = {
  async dates(data) {
    if (data.end && data.anchor > data.end)
      throw Error("A data final não pode vir antes da inicial");
    await period({
      mode: data.end ? "Intervalo" : filter.mode,
      anchor: data.anchor,
      end: data.end || "",
    });
    dialog.close();
  },
  async team(data) {
    update(
      await api("room", {
        [data.mode]: true,
        name: data.name,
        badge: teamPhoto,
        remove: !!data.remove,
      }),
    );
    dialog.close();
  },
  join: async (data) => update(await api("room", data)),
};
