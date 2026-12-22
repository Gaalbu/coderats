// "Perfil" and what is behind it: settings, judge accounts, achievements and
// the summary of the week.
import { portrait } from "../art.js";
import { feedback } from "../extras.js";
import { endGuide } from "../guide.js";
import { icon } from "../icons.js";
import { native } from "../native.js";
import { sampleWeek, shareWeek } from "../study.js";
import { plural } from "../text.js";
import { achievements, feats, tiers } from "../training.js";
import { esc, honor, identity, menuItem } from "../views.js";
import { tip } from "./coach.js";
import { forgetPast, startOver } from "./daily.js";
import { $, dialog, modal, toast } from "./dom.js";
import { readPicture } from "./photos.js";
import { readAgain } from "./register.js";
import { api, track } from "./server.js";
import { connector, days, today, u, update } from "./state.js";
import { font, theme, themes } from "./theme.js";
let ownPhoto = "";
// Whoever loses the password without a code has to ask the administrator.
const rescueTip = () =>
  u.rescue
    ? ""
    : tip(
        "codigo" + today.slice(0, 7),
        "E se esquecer a senha? Crie seu código",
        "",
        "rescue",
      );
export const screen = {
  draw: () => `<div class="pageHead"><h1>Perfil</h1><button data-do="settings" aria-label="Configurações">${icon("settings")}</button></div>
 ${tip("perfil", "Deixa com a sua cara! Te mostro", "profile") || rescueTip()}
 ${identity(
   u.board.find((a) => a.me),
   true,
 )}
 <section class="profileMenu">${menuItem("1", "Calendário", "calendar-days")}${menuItem("trail", "Trilha", "chart-no-axes-column")}${menuItem("study", "Caderno", "code-xml")}${menuItem("week", "Resumo semanal", "calendar-clock")}${menuItem("titles", "Conquistas", "trophy")}${menuItem("everything", "O que dá pra fazer", "info")}</section>`,
};
const installable =
  !native &&
  /Android|iPhone|iPad/.test(navigator.userAgent) &&
  !window.matchMedia?.("(display-mode: standalone)").matches;
