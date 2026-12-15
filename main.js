import {
  filter,
  bounds,
  feedback,
  teamForm,
  share,
  invitation,
} from "./extras.js";
import { dashboard, chart, problemTable } from "./dashboard.js";
import "./extra.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/source-serif-4/latin-700.css";
import "./style.css";
import {
  createIcons,
  House,
  CalendarDays,
  Trophy,
  UserRound,
  Bell,
  SquareTerminal,
  Camera,
  ArrowUpRight,
  Shuffle,
  Flame,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Star,
  ChartNoAxesColumn,
  ImagePlus,
  Plus,
  PartyPopper,
  Users,
} from "lucide";
import { rat, melon } from "./art";
import { shift, streak } from "./dates";
import { choices } from "./problems";
const icons = () =>
  createIcons({
    icons: {
      House,
      CalendarDays,
      Trophy,
      UserRound,
      Bell,
      SquareTerminal,
      Camera,
      ArrowUpRight,
      Shuffle,
      Flame,
      Check,
      X,
      ChevronLeft,
      ChevronRight,
      CodeXml,
      Star,
      ChartNoAxesColumn,
      ImagePlus,
      Plus,
      PartyPopper,
      Users,
    },
  });
const icon = (n) => '<i data-lucide="' + n + '"></i>';
import {
  auth,
  community,
  identity,
  cfUrl,
  publicProfile,
  person,
  proofForm,
  esc,
  options,
} from "./views.js";
import { problemIndex } from "./classify.js";
let section = 0,
  lookup = problemIndex(),
  photoVersion = 0;
const $ = (s) => document.querySelector(s);
const app = $("#app"),
  dialog = $("dialog");
let u,
  days,
  today,
  count,
  month,
  p,
  site = "Todos",
  pool = [],
  remote = [],
  page = 0,
  photo = "",
  timer;
const tabs = ["Início", "Calendário", "Ranking", "Perfil"];
const date = (d) => new Date(d + "T12:00:00Z");
const label = (d) =>
  date(d).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
