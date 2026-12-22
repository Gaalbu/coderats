import { problemIndex, handleOf, categories, family } from "./classify.js";
import { decent, indecent } from "./moderation.js";
import { plan } from "./native.js";
import { share } from "./extras.js";
import { auth } from "./views.js";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { testEnv } from "./test-env.js";
import {mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {once} from "node:events";
import {DatabaseSync} from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import sharp from "sharp";
import { shift, streak } from "./dates.js";
import { choices } from "./problems.js";
import { fresh, matching, picker, surprise } from "./picker.js";
test("sequência atravessa o ano e preserva ontem até o fim do dia", () => {
  const days = new Set(["2025-12-31", "2026-01-01"]);
  assert.equal(streak(days, "2026-01-02"), 2);
  // The two weekly shields hold the 2nd and the 3rd, and the 4th ends it.
  assert.equal(streak(days, "2026-01-03"), 2);
  assert.equal(streak(days, "2026-01-04"), 2);
  assert.equal(streak(days, "2026-01-05"), 0);
  assert.equal(shift("2024-03-01", -1), "2024-02-29");
});
test("filtra por nível, site e histórico", () => {
  const user = { logs: [], rating: 800 };
  const q = choices(user, "Todos")[0];
  assert.equal(q.name, "Watermelon");
  user.logs.push({ title: q.title });
  assert.notEqual(choices(user, "Todos")[0].name, q.name);
  user.rating = 1400;
  assert.equal(choices(user, "AtCoder")[0].name, "Knapsack 1");
});
test("seletor traz muitos problemas do nível, de todas as plataformas", () => {
  const pool = choices({ logs: [], rating: 800 }, "Todos");
  const find = (filters) => matching(pool, { ...fresh(), ...filters }, 800);
  for (const [site, level, least] of [
    ["AtCoder", 800, 30],
    ["beecrowd", 800, 30],
    ["CSES", 1400, 20],
  ]) {
    const easy = find({ site, level: String(level) });
    assert.ok(easy.length >= least, site);
    assert.ok(easy.every((q) => q.s === site && q.r === level));
  }
  assert.equal(new Set(pool.map((q) => q.url)).size, pool.length);
  assert.deepEqual(
    new Set(find({}).slice(0, 4).map((q) => q.s)),
    new Set(["Codeforces", "AtCoder", "beecrowd", "CSES"]),
  );
  assert.equal(find({ text: "agua doce" }).length, 0);
  assert.equal(find({ text: "area do circulo" })[0].id, "1002");
  assert.equal(find({ text: "codeforces 4A" })[0].name, "Watermelon");
  assert.ok(
    find({ tag: "Grafos" }).every((q) => q.tags.includes("Grafos")),
  );
  const [first, second] = pool;
  assert.equal(surprise([first, second], first.title), second);
  assert.equal(surprise([first], first.title), undefined);
});
test("a lista do CSES vem inteira e mostra quanto já foi feito", () => {
  const user = { logs: [], rating: 1400 };
  const all = choices(user, "CSES");
  assert.equal(all.length, 400);
  assert.ok(all.every((q) => categories.includes(q.tag)));
  assert.ok(all.every((q) => q.r % 100 === 0 && q.r >= 800));
  user.logs.push({ title: all[0].title });
  const html = picker(choices(user, "Todos"), { ...fresh(), site: "CSES" }, 1400);
  assert.match(html, /1 de 400 feitas/);
  assert.doesNotMatch(
    picker(choices(user, "Todos"), fresh(), 1400),
    /das 400/,
  );
});
test("identifica URLs, códigos, nomes e categorias", () => {
  const find = problemIndex();
  for (const v of [
    "4A",
    "cf 4a",
    "Watermelon",
    "https://codeforces.com/contest/4/problem/A?x=1",
    "https://codeforces.com/problemset/problem/4/A",
  ])
    assert.equal(find(v).tag, "Matemática");
  assert.equal(find("abc086_a").name, "Product");
  assert.equal(
    find("https://judge.beecrowd.com/pt/problems/view/1001").s,
    "beecrowd",
  );
  for (const v of [
    "cses 1068",
    "Weird Algorithm",
    "https://cses.fi/problemset/task/1068/",
  ])
    assert.equal(find(v).title, "CSES 1068 · Weird Algorithm");
  // The same number exists in both sites.
  assert.equal(find("1068").s, "beecrowd");
  assert.equal(handleOf("https://codeforces.com/profile/tourist/"), "tourist");
  assert.throws(() => handleOf("https://other.com/profile/tourist"));
});
test("cada categoria tem uma cor de balão", () => {
  assert.equal(family("Árvores"), "graph");
  assert.equal(family("Outros"), "code");
  const colors = new Set(categories.map(family));
  assert.deepEqual([...colors].sort(), [
    "code",
    "data",
    "dp",
    "graph",
    "math",
    "text",
  ]);
});
test("barra nomes obscenos sem pegar nomes comuns", () => {
  for (const name of [
    "Caralho",
    "c4r4lh0",
    "B U C E T A",
    "puta_123",
    "Pútaaa",
    "xXpornXx",
    "fuuuck",
  ])
    assert.equal(decent(name), false, name);
  for (const name of [
    "Computador",
    "Paula Cunha",
    "Nazira",
    "Acumuladores",
    "Cássio Pinto",
    "Deputado",
    "Ratos do Segfault",
    "Nigéria",
    "ana_2004",
    "O(n log n)",
  ])
    assert.equal(decent(name), true, name);
});
test("ACaí aparece na instalação, no login e nos convites de amigos e equipe", () => {
  const manifest = JSON.parse(
    readFileSync("dist/assets/app.webmanifest", "utf8"),
  );
  assert.equal(manifest.name, "ACaí");
  assert.equal(manifest.short_name, "ACaí");
  assert.equal(
    JSDOM.fragment(auth(false)).querySelector("header").textContent,
    "ACaí",
  );
  const url = "https://example.org/?invite=123";
  for (const team of [false, true]) {
    const html = share({ name: "Lia", team: "Trio" }, team, url);
    const link = JSDOM.fragment(html).querySelector("a").href;
    const message = new URL(link).searchParams.get("text");
    assert.ok(message.endsWith(" no ACaí! " + url));
  }
});
test("lembrete do app pula o dia treinado e horários que já passaram", () => {
  const at = (hour) => new Date("2026-03-10T" + hour + ":00");
  const fresh = plan("18:00", "2026-03-10", false, at("09:00"));
  assert.equal(fresh.length, 30);
  assert.ok(fresh.some((n) => n.body.includes("Pingo")));
  assert.equal(+fresh[0].schedule.at, +at("18:00"));
  assert.equal(plan("18:00", "2026-03-10", true, at("09:00"))[0].id, 2);
  assert.equal(plan("18:00", "2026-03-10", false, at("19:00"))[0].id, 2);
  // At 1 am it is still the day before, so that day's reminder comes tonight.
  const late = plan("01:00", "2026-03-10", true, at("22:00"));
  assert.deepEqual([late[0].id, late[0].schedule.at.getDate()], [2, 12]);
  assert.equal(plan("01:00", "2026-03-10", false, at("22:00"))[0].schedule.at.getDate(), 11);
  assert.equal(fresh[0].isExactNotification, false);
  assert.ok(
    plan("18:00", "2026-03-10", false, at("09:00"), true)[0]
      .isExactNotification,
  );
  assert.equal(new Set(fresh.map((n) => n.id)).size, 30);
});
test("barra imagem imprópria pela soma das classes", () => {
  const guess = (Porn, Hentai, Sexy) =>
    Object.entries({ Porn, Hentai, Sexy }).map(([className, probability]) => ({
      className,
      probability,
    }));
  assert.equal(indecent(guess(0.9, 0, 0)), true);
  assert.equal(indecent(guess(0.35, 0.35, 0)), true);
  assert.equal(indecent(guess(0.1, 0.1, 0.5)), false);
});
test("servidor, comprovantes privados, ranking e interface", async (t) => {
  const host = "http://127.0.0.1:48731";
  const dir=mkdtempSync(join(tmpdir(),"acai-admin-"));
  const env=testEnv("48731","48733",join(dir,"test.sqlite"));
  env.BACKUP_DIR=join(dir,"copies");
  const child = spawn(process.execPath, ["server.js"], {
    env,stdio:"inherit",
  });
  t.after(async () => {
    if(child.exitCode===null) {
      const exit=once(child,"exit");
      child.kill();await exit;
    }
    rmSync(dir,{recursive:true,force:true,maxRetries:5});
  });
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(host);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 80));
    }
  }
  const call = (path, body, cookie = "") =>
    fetch(host + "/api/" + path, {
      headers: { cookie, Origin: host, "Content-Type": "application/json" },
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
    });
  const password = "Random.test." + Math.random();
  async function client(login, path = "register") {
    const r = await call(path, { login, password });
    assert.equal(r.status, 200);
    const cookie = r.headers.get("set-cookie").split(";")[0];
    return (path, body) => call(path, body, cookie);
  }
  assert.equal((await call("me")).status, 401);
  // The field in the form and the server follow the same rule.
  const field = JSDOM.fragment(auth(true)).querySelector("[type=password]");
  const pattern = new RegExp("^(?:" + field.getAttribute("pattern") + ")$", "v");
  for (const weak of ["Aa-12", "aaa-123", "Aaa1234", "AAA 123"]) {
    assert.equal(pattern.test(weak), false, weak);
    assert.equal(
      (await call("register", { login: "fraca", password: weak })).status,
      400,
    );
  }
  assert.ok(pattern.test("Aa-123"));
  assert.ok(pattern.test("É_fácil"));
  assert.equal(
    JSDOM.fragment(auth(false)).querySelector("[type=password]").pattern,
    "",
  );
  const a = await client("alice"),
    b = await client("bruno"),
    c = await client("carol"),
    d = await client("davi");
  assert.equal(
    (await call("register", { login: "Alice", password })).status,
    400,
  );
  assert.equal(
    (await call("login", { login: "alice", password: "wrong-password" }))
      .status,
    401,
  );
  const privateHost="http://127.0.0.1:48733";
  let key="";
  const panel=(route,body,origin=privateHost)=>fetch(privateHost+"/api/"+route,{
    method:body?"POST":"GET",headers:{Origin:origin,Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:body&&JSON.stringify(body)
  });
  assert.equal((await b("admin")).status,404);
  assert.equal((await a("claim", {})).status,404);
  assert.equal((await b("claim", {})).status,404);
  assert.equal((await panel("admin")).status,401);
  assert.equal((await panel("login",{login:"alice",password})).status,401);
  execFileSync(process.execPath,["owner.js","alice"],{env});
  assert.throws(()=>execFileSync(process.execPath,["owner.js","bruno"],{env,stdio:"pipe"}));
  assert.equal((await panel("login",{login:"bruno",password})).status,401);
  assert.equal((await panel("login",{login:"alice",password},host)).status,403);
  const session=await (await panel("login",{login:"alice",password})).json();
  key=session.secret;
  assert.ok(key);
  assert.equal((await a("admin")).status,404);
  assert.equal((await (await panel("admin")).json()).accounts, 4);
  assert.equal((await (await a("me")).json()).admin,undefined);
  assert.equal((await (await a("me")).json()).canClaim,undefined);
  assert.equal((await fetch(host+"/healthz")).status,200);
  const page=await (await fetch(privateHost)).text();
  assert.match(page,/Painel privado/);
  const privateScript=page.match(/src="([^"]+\.js)"/)[1];
  assert.equal((await fetch(host+privateScript)).status,404);
  assert.equal((await fetch(privateHost+privateScript)).status,200);
  assert.equal((await (await b("me")).json()).board.length, 4);
  await a("friend", { action: "request", login: "bruno" });
  assert.equal(
    (await a("friend", { action: "accept", login: "bruno" })).status,
    400,
  );
  assert.equal(
    (
      await (await b("friend", { action: "accept", login: "alice" })).json()
    ).board.find((a) => a.login === "alice").relation,
    "friends",
  );
  await b("friend", { action: "remove", login: "alice" });
  const friendship = await (await a("invite", { make: "friend" })).json();
  assert.equal((await call("invite", friendship)).status, 401);
  assert.equal((await (await b("invite", friendship)).json()).login, "alice");
  assert.equal(
    (await b("invite", { ...friendship, accept: true })).status,
    200,
  );
  assert.equal(
    (await (await a("me")).json()).board.find((p) => p.login === "bruno")
      .relation,
    "friends",
  );
  // The install page is public and takes the invitation to the iPhone icon.
  const install = await fetch(host + "/instalar");
  assert.equal(install.status, 200);
  assert.match(await install.text(), /Adicionar à Tela de Início/);
  assert.equal((await fetch(host + "/sw.js")).status, 200);
  const icon = await (
    await call("manifest?convite=" + friendship.key)
  ).json();
  assert.equal(icon.start_url, "/?convite=" + friendship.key);
  assert.equal(icon.id, "/");
  assert.equal((await call("manifest?convite=//site.com")).status, 400);
  const { group } = await (
    await a("room", { create: true, name: "Code Trio" })
  ).json();
  const teamLink = await (await a("invite", { make: "team" })).json();
  assert.equal((await (await d("invite", teamLink)).json()).team, true);
  for (const person of [b, c])
    assert.equal((await person("room", { code: group })).status, 200);
  assert.equal((await d("room", { code: group })).status, 400);
  assert.equal((await d("invite", { ...teamLink, accept: true })).status, 400);
  assert.equal((await c("room", { leave: true })).status, 200);
  assert.equal((await d("invite", { ...teamLink, accept: true })).status, 200);
  assert.equal((await b("room", { edit: true, name: "Outro" })).status, 403);
  await a("track", { kind: "view", detail: "Início" });
  for (const client of [a, b])
    await client("track", {
      kind: "open",
      detail: "Codeforces 4A · Watermelon",
    });
  await b("feedback", { kind: "Bug", message: "<img src=x>" });
  assert.equal((await b("resolve", { n: 1, done: true })).status, 404);
  assert.equal((await a("resolve", { n: 1, done: true })).status, 404);
  assert.equal((await panel("resolve", { n: 1, done: true })).status, 200);
  assert.equal((await a("log", { title: "a" })).status, 400);
  assert.equal(
    (await a("log", { title: "a", photo: "data:image/jpeg;base64,1234" }))
      .status,
    400,
  );
  const photo =
    "data:image/jpeg;base64," +
    (
      await sharp(
        Buffer.from(
          '<svg width="100" height="80"><rect width="100" height="80" fill="navy"/><path fill="white" d="M20 30h60v8H20zM20 50h40v8H20z"/></svg>',
        ),
      )
        .jpeg()
        .toBuffer()
    ).toString("base64");
  const edited = await (
    await a("room", { edit: true, name: "Trio", badge: photo })
  ).json();
  const captain = edited.board.find((p) => p.me);
  assert.equal(captain.team, "Trio");
  assert.equal((await c("badge/" + captain.teamId)).status, 200);
  // Own profile picture, seen by everyone and replaceable by the rat.
  const profile = { name: "Alice", rating: 800, handle: "" };
  assert.equal(
    (await a("profile", { ...profile, picture: "own" })).status,
    400,
  );
  const blank =
    "data:image/jpeg;base64," +
    (
      await sharp({
        create: { width: 90, height: 90, channels: 3, background: "blue" },
      })
        .jpeg()
        .toBuffer()
    ).toString("base64");
  for (const bad of ["data:image/png;base64,AAAA", blank])
    assert.equal(
      (await a("profile", { ...profile, picture: "own", photo: bad })).status,
      400,
    );
  const pictured = await (
    await a("profile", { ...profile, picture: "own", photo })
  ).json();
  assert.equal(pictured.picture, "own");
  assert.match(pictured.avatar, /^\/api\/avatar\/alice\?v=/);
  assert.equal((await b(pictured.avatar.slice(5))).status, 200);
  assert.equal((await call(pictured.avatar.slice(5))).status, 401);
  const kept = await (
    await a("profile", { ...profile, picture: "own" })
  ).json();
  assert.equal(kept.avatar, pictured.avatar);
  const ratted = await (
    await a("profile", { ...profile, picture: "rat" })
  ).json();
  assert.equal(ratted.avatar, "");
  // Obscene names are refused everywhere a name is public.
  assert.equal(
    (await a("profile", { ...profile, name: "Caralh0" })).status,
    400,
  );
  assert.equal(
    (await a("room", { edit: true, name: "Só p.u.t.4ria" })).status,
    400,
  );
  assert.equal(
    (await call("register", { login: "xx_porn", password })).status,
    400,
  );
  // Only the leader removes people or hands the team over.
  assert.equal((await b("room", { kick: "davi" })).status, 403);
  assert.equal((await b("room", { transfer: "bruno" })).status, 403);
  assert.equal((await a("room", { kick: "alice" })).status, 400);
  assert.equal((await a("room", { kick: "carol" })).status, 400);
  const smaller = await (await a("room", { kick: "davi" })).json();
  assert.notEqual(smaller.group, group);
  assert.equal(smaller.board.filter((p) => p.teammate).length, 2);
  assert.equal(smaller.board.find((p) => p.me).team, "Trio");
  assert.equal((await (await d("me")).json()).group, null);
  assert.equal((await d("room", { code: group })).status, 400);
  assert.equal((await d("invite", { ...teamLink, accept: true })).status, 400);
  const handed = await (await a("room", { transfer: "bruno" })).json();
  assert.equal(handed.board.find((p) => p.captain).login, "bruno");
  assert.equal((await a("room", { kick: "bruno" })).status, 403);
  assert.equal((await b("room", { transfer: "alice" })).status, 200);
  const calendar = await a("reminder?time=18:00");
  assert.match(calendar.headers.get("content-type"), /text\/calendar/);
  const event = await calendar.text();
  assert.match(event, /DTSTART:\d{8}T180000/);
  assert.match(event, /SUMMARY:ACaí · Hora do balão/);
  assert.match(event, /UID:daily-alice@coderats/);
  assert.equal((await a("reminder?time=25:00")).status, 400);
  for (const file of ["app.webmanifest", "icon-192.png"])
    assert.equal((await fetch(host + "/assets/" + file)).status, 200);
  const practice = await (await a("practice", { title: "4A" })).json();
  assert.equal(practice.practice.length, 1);
  assert.equal(practice.habit.count, 0);
  const attempt = "a".repeat(32);
  await a("track", { kind: "form", detail: attempt });
  const body = { title: "4A", photo, attempt, method: "Com editorial" };
  const logged = await (await a("log", body)).json();
  assert.equal(logged.practice.length, 0);
  assert.ok(logged.logs[0].reviewOn);
  assert.equal((await a("log", body)).status, 200);
  assert.equal((await a("title", { title: "Maratonista" })).status, 400);
  assert.equal((await a("title", { title: "Primeiro passo" })).status, 200);
  assert.equal((await a("review", { n: 1, done: true })).status, 200);
  assert.equal(logged.logs.length, 1);
  assert.equal((await a("log", { title: "71A", photo })).status, 400);
  assert.equal((await a("photo/1")).status, 200);
  assert.equal((await b("photo/1")).status, 404);
  const me = await (await b("me")).json();
  assert.equal(me.board.length, 4);
  assert.equal(me.board[0].streak, 1);
  assert.deepEqual(me.board[0].categories, [["Matemática", 1]]);
  assert.equal((await b("category", { n: 1, category: "Grafos" })).status, 400);
  assert.equal((await a("category", { n: 1, category: "Grafos" })).status, 200);
  const report = await (await panel("admin?days=7")).json();
  assert.deepEqual(report.retention.forms, [1, 1]);
  assert.equal(report.series.length, 7);
  assert.equal(report.feedback[0].done, 1);
  assert.equal(report.visitors, 1);
  assert.ok(report.errors > 0);
  assert.equal(report.problems[0].rate, 50);
  assert.equal(report.people[0].streak, 1);
  assert.equal((await (await panel("admin?days=7&login=bruno")).json()).solved, 0);
  const old = (
    await (await b("me?from=2000-01-01&to=2000-12-31")).json()
  ).board.find((p) => p.login === "alice");
  assert.equal(old.total, 0);
  assert.equal(old.all, 1);
  await a("logout", {});
  assert.equal((await a("admin")).status, 404);
  const again = await client("alice", "login");
  assert.equal((await (await again("me")).json()).logs[0].category, "Grafos");
  assert.equal((await again("admin")).status, 404);
  const complaint={kind:"Denúncia",message:"Foto inadequada",target:"carol"};
  assert.equal((await b("feedback",complaint)).status,200);
  assert.equal((await b("feedback",complaint)).status,400);
  assert.equal((await c("feedback",complaint)).status,400);
  assert.equal((await (await panel("admin")).json()).feedback[0].target,"carol");
  const ops=await (await panel("operations")).json();
  assert.equal(ops.pending,1);
  assert.equal(ops.reports,1);
  assert.ok(ops.alerts.length);
  assert.ok(ops.audit.some(x=>x.event==="Entrada no painel"));
  assert.ok(ops.sessions.every(s=>!s.hash && !s.secret));
  assert.ok(ops.backup.last);
  assert.equal((await panel("revoke",{sid:ops.sessions.find(s=>s.login==="davi").sid})).status,200);
  assert.equal((await d("me")).status,401);
  assert.equal((await panel("suspend",{login:"alice",suspended:true})).status,403);
  assert.equal((await panel("suspend",{login:"carol",suspended:true})).status,200);
  assert.equal((await c("me")).status,401);
  assert.equal((await call("login",{login:"carol",password})).status,403);
  assert.equal((await panel("suspend",{login:"carol",suspended:false})).status,200);
  const restored=await client("carol","login");
  assert.equal((await panel("revokeAll",{login:"carol"})).status,200);
  assert.equal((await restored("me")).status,401);
  assert.equal((await panel("rescue",{login:"alice"})).status,400);
  assert.equal((await panel("rescue",{login:"carol"})).status,200);
  assert.equal((await panel("backup",{})).status,200);
  const archived=new DatabaseSync(join(env.BACKUP_DIR,readdirSync(env.BACKUP_DIR).find(s=>s.startsWith("acai-"))),{readOnly:true});
  assert.equal(archived.prepare("SELECT COUNT(*) AS n FROM users").get().n,4);
  for(const table of ["sessions","admin_sessions","invites","rescue"])
    assert.equal(archived.prepare("SELECT COUNT(*) AS n FROM "+table).get().n,0);
  archived.close();
  assert.equal((await panel("logout",{})).status,200);
  assert.equal((await panel("admin")).status,401);
  assert.equal(me.board[0].days, 1);
  assert.equal(me.board[0].me, false);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function openApp(fetcher) {
    assert.match(readFileSync("dist/index.html", "utf8"), /rel="stylesheet"/);
    const w = new JSDOM(readFileSync("dist/index.html", "utf8"), {
      runScripts: "outside-only",
      url: host,
    }).window;
    t.after(() => w.close());
    w.scrollTo = () => {};
    w.HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    w.HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    w.createImageBitmap = async () => ({ width: 3, height: 3, close() {} });
    w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
    w.HTMLCanvasElement.prototype.toDataURL = () => photo;
    w.document.addEventListener("click", (e) => {
      if (e.target.closest("a")) e.preventDefault();
    });
    w.fetch = fetcher;
    w.eval(
      readFileSync(
        "dist/assets/" +
          readdirSync("dist/assets").find((s) => /^index-.*\.js$/.test(s)),
        "utf8",
      ),
    );
    await wait(80);
    return w;
  }
  async function attach(doc, w) {
    const file = doc.querySelector("#file");
    Object.defineProperty(file, "files", {
      value: [new w.File(["image"], "a.jpg")],
    });
    file.dispatchEvent(new w.Event("change", { bubbles: true }));
    await wait(5);
  }
  // Tutorial: a new account learns by registering a real solution.
  const e = await client("edu");
  assert.equal(me.tour, 1);
  assert.equal((await e("tour", { step: 2, level: 3 })).status, 400);
  assert.equal((await e("tour", { step: 1 })).status, 400);
  const tw = await openApp((path, init) =>
    path.includes("catalog")
      ? Promise.resolve(Response.json([]))
      : e(path.slice(5), init?.body && JSON.parse(init.body)),
  );
  const td = tw.document;
  const bubble = () => td.querySelector(".bubble").textContent;
  // A busy computer may take longer than any fixed wait.
  const until = async (ready) => {
    for (let i = 0; i < 250 && !ready(); i++) await wait(20);
  };
  const press = async (s, ready) => {
    td.querySelector(s).click();
    await until(ready);
  };
  const says = (text) => () => td.querySelector(".bubble")?.textContent === text;
  await until(says("Sou o Pingo! Funciona assim:"));
  assert.equal(td.querySelectorAll(".idea li").length, 3);
  await press("[data-do=tourMeet]", says("Qual seu nível?"));
  assert.equal(bubble(), "Qual seu nível?");
  assert.equal(td.querySelector("nav"), null);
  assert.match(
    td.querySelector('.level[data-i="2"]').textContent,
    /Já sei das manhas 🐀/u,
  );
  await press('.level[data-i="2"]', says("Bora resolver este!"));
  assert.equal(bubble(), "Bora resolver este!");
  assert.equal((await (await e("me")).json()).rating, 1600);
  await press("[data-do=tourOpen]", says("Resolveu? Toque no +"));
  assert.equal(bubble(), "Resolveu? Toque no +");
  assert.equal((await (await e("me")).json()).tour, 3);
  await press(
    "nav .register",
    () => td.querySelector("#log [name=title]")?.value,
  );
  assert.ok(td.querySelector("#log [name=title]").value);
  assert.equal(td.querySelector("#found").hidden, false);
  assert.equal(td.querySelector("#log select").hidden, true);
  await attach(td, tw);
  td.querySelector("#log .primary").click();
  await until(() => td.querySelector(".party"));
  assert.match(td.querySelector(".party").textContent, /Primeiro balão!/);
  const graduated = await (await e("me")).json();
  assert.equal(graduated.tour, 0);
  assert.equal(graduated.habit.count, 1);
  assert.equal((await e("tour", { step: 2, level: 0 })).status, 400);
  td.querySelector("dialog").close();
  assert.ok(td.querySelector(".week .hit .balloon"));

  me.tour = 0;
  // The catalog arrives while the register screen is open.
  const late = await openApp(async (path) =>
    Response.json(
      path.includes("catalog")
        ? [["Feito sob medida", me.rating + 1, 9999, "Z", "Grafos", ["Grafos"]]]
        : { ...me, rating: me.rating + 1 },
    ),
  );
  late.document.querySelector('nav [data-do="0"]').click();
  assert.ok(late.document.querySelector(".challenge h3").textContent);
  late.document.querySelector("[data-do=swap]").click();
  const only = late.document.querySelector("#pickTag");
  only.value = "Grafos";
  only.dispatchEvent(new late.Event("change", { bubbles: true }));
  assert.match(
    late.document.querySelector("#picks .pick").textContent,
    /Feito sob medida/,
  );
  const w = await openApp(async (path) =>
    Response.json(path.includes("catalog") ? [] : me),
  );
  const doc = w.document;
  assert.equal(doc.querySelector("header button").textContent, "ACaí");
  assert.equal(doc.querySelector("main h1").textContent, "Resolveu?");
  const title = doc.querySelector("#log [name=title]"),
    category = doc.querySelector("#log select");
  const type = (value, event = "input") => {
    title.value = value;
    title.dispatchEvent(new w.Event(event, { bubbles: true }));
  };
  assert.equal(category.hidden, true);
  type("Problema da aula");
  type("Problema da aula", "change");
  assert.equal(category.hidden, false);
  type("4A");
  assert.equal(category.hidden, true);
  assert.match(doc.querySelector("#found").textContent, /Watermelon/);
  doc.querySelector("[data-do=recat]").click();
  assert.equal(category.hidden, false);
  type("");
  assert.ok(doc.querySelector("main #log"));
  assert.equal(doc.querySelector("#taken").hidden, true);
  doc.querySelector(".suggestLink").click();
  const dailyCard = (mode) => {
    doc.querySelector(`[data-do=mode][data-i="${mode}"]`).click();
    return doc.querySelector(".challenge [data-do=open]").href;
  };
  const trio = [0, 1, 2].map(dailyCard);
  assert.equal(new Set(trio).size, 3);
  for (const mode of [0, 2, 2, 1, 0, 1])
    assert.equal(dailyCard(mode), trio[mode]);
  // A suggestion taken today waits one tap away, and the field stays empty.
  // The sites take turns, so the problem depends on the day.
  const taken = doc.querySelector(".challenge h3").textContent;
  doc.querySelector("[data-do=open]").click();
  doc.querySelector("nav .register").click();
  assert.equal(doc.querySelector("#log [name=title]").value, "");
  assert.equal(doc.querySelector("#taken").textContent, "Fiz o " + taken);
  doc.querySelector("#taken").click();
  assert.ok(doc.querySelector("#log [name=title]").value.endsWith(taken));
  assert.equal(doc.querySelector("#taken").hidden, true);
  doc.querySelector(".suggestLink").click();
  assert.ok(doc.body.textContent.includes(taken));
  assert.ok(doc.querySelector("nav svg"));
  doc.querySelector("[data-do=swap]").click();
  assert.equal(doc.querySelectorAll("#picks .pick").length, 20);
  doc.querySelector("[data-do=pickMore]").click();
  assert.equal(doc.querySelectorAll("#picks .pick").length, 40);
  doc.querySelector('[data-site="beecrowd"]').click();
  assert.match(doc.querySelector("#picks .pick em").textContent, /^beecrowd/);
  // Far down the list, so it is in none of the three tabs.
  doc.querySelectorAll("#picks .pick")[15].click();
  assert.equal(doc.querySelector("dialog").open, false);
  assert.match(doc.querySelector(".challenge small").textContent, /^beecrowd/);
  const replacement = doc.querySelector(".challenge [data-do=open]").href;
  assert.deepEqual([0, 1, 2].map(dailyCard), [trio[0], replacement, trio[2]]);
  assert.equal(dailyCard(1), replacement);
  doc.querySelector("[data-do=swap]").click();
  doc.querySelector('[data-site="Todos"]').click();
  const search = doc.querySelector("#pickText");
  search.value = "watermelon";
  search.dispatchEvent(new w.Event("input", { bubbles: true }));
  doc.querySelector("#picks .pick").click();
  assert.match(doc.querySelector(".challenge h3").textContent, /Watermelon/);
  doc.querySelector("[data-do=proof]").click();
  assert.ok(doc.querySelector("#log .primary").disabled);
  assert.equal(
    doc.querySelector("#camera").getAttribute("capture"),
    "environment",
  );
  assert.equal(doc.querySelector("#log select").value, "Matemática");
  const previousFetch = w.fetch;
  await attach(doc, w);
  const form = doc.querySelector("#log");
  assert.equal(form.querySelector(".primary").disabled, false);
  doc.querySelector('nav [data-do="3"]').click();
  assert.equal(doc.querySelector("#profile"), null);
  assert.equal(doc.querySelector('[data-do="logout"]'), null);
  doc.querySelector("[data-do=settings]").click();
  doc.querySelector('[data-v="dark"]').click();
  assert.equal(doc.documentElement.dataset.theme, "dark");
  for (const name of ["papel", "goiabada", "terminal"]) {
    doc.querySelector(`button[data-v="${name}"]`).click();
    assert.equal(doc.documentElement.dataset.theme, name);
    assert.equal(w.localStorage.getItem("theme"), name);
  }
  assert.equal(doc.documentElement.dataset.font, "sans");
  doc.querySelector('[data-v="serif"]').click();
  assert.equal(doc.documentElement.dataset.font, "serif");
  assert.equal(
    doc.querySelector('[data-v="serif"]').getAttribute("aria-pressed"),
    "true",
  );
  doc.querySelector("[data-do=editProfile]").click();
  assert.ok(doc.querySelector("#profile"));
  assert.equal(
    doc.querySelector('#profile [data-v="rat"]').textContent.trim(),
    "Pingo",
  );
  doc.querySelector("dialog").close();
  doc.querySelector("nav .register").click();
  assert.equal(doc.querySelector("#log"), form);
  assert.equal(form.querySelector("img").src, photo);
  doc.querySelector("[data-do=star]").click();
  assert.match(
    doc.querySelector("dialog a.primary").href,
    /github\.com\/Gaalbu\/coderats$/,
  );
  doc.querySelector("[data-do=bell]").click();
  assert.equal(doc.querySelectorAll("#alarm [type=radio]").length, 5);
  // The "?" opens above what is being read and closes without touching it.
  doc.querySelector("dialog .why").click();
  const help = doc.querySelector("dialog.help");
  assert.equal(help.open, true);
  assert.match(help.textContent, /Pingo só avisa/);
  help.querySelector("[data-do=closeHelp]").click();
  assert.equal(help.open, false);
  assert.equal(doc.querySelector("dialog").open, true);
  doc.querySelector("dialog .why").click();
  help.querySelector("p").click();
  assert.equal(help.open, true);
  help.click();
  assert.equal(help.open, false);
  assert.equal(doc.querySelectorAll("#alarm [type=radio]").length, 5);
  assert.equal(doc.querySelector("#customTime").hidden, true);
  const custom = doc.querySelector("#alarm .other input");
  custom.checked = true;
  custom.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(doc.querySelector("#customTime").hidden, false);
  doc.querySelector("dialog").close();
  let tries = [];
  w.fetch = async (path, params) => {
    if (path.startsWith("/api/log")) {
      const input = JSON.parse(params.body);
      tries.push(input);
      if (tries.length === 1) throw Error("offline");
      return Response.json({
        ...me,
        logs: [{ ...logged.logs[0], attempt: input.attempt }],
      });
    }
    return previousFetch(path);
  };
  form.querySelector(".primary").click();
  await new Promise((r) => setTimeout(r, 20));
  // Without a network it waits on the phone, and goes the same as it was.
  assert.match(doc.querySelector("output").textContent, /^Sem internet/);
  assert.equal(doc.querySelector("[data-do=queue] b").textContent, "1 solução guardada");
  doc.querySelector("[data-do=queue]").click();
  doc.querySelector("[data-do=sendNow]").click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(tries.length, 2);
  assert.deepEqual(tries[0], tries[1]);
  assert.equal(tries[0].photo, photo);
  assert.ok(doc.querySelector(".reward"));
  assert.equal(doc.querySelector("[data-do=queue]"), null);
  w.fetch = previousFetch;
  doc.querySelector("dialog").close();
  doc.querySelector(".week").click();
  assert.equal(doc.querySelector("main h1").textContent, "Calendário");
  doc.querySelector("[data-do=profileHome]").click();
  for (const [i, s] of ["Ranking", "Turma", "Perfil"].entries()) {
    doc.querySelectorAll("nav button")[[1, 3, 4][i]].click();
    assert.equal(doc.querySelector("main h1").textContent, s);
    if (i === 0) {
      assert.equal(doc.querySelector("#range").value, "Mês");
      assert.doesNotMatch(doc.querySelector("main").textContent, /desempata/);
      doc.querySelector("[data-do=rankingInfo]").click();
      assert.match(doc.querySelector("dialog").textContent, /desempatam/);
      doc.querySelector("dialog").close();
      doc.querySelector(".player").click();
      assert.match(doc.querySelector("dialog").textContent, /Matemática/);
      doc.querySelector("dialog").close();
    }
  }
});