// Marks the chosen one without drawing the settings again.
function mark(b) {
  for (const other of b.parentNode.children) {
    other.setAttribute("aria-pressed", other === b);
    other.classList.toggle("active", other === b);
  }
}
function settings() {
  const now = theme(),
    type = font();
  const pick = (action, v, on, body) =>
    `<button data-do="${action}" data-v="${v}" aria-pressed="${on}" class="${on ? "active" : ""}">${body}</button>`;
  const sample = (...names) =>
    `<span>${names.map((n) => `<i data-theme="${n}"></i>`).join("")}</span>`;
  modal(
    "Configurações",
    `<div class="themes" role="group" aria-label="Tema">${pick("theme", "system", now === "system", sample("light", "dark") + "Auto")}${Object.entries(
      themes,
    )
      .map(([v, [name]]) => pick("theme", v, now === v, sample(v) + name))
      .join("")}</div>
 <div class="switch" role="group" aria-label="Fonte">${pick("font", "sans", type === "sans", "Padrão")}${pick("font", "serif", type === "serif", "Com serifa")}</div>
 ${menuItem("editProfile", "Editar perfil", "user-round")}
 ${u.handle && !u.verified ? menuItem("verify", "Confirmar Codeforces", "shield-check") : ""}
 ${u.atHandle && !u.atVerified ? menuItem("verifyAt", "Confirmar AtCoder", "shield-check") : ""}
 ${u.csesUser ? menuItem("leaveCses", "Desconectar CSES · " + esc(u.csesUser), "unplug") : menuItem("verifyCses", "Conectar CSES", "shield-check")}
 ${menuItem("password", "Trocar senha", "key-round")}
 ${menuItem("rescue", "Código de recuperação", "life-buoy")}
 ${menuItem("bell", "Lembretes", "bell")}
 ${installable ? `<a class="menuItem" href="/instalar">${icon("smartphone")}<span>Instalar no celular</span>${icon("chevron-right")}</a>` : ""}
 ${menuItem("guides", "Tutoriais", "party-popper")}
 ${menuItem("feedback", "Feedback e GitHub", "star")}
 <button class="center" data-do="logout">Sair da conta</button>
 <div class="legal"><a href="/privacidade">Privacidade</a><button data-do="erase">Excluir conta</button></div>`,
  );
}
function editProfile() {
  const pick = (v, art, name, tag = "button") =>
    `<${tag} ${tag === "button" ? 'type="button" data-do="pic"' : ""} data-v="${v}" class="pic ${u.picture === v ? "active" : ""}"><span class="avatar">${art}</span>${name}`;
  const own = u.picture === "own";
  return `<form id="profile"><input type="hidden" name="picture" value="${u.picture}"><div class="pics">
 ${pick("own", `${icon("image-plus")}<img alt="" ${own ? `src="${esc(u.avatar)}"` : "hidden"}>`, own ? "Trocar foto" : "Sua foto", "label")}<input id="ownPhoto" type="file" accept="image/*"></label>
 ${u.handle ? pick("cf", u.cfPhoto ? `<img alt="" referrerpolicy="no-referrer" src="${esc(u.cfPhoto)}">` : icon("code-xml"), "Codeforces") + "</button>" : ""}
 ${pick("rat", portrait, "Pingo")}</button></div>
 <label>Nome<input required name="name" maxlength="24" value="${esc(u.name)}"></label>
 <label>Codeforces<input name="handle" autocapitalize="none" placeholder="Usuário ou link" value="${esc(u.handle)}"></label>
 <label>AtCoder<input name="atHandle" autocapitalize="none" placeholder="Usuário ou link" value="${esc(u.atHandle)}"></label>
 <label>Rating<select name="ratingFrom"><option value="cf">Seguir o Codeforces</option><option value="own" ${u.ratingFrom === "own" ? "selected" : ""}>Definir na mão</option></select></label>
 <label id="ownRating" ${u.ratingFrom === "own" ? "" : "hidden"}>Começar em<input name="rating" type="number" min="0" max="5000" required value="${u.rating}"></label>
 <button class="primary">Salvar</button></form>`;
}
function pickPicture(v) {
  $("#profile").elements.picture.value = v;
  document
    .querySelectorAll(".pic")
    .forEach((p) => p.classList.toggle("active", p.dataset.v === v));
}
// In each tier, unlocked first and then the ones closest to the goal.
function trophies() {
  const mine = u.board.find((a) => a.me),
    me = { ...mine, ...feats(u.logs, u.habit.best) };
  const list = achievements
    .map((t) => ({ ...t, n: t.read(me) }))
    .sort((a, b) => Math.min(1, b.n / b.goal) - Math.min(1, a.n / a.goal));
  const won = (t) => t.n >= t.goal;
  const about = (t) => `<b>${t.name}</b><em>${t.goal} ${t.unit}</em>`;
  const row = (t) => {
    const on = mine.titleBadge === t.name;
    return won(t)
      ? `<button class="won" data-do="wear" data-title="${t.name}" aria-pressed="${on}">${icon(t.tier === 3 ? "crown" : "trophy")}<span>${about(t)}</span>${on ? "<small>Em uso</small>" : ""}</button>`
      : `<div>${icon("lock")}<span>${about(t)}<progress max="${t.goal}" value="${t.n}" aria-label="${t.n} de ${t.goal}"></progress></span><small>${t.n}/${t.goal}</small></div>`;
  };
  return `<p class="worn">${honor(mine.titleBadge) || (list.some(won) ? "Toque em uma conquista sua pra usar como título" : "A primeira vem com o primeiro balão!")}</p>${tiers
    .map((name, tier) => {
      const group = list.filter((t) => t.tier === tier);
      return `<h3>${name}<small>${group.filter(won).length} de ${group.length}</small></h3><div class="trophies t${tier}">${group.map(row).join("")}</div>`;
    })
    .join("")}`;
}
document.addEventListener("input", ({ target: t }) => {
  // Someone who just typed a Codeforces account most likely wants its rating.
  if (!t.matches("#profile [name=handle]") || u.handle) return;
  const from = t.form.elements.ratingFrom;
  from.value = t.value.trim() ? "cf" : "own";
  $("#ownRating").hidden = from.value === "cf";
});
document.addEventListener("change", async ({ target: t }) => {
  if (t.name === "ratingFrom") $("#ownRating").hidden = t.value === "cf";
  if (t.id !== "ownPhoto" || !t.files[0]) return;
  const img = t.form.querySelector("img"),
    before = img.src;
  const read = await readPicture(t, (src) => {
    if (!src || !t.isConnected) return;
    ownPhoto = src;
    pickPicture("own");
  });
  if (read === false) img.hidden = !before;
});
// The code proves who owns the account: it goes in the profile over there.
const ask = (site, where, link, check) => async () => {
  const { challenge } = await api("verify", {
    start: true,
    ...(site === "AtCoder" && { site }),
  });
  modal(
    "Confirmar " + site,
    `<p>Na conta <b>${esc(site === "AtCoder" ? u.atHandle : u.handle)}</b>, cole este código em ${where} e salve</p><input readonly aria-label="Código" value="${challenge}"><a class="center" href="${link}" target="_blank" rel="noopener">Editar perfil no ${site} ↗</a><button class="primary" data-do="${check}">Já salvei, confirmar</button>`,
    "code",
  );
};
const check = (body, done) => async () => {
  const user = await api("verify", body);
  readAgain();
  update(user);
  if (dialog.open) dialog.close();
  toast(done);
};
const week = (send) => async () => {
  const msg = await shareWeek(u, send);
  if (msg) toast(msg);
};
export const actions = {
  settings,
  theme(b) {
    theme(b.dataset.v);
    mark(b);
  },
  font(b) {
    font(b.dataset.v);
    mark(b);
  },
  editProfile() {
    ownPhoto = "";
    modal("Editar perfil", editProfile());
  },
  pic: (b) => pickPicture(b.dataset.v),
  accounts: () =>
    modal(
      "Conectar conta",
      ["Codeforces", "AtCoder", "CSES"]
        .map((s) => menuItem(connector(s), s, "shield-check"))
        .join(""),
      "accounts",
    ),
  verify: ask(
    "Codeforces",
    "First name ou Last name",
    "https://codeforces.com/settings/social",
    "checkCF",
  ),
  verifyAt: ask(
    "AtCoder",
    "Affiliation",
    "https://atcoder.jp/settings",
    "checkAt",
  ),
  async verifyCses() {
    const { url } = await api("verify", { start: true, site: "CSES" });
    modal(
      "Conectar CSES",
      `<a class="center" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Autorizar no CSES ↗</a><p class="hint">A permissão do CSES também deixa enviar soluções, mas o ACaí só lê seus envios</p><button class="primary" data-do="checkCses">Já autorizei, conectar</button>`,
      "cses",
    );
  },
  checkCF: check({}, "Conta confirmada! Já pode voltar seu nome no Codeforces"),
  checkAt: check(
    { site: "AtCoder" },
    "Conta confirmada! Já pode voltar seu perfil no AtCoder",
  ),
  checkCses: check(
    { site: "CSES", leave: false },
    "CSES conectado! Seus ACs agora valem sem foto",
  ),
  leaveCses: check({ site: "CSES", leave: true }, "CSES desconectado"),
  feedback() {
    track("view", "Feedback");
    modal("Feedback do projeto", feedback());
  },
  week: () => modal("Resumo semanal", sampleWeek(u, native)),
  shareWeek: week(true),
  saveWeek: week(false),
  titles: () =>
    modal(
      "Conquistas",
      `<p>Recorde de ${plural(u.habit.best, "dia", "dias")} · ${plural(days.size, "dia ativo", "dias ativos")}</p><div id="shelf">${trophies()}</div>`,
      "titles",
    ),
  // The one already in use goes back to the shelf.
  async wear(b) {
    const { title } = b.dataset,
      on = u.board.find((a) => a.me).titleBadge !== title;
    update(await api("title", { title: on ? title : "" }));
    const shelf = $("#shelf");
    if (shelf) {
      shelf.innerHTML = trophies();
      shelf.querySelector(`[data-title="${title}"]`).focus();
    } else if (b.isConnected) {
      b.remove();
      $("dialog .primary").focus();
    }
    toast(on ? "Título no ranking!" : "Título guardado");
  },
};
export const forms = {
  async feedback(data) {
    await api("feedback", data);
    endGuide();
    dialog.close();
    toast(
      data.kind === "Denúncia"
        ? "Denúncia enviada para análise"
        : "Valeu pelo feedback!",
    );
  },
  async profile(data) {
    if (data.ratingFrom === "cf" && !data.handle.trim())
      throw Error(
        "Coloque seu usuário do Codeforces pra seguir o rating de lá",
      );
    const user = await api("profile", {
      ...data,
      photo: data.picture === "own" ? ownPhoto : "",
    });
    startOver();
    const changed = user.handle !== u.handle,
      moved = user.atHandle !== u.atHandle;
    update(user);
    if (changed) forgetPast();
    if (changed || moved) readAgain(true);
    if ((changed && user.handle && !user.verified) || (moved && user.atHandle))
      settings();
    else dialog.close();
    toast("Perfil salvo!");
  },
};