const plural = (n) => (n === 1 ? "dia" : "dias");
let report, inviteTeam;
const inviteKey = () => location.hash.match(/^#convite=([a-f0-9]{48})$/)?.[1];
function track(kind, detail) {
  if (!u) return;
  fetch("/api/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, detail, screen: tabs[page] }),
    keepalive: true,
  }).catch(() => {});
}
window.addEventListener("error", (e) =>
  track(
    "error",
    (e.error?.name || "Error") + " " + (e.lineno || 0) + ":" + (e.colno || 0),
  ),
);
window.addEventListener("unhandledrejection", () =>
  track("error", "Promise 0:0"),
);
async function openAdmin(refresh, keep = false) {
  const scroll = dialog.scrollTop;
  const query = refresh
    ? new URLSearchParams({ days: $("#period").value, login: $("#who").value })
    : "";
  if (!refresh) track("view", "Administração");
  report = await api("admin?" + query);
  modal("Painel do administrador", dashboard(report));
  if (keep) dialog.scrollTop = scroll;
}
async function welcome() {
  track("view", tabs[page]);
  if (!u || !inviteKey()) return;
  try {
    const data = await api("invite", { key: inviteKey() });
    inviteTeam = data.team;
    update(await api("me"));
    modal(
      "Você recebeu um convite",
      invitation(
        u.board.find((a) => a.login === data.login),
        data.team,
      ),
    );
  } catch (e) {
    toast(e.message);
  }
}
window.addEventListener("hashchange", () => {
  if (u) welcome();
  else showAuth(true);
});
function toast(msg) {
  clearTimeout(timer);
  (dialog.open ? dialog : document.body).append(
    document.querySelector("output"),
  );
  $("output").textContent = msg;
  $("output").hidden = false;
  timer = setTimeout(() => ($("output").hidden = true), 4000);
}
async function api(route, body) {
  const res = await fetch(
    "/api/" +
      route +
      (today && !route.includes("?")
        ? "?" +
          new URLSearchParams({
            from: bounds(today).from,
            to: bounds(today).to,
          })
        : ""),
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await res.json();
  if (res.status === 401 && u) {
    signOut();
    showAuth(false);
  }
  if (!res.ok) throw Error(data.error);
  return data;
}
function update(user) {
  u = user;
  today = u.today;
  month = today.slice(0, 7) + "-01";
  days = new Set(u.logs.map((l) => l.date));
  count = streak(days, today);
  pool = choices(u, site, remote);
  p = pool.find((q) => q.title === p?.title) || pool[0];
  render();
}
const weekNames = ["D", "S", "T", "Q", "Q", "S", "S"];
function home() {
  const done = days.has(today);
  const start = shift(today, -date(today).getUTCDay());
  return `<section class="hero"><div class="scene"><div><small>${icon("flame")} SEQUÊNCIA</small><h1>${count} ${plural(count)}</h1><span>${done ? "Meta de hoje batida!" : count ? "Mantenha o ritmo!" : "Comece hoje!"}</span></div>${rat}</div>
 <button class="week" data-do="1">${weekNames
   .map((w, i) => {
     const d = shift(start, i);
     return `<span class="${d === today ? "now" : ""}">${w}<b class="${days.has(d) ? "hit" : ""}">${days.has(d) ? icon("check") : Number(d.slice(-2))}</b></span>`;
   })
   .join("")}</button></section>
 <div class="heading"><h2>${done ? "Treino extra" : "Desafio do dia"}</h2><button data-do="swap">${icon("shuffle")} Trocar</button></div>
 ${
   p
     ? `<section class="card challenge"><div class="row"><div class="art">${p.name === "Watermelon" ? melon : icon("code-xml")}</div><div><small>${esc(p.s)} · ${p.id}</small><h3>${esc(p.name)}</h3></div></div>
 <div class="tags"><span>${icon("chart-no-axes-column")} ${p.s === "Codeforces" ? "" : "≈ "}${p.r}</span><span>${esc(p.tag)}</span><span>${icon("star")} +10 XP</span></div>
 <a data-do="open" class="external" target="_blank" rel="noopener" href="${p.url}">Abrir no ${p.s} ${icon("arrow-up-right")}</a></section>`
     : "<p>Você terminou esta seleção. Troque de plataforma ou registre outro exercício.</p>"
 }
 <button class="primary" data-do="proof">${icon("camera")} Registrar solução</button>
 <button class="center" data-do="other">Resolvi outro problema</button>`;
}
function calendar() {
  const start = date(month).getUTCDay(),
    logs = u.logs.filter((l) => l.date.startsWith(month.slice(0, 7)));
  let cells = "<span></span>".repeat(start);
  for (let d = month; d.slice(0, 7) === month.slice(0, 7); d = shift(d, 1)) {
    cells += `<button class="${days.has(d) ? "hit" : ""} ${d === today ? "current" : ""}" data-do="date" data-day="${d}" ${days.has(d) ? "" : "disabled"}>${Number(d.slice(-2))}</button>`;
  }
  return `<h1>Calendário</h1><section class="card"><div class="heading"><button aria-label="Mês anterior" data-do="prev">${icon("chevron-left")}</button><strong>${label(month)}</strong><button aria-label="Mês seguinte" data-do="next">${icon("chevron-right")}</button></div><div class="grid">${weekNames.map((n) => "<b>" + n + "</b>").join("")}${cells}</div></section><h2>Treinos do mês</h2><p>${new Set(logs.map((l) => l.date)).size} dias ativos · ${logs.length * 10} XP</p>${logs.map((l) => `<button class="line" data-do="view" data-id="${l.n}"><span>${l.date.slice(-2)} · ${esc(l.title)}<em>${esc(l.category)}</em></span> ${icon("camera")}</button>`).join("") || "<p>Seus registros vão aparecer aqui.</p>"}`;
}
function ranking() {
  return community(u, section, { ...filter, ...bounds(today) });
}
function profile() {
  return `<div class="heading"><h1>Perfil</h1><button data-do="logout">Sair</button></div>
${u.admin ? '<button class="external space" data-do="admin">Painel do administrador</button>' : u.canClaim ? '<button class="external space" data-do="claim">Ativar meu acesso de administrador</button>' : ""}
${identity(u.board.find((a) => a.me))}
<div class="switch"><button data-do="goFriends">Amigos</button><button data-do="goTeam">Minha equipe</button></div>
<section class="card"><small>${icon("star")} ${u.logs.length * 10} XP · ${days.size} DIAS ATIVOS</small><h2>${count >= 30 ? "Maratonista" : count >= 7 ? "Uma semana firme" : days.size ? "Primeiro passo" : "Primeira conquista"}</h2>${!days.size ? "Registre sua primeira solução." : count < 7 ? "Próxima meta · 7 dias seguidos" : count < 30 ? "Próxima meta · 30 dias seguidos" : "30 dias de treino conquistados!"}</section>
 <button class="center" data-do="feedback">Feedback e GitHub ↗</button><form id="profile"><label>Seu nome no ranking<input required name="name" maxlength="24" value="${esc(u.name)}"></label>
 <label>Perfil do Codeforces (opcional)<input name="handle" autocapitalize="none" placeholder="https://codeforces.com/profile/…" value="${u.handle ? esc(cfUrl(u)) : ""}"></label>
<label>Foto pública<select name="picture"><option value="cf">Foto do Codeforces</option><option value="rat" ${u.handle && !u.avatar ? "selected" : ""}>Ratinho do CodeRats</option></select></label>
 <label>Rating de treino<input name="rating" type="number" min="0" max="5000" required value="${u.rating}"></label>
 <p>Comece com 800 se for iniciante. Ao salvar, o rating público do Codeforces tem prioridade, se disponível. Os níveis de AtCoder e beecrowd são estimativas.</p>
 <button class="primary">Salvar perfil</button></form><button class="center" data-do="bell">${icon("bell")} Lembrete diário</button>`;
}
function render() {
  app.innerHTML = `<header><button data-do="0">${icon("square-terminal")}CodeRats</button><button aria-label="Lembrete" data-do="bell">${icon("bell")}</button></header>
 <main>${[home, calendar, ranking, profile][page]()}</main>
 <nav>${tabs.map((t, i) => `<button data-do="${i}" class="${page === i ? "active" : ""}">${icon(["house", "calendar-days", "trophy", "user-round"][i])}${t}</button>`).join("")}</nav>`;
  icons();
}
function modal(title, body) {
  document.body.append(document.querySelector("output"));
  dialog.classList.toggle("expanded", title === "Painel do administrador");
  dialog.innerHTML = `<div class="heading"><h2>${title}</h2><button data-do="close" aria-label="Fechar">${icon("x")}</button></div>${body}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  icons();
}
function infer() {
  const f = $("#log");
  if (!f) return;
  const value = f.elements.title.value.trim();
  const q = lookup(value);
  const select = f.elements.category;
  if (q || !select.dataset.manual) select.value = q?.tag || "";
  $("#match").textContent = q
    ? q.title +
      " · " +
      (q.r || "Nível livre") +
      " · " +
      [...new Set([q.tag, ...q.tags])].join(", ")
    : "Ex.: 4A, ABC086 A ou beecrowd 1001. Se não encontrarmos, escolha a categoria.";
}
function proof(other) {
  track("view", "Solução");
  photo = "";
  modal("Registrar solução", proofForm(other ? null : p, u.handle));
  infer();
}
document.addEventListener("input", (e) => {
  if (e.target.matches("#log [name=title]")) infer();
  if (e.target.matches("#log select")) e.target.dataset.manual = "1";
  if (e.target.id === "search") {
    const rows = [...document.querySelectorAll(".player")];
    rows.forEach(
      (r) =>
        (r.hidden = !r.textContent
          .toLowerCase()
          .includes(e.target.value.toLowerCase().trim())),
    );
    $("#empty").hidden = rows.some((r) => !r.hidden);
  }
});
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.(".avatar img")) e.target.remove();
  },
  true,
);
document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.id === "problemOrder") {
    $("#problemRows").innerHTML = problemTable(report, t.selectedIndex === 1);
    return;
  }
  if (["period", "who"].includes(t.id)) {
    openAdmin(true).catch((err) => toast(err.message));
    return;
  }
  if (t.id === "range" || t.id === "groupBy") {
    if (t.id === "range") {
      filter.mode = t.value;
      filter.anchor = "";
      filter.end = "";
    } else filter.team = t.selectedIndex === 1;
    api("me")
      .then(update)
      .catch((err) => toast(err.message));
    return;
  }
  if (!["file", "camera", "teamPhoto"].includes(e.target.id)) return;
  const version = ++photoVersion;
  const file = e.target.files[0],
    form = e.target.form;
  photo = "";
  form.querySelector(".primary").disabled = true;
  form.querySelector("img").hidden = true;
  if (!file) return;
  try {
    const img = await createImageBitmap(file),
      c = document.createElement("canvas");
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    c.width = img.width * scale;
    c.height = img.height * scale;
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    img.close();
    if (
      version !== photoVersion ||
      !form.isConnected ||
      file !== e.target.files[0]
    )
      return;
    photo = c.toDataURL("image/jpeg", 0.85);
    Object.assign(form.querySelector("img"), { src: photo, hidden: false });
    form.querySelector(".primary").disabled = false;
  } catch {
    track("error", "Imagem 0:0");
    toast("Use uma imagem JPG ou PNG válida.");
  }
});
async function action(a, b) {
  if (!a) return;
  if (a === "login" || a === "register") return showAuth(a === "register");
  if (a === "logout") {
    await api("logout", {});
    signOut();
    return showAuth(false);
  }
  if (a === "claim")
    return modal(
      "Administração",
      "<p>Vincular o único painel administrativo à conta @" +
        u.login +
        '? Essa escolha fica salva no servidor.</p><button class="primary" data-do="activate">Confirmar minha conta</button>',
    );
  if (a === "activate") {
    update(await api("claim", {}));
    dialog.close();
    a = "admin";
  }
  if (a === "admin" || a === "adminRefresh")
    return openAdmin(a === "adminRefresh");
  if (a === "metric") {
    dialog
      .querySelectorAll(".kpis button")
      .forEach((v) => v.classList.toggle("picked", v === b));
    $("#plot").innerHTML = chart(report, +b.dataset.i);
    return;
  }
  if (a === "bar") {
    $("#point").textContent = b.title;
    return;
  }
  if (a === "filterUser") {
    $("#who").value = b.dataset.login;
    return openAdmin(true);
  }
  if (a === "resolve") {
    await api("resolve", { n: b.dataset.n, done: b.dataset.done === "0" });
    return openAdmin(true, true);
  }
  if (a === "feedback") {
    track("view", "Feedback");
    return modal("Feedback do projeto", feedback());
  }
  if (a === "open") {
    track("open", p.title);
    return;
  }
  if (a === "roster") {
    const members = u.board.filter((v) => v.teamId === Number(b.dataset.id));
    return modal(esc(members[0].team), members.map((v) => person(v)).join(""));
  }
  if (a === "create" || a === "editTeam") {
    photo = "";
    return modal(
      a === "create" ? "Criar equipe" : "Editar equipe",
      teamForm(
        u.board.find((v) => v.me),
        a === "editTeam",
      ),
    );
  }
  if (a === "shareFriend" || a === "shareTeam") {
    const team = a === "shareTeam",
      invite = await api("invite", { make: team ? "team" : "friend" });
    return modal(
      team ? "Convidar para a equipe" : "Convite de amizade",
      share(
        u.board.find((v) => v.me),
        team,
        (invite.origin || location.origin) + "/#convite=" + invite.key,
      ),
    );
  }
  if (a === "copy") {
    const inp = $("#shareUrl");
    inp.select();
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(inp.value);
      else if (!document.execCommand("copy")) throw Error();
      toast("Link copiado!");
    } catch {
      toast("Link selecionado. Use a opção Copiar do celular.");
    }
    return;
  }
  if (a === "acceptLink" || a === "declineLink") {
    if (a === "acceptLink") {
      await api("invite", { key: inviteKey(), accept: true });
      page = 2;
      section = inviteTeam ? 2 : 1;
      update(await api("me"));
    }
    history.replaceState(null, "", location.pathname);
    dialog.close();
    if (a === "acceptLink") toast("Convite aceito!");
    return;
  }
  if (a === "section" || a === "goFriends" || a === "goTeam") {
    section = a === "section" ? Number(b.dataset.i) : a === "goFriends" ? 1 : 2;
    page = 2;
    track("view", ["Ranking", "Amigos", "Equipe"][section]);
    update(await api("me"));
    window.scrollTo(0, 0);
    return;
  }
  if (a === "person")
    return modal(
      "Perfil público",
      publicProfile(u.board.find((v) => v.login === b.dataset.login)),
    );
  if (a === "friend") {
    update(
      await api("friend", { login: b.dataset.login, action: b.dataset.action }),
    );
    dialog.close();
    toast(
      b.dataset.action === "request"
        ? "Pedido enviado."
        : b.dataset.action === "accept"
          ? "Amizade confirmada!"
          : "Lista atualizada.",
    );
    return;
  }
  if (a === "recent") {
    b.disabled = true;
    try {
      const ids = await api("recent");
      if (b.isConnected)
        $("#matches").innerHTML =
          ids
            .map(
              (id) =>
                `<button class="line" type="button" data-do="pick" data-code="${esc(id)}">${esc(lookup(id)?.title || id)}</button>`,
            )
            .join("") || "<p>Nenhum aceite nas últimas 100 submissões.</p>";
    } finally {
      b.disabled = false;
    }
    return;
  }
  if (a === "pick") {
    $("#log").elements.title.value = b.dataset.code;
    $("#matches").innerHTML = "";
    infer();
    return;
  }

  if (/^[0-3]$/.test(a)) {
    page = Number(a);
    track("view", tabs[page]);
    if (page === 2) section = 0;
    render();
    window.scrollTo(0, 0);
    if (page >= 2) update(await api("me"));
  } else if (a === "close") dialog.close();
  else if (a === "proof" || a === "other") proof(a === "other" || !p);
  else if (a === "swap") {
    modal(
      "Trocar desafio",
      `<p>Escolha uma plataforma para receber outra sugestão perto do seu rating de ${u.rating}.</p>` +
        ["Todos", "Codeforces", "AtCoder", "beecrowd"]
          .map(
            (s) =>
              `<button class="line" data-do="choose" data-site="${s}">${s} ${icon("chevron-right")}</button>`,
          )
          .join(""),
    );
  } else if (a === "choose") {
    const next = choices(u, b.dataset.site, remote);
    if (!next.length)
      return toast("Seleção concluída. Escolha outra plataforma.");
    site = b.dataset.site;
    pool = next;
    const near = pool.slice(
      0,
      Math.max(
        2,
        pool.filter((q) => q.distance <= pool[0].distance + 100).length,
      ),
    );
    p = near[(near.findIndex((q) => q.title === p?.title) + 1) % near.length];
    dialog.close();
    render();
  } else if (a === "bell")
    modal(
      "Lembrete diário",
      `<form id="alarm"><p>Escolha um horário e importe o arquivo na agenda do celular para receber um alerta todos os dias.</p><label>Horário<input type="time" name="time" required value="19:00"></label><button class="primary">Baixar lembrete (.ics)</button></form>`,
    );
  else if (a === "prev" || a === "next") {
    month = shift(month, a === "prev" ? -1 : 31).slice(0, 7) + "-01";
    render();
  } else if (a === "date" || a === "view")
    modal(
      "Treinos",
      u.logs
        .filter((l) =>
          a === "date"
            ? l.date === b.dataset.day
            : l.n === Number(b.dataset.id),
        )
        .map(
          (l) =>
            `<h3>${esc(l.title)}</h3><p class="hint">${esc(l.source)} ${l.level ? "· " + l.level : ""} · ${esc(l.tags.join(", "))}</p>
 ${l.url ? `<a class="cf" href="${esc(l.url)}" target="_blank" rel="noopener">Abrir exercício ↗</a>` : ""}
 <form id="edit${l.n}"><input type="hidden" name="n" value="${l.n}"><label>Categoria<select name="category">${options(l.category)}</select></label><button class="external space">Atualizar categoria</button></form><img alt="Registro" src="/api/photo/${l.n}">`,
        )
        .join(""),
    );
  else if (a === "refresh") {
    update(await api("me"));
    toast("Ranking atualizado.");
  } else if (a === "leave")
    modal(
      "Sair da equipe?",
      `<p>Seu histórico pessoal será mantido. Se você for o último integrante, o código deixará de funcionar.</p><button class="primary" data-do="confirm">Sair</button>`,
    );
  else if (a === "confirm") {
    update(await api("room", { leave: true }));
    dialog.close();
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (b) action(b.dataset.do, b).catch((err) => toast(err.message));
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target,
    b = f.querySelector("button:not([type=button])"),
    data = Object.fromEntries(new FormData(f));
  b.disabled = true;
  try {
    if (f.id === "dates") {
      if (filter.mode === "Intervalo" && data.anchor > data.end)
        throw Error("Escolha uma data final após a inicial.");
      filter.anchor = data.anchor;
      filter.end = data.end || "";
      update(await api("me"));
    } else if (f.id === "team") {
      update(
        await api("room", {
          [data.mode]: true,
          name: data.name,
          badge: photo,
          remove: !!data.remove,
        }),
      );
      dialog.close();
    } else if (f.id === "feedback") {
      await api("feedback", data);
      dialog.close();
      toast("Obrigado pelo feedback!");
    } else if (["register", "login"].includes(f.id)) {
      const account = await api(f.id, data);
      update(account);
      welcome();
      loadCatalog();
      window.scrollTo(0, 0);
    } else if (f.id.startsWith("edit")) {
      update(await api("category", data));
      dialog.close();
      toast("Categoria atualizada.");
    } else if (f.id === "alarm") {
      const start =
        today.replaceAll("-", "") + "T" + data.time.replace(":", "") + "00";
      const stamp =
        new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
      const ics = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//CodeRats//Treino//PT",
        "BEGIN:VEVENT",
        "UID:daily-" + start + "@coderats",
        "DTSTAMP:" + stamp,
        "DTSTART:" + start,
        "DURATION:PT15M",
        "RRULE:FREQ=DAILY",
        "SUMMARY:CodeRats · Hora do desafio",
        "URL:" + location.origin,
        "BEGIN:VALARM",
        "TRIGGER:PT0M",
        "ACTION:DISPLAY",
        "DESCRIPTION:Resolva um exercício hoje!",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n");
      const a = document.createElement("a");
      a.download = "CodeRats.ics";
      a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      dialog.close();
    } else if (f.id === "log") {
      if (!photo) throw Error("Escolha uma imagem.");
      update(await api("log", { ...data, photo }));
      photo = "";
      modal(
        "Parabéns! +10 XP",
        rat +
          `<h2>${count} ${plural(count)} de sequência</h2><p>Meta de hoje concluída. Que tal resolver dois amanhã?</p><button class="primary" data-do="close">Continuar</button>`,
      );
    } else if (f.id === "profile") {
      const user = await api("profile", data);
      p = null;
      site = "Todos";
      update(user);
      toast("Perfil salvo. Sugestões ajustadas!");
    } else update(await api("room", data));
  } catch (err) {
    toast(err.message);
  } finally {
    b.disabled = false;
  }
});
function showAuth(create) {
  app.innerHTML = auth(create);
  if (inviteKey())
    $(".welcome").insertAdjacentHTML(
      "afterend",
      '<p class="card">Você recebeu um convite do CodeRats. Crie uma conta ou entre para ver e aceitar.</p>',
    );
  icons();
}
function signOut() {
  u = null;
  report = null;
  today = null;
  Object.assign(filter, { mode: "Mês", team: false, anchor: "", end: "" });
  page = section = 0;
  p = null;
  photo = "";
  site = "Todos";
  dialog.close();
  dialog.innerHTML = "";
  document.body.append(outputNode);
}
const outputNode = $("output");
dialog.addEventListener("close", () => {
  if (!dialog.open) {
    if (dialog.querySelector("[data-do=acceptLink]"))
      history.replaceState(null, "", location.pathname);
    document.body.append(outputNode);
    dialog.innerHTML = "";
    photo = "";
  }
});
async function loadCatalog() {
  try {
    const all = await api("catalog");
    lookup = problemIndex(all);
    remote = all.filter(
      ([, r, , , , labels]) => r && !labels.includes("Interativo"),
    );
    if (!u) return;
    if (
      $("#log")?.isConnected &&
      dialog.open &&
      !$("#log").elements.category.dataset.manual
    )
      infer();
    if (!dialog.open && page === 0 && (!p || p.distance > 0)) {
      p = null;
      update(u);
    }
  } catch {
    if (u) toast("Usando a seleção local de problemas.");
  }
}
async function init() {
  try {
    update(await api("me"));
    welcome();
    loadCatalog();
  } catch (e) {
    if (e.message === "Entre na sua conta.") showAuth(true);
    else
      app.innerHTML =
        '<p>Sem conexão com o servidor. <a href="/">Tentar de novo</a></p>';
  }
}
init();
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && u && !dialog.open)
    api("me")
      .then((data) => {
        if (u && (data.today !== today || page === 2)) update(data);
      })
      .catch((err) => toast(err.message));
});
