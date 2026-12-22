// The built app on a pretend phone, talking to the real server. Each test may
// hold, fail or count what goes through the network.
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { JSDOM } from "jsdom";
import sharp from "sharp";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { createApp } from "./app.js";
import { shift } from "./dates.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(ready) {
  for (let i = 0; i < 250; i++) {
    if (ready()) return;
    await wait(20);
  }
  assert.fail("A tela não chegou ao estado esperado: " + ready);
}
async function picture(x) {
  const drawing = `<svg width="100" height="80"><rect width="100" height="80" fill="navy"/><path fill="white" d="M${x} 30h40v8H${x}z"/></svg>`;
  const jpeg = await sharp(Buffer.from(drawing)).jpeg().toBuffer();
  return "data:image/jpeg;base64," + jpeg.toString("base64");
}
async function setup(t) {
  const db = await open(":memory:");
  await migrate(db);
  const server = createServer(createApp(db, { port: 0, beeEnv: {} }));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
    db.close();
  });
  const real = globalThis.fetch;
  // The other sites: only the last ACs of AtCoder exist.
  const atcoder = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (!String(url).startsWith("https://")) return real(url, options);
    if (String(url).includes("kenkoooo")) return Response.json(atcoder);
    throw new TypeError("fetch failed");
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  const player = async (login) => {
    let cookie = "";
    const call = async (path, body) => {
      const r = await fetch(origin + "/api/" + path, {
        method: body ? "POST" : "GET",
        headers: { cookie, origin, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      return { status: r.status, data: await r.json() };
    };
    await call("register", { login, name: login, password: "Aa-123" });
    await db.sql("UPDATE users SET tour=0").run();
    return call;
  };
  return { db, atcoder, player };
}
// `network` sees each request first: it may throw, wait or answer by itself.
function phone(t, call, { network, storage = {} } = {}) {
  const w = new JSDOM(readFileSync("dist/index.html", "utf8"), {
    url: "http://127.0.0.1:4173/",
    runScripts: "outside-only",
  }).window;
  t.after(() => w.close());
  w.Date = Date;
  w.scrollTo = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new w.Event("close"));
  };
  for (const [key, value] of Object.entries(storage))
    w.localStorage.setItem(key, value);
  w.fetch = async (path, options) => {
    const route = path.slice(5),
      body = options?.body && JSON.parse(options.body);
    const early = await network?.(route, body);
    if (early) return early;
    if (/^(catalog|questions|contests|history)/.test(route))
      return Response.json([]);
    const r = await call(route, body);
    return Response.json(r.data, { status: r.status });
  };
  w.eval(
    readFileSync(
      "dist" +
        w.document.querySelector("script[type=module]").getAttribute("src"),
      "utf8",
    ),
  );
  const $ = (s) => w.document.querySelector(s);
  return {
    w,
    $,
    tap: (s) => $(s).click(),
    fill(s, value) {
      $(s).value = value;
      $(s).dispatchEvent(new w.Event("input", { bubbles: true }));
    },
  };
}
// A request that only goes on when told.
function gate() {
  let release;
  const opened = new Promise((r) => (release = r));
  return { opened, release };
}

test("reabre com o que ficou salvo, mesmo sem servidor, e esquece ao sair", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  await ana("log", { title: "cses 1068", photo: await picture(10) });
  const first = phone(t, ana);
  await until(() => first.w.localStorage.getItem("last"));
  const storage = { last: first.w.localStorage.getItem("last") };

  let down = true;
  const second = phone(t, ana, {
    storage,
    network() {
      if (down) throw new TypeError("Failed to fetch");
    },
  });
  // On the screen at once, before any answer.
  assert.equal(second.$("main h1").textContent, "Mais um?");
  await until(() => second.$("#offline"));
  second.tap('nav [data-do="0"]');
  assert.match(second.$(".scene h1").textContent, /^1/);
  down = false;
  second.tap("[data-do=connect]");
  await until(() => !second.$("#offline"));
  second.tap("[data-do=settings], nav [data-do='3']");
  second.tap("[data-do=settings]");
  second.tap("[data-do=logout]");
  await until(() => second.$("#login"));
  assert.equal(second.w.localStorage.getItem("last"), null);

  // The session ended somewhere else: what was saved goes away too.
  const third = phone(t, ana, { storage });
  assert.ok(third.$("nav"));
  await until(() => third.$("#login"));
  assert.equal(third.w.localStorage.getItem("last"), null);
});

test("sem nada salvo e sem servidor, dá pra tentar de novo na mesma tela", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  let answer = () => new Response("<html>502</html>", { status: 502 });
  const { $, tap } = phone(t, ana, { network: () => answer?.() });
  await until(() => $(".empty"));
  assert.match($(".empty").textContent, /Cadê o servidor\?/);
  answer = null;
  tap("[data-do=connect]");
  await until(() => $("#log"));
});

test("erro de um formulário aparece nele, e some na tentativa seguinte", async (t) => {
  const { player } = await setup(t);
  await player("ana");
  const visitor = await player("bia");
  await visitor("logout", {});
  const { $, tap, fill } = phone(t, visitor);
  await until(() => $("#register"));
  tap("[data-do=login]");
  fill("[name=login]", "ana");
  fill("[name=password]", "errada");
  tap("#login .primary");
  await until(() => $(".wrong")?.textContent);
  assert.equal($(".wrong").textContent, "Usuário ou senha não conferem");
  assert.equal($(".wrong").nextElementSibling, $("#login .primary"));
  assert.equal($("output").hidden, true);
  assert.equal($("#login [name=login]").value, "ana");
  fill("[name=password]", "Aa-123");
  tap("#login .primary");
  assert.equal($(".wrong").textContent, "");
  await until(() => $("#log"));
});

test("vale a resposta do último pedido, e o período acompanha as linhas", async (t) => {
  const { db, player } = await setup(t);
  const ana = await player("ana");
  const { today } = (await ana("me")).data;
  await db
    .sql(
      "INSERT INTO logs(id,date,recordedOn,title,source,photo,xp) SELECT id,?,?,'1068','CSES',X'42',5 FROM users",
    )
    .run(shift(today, -400), shift(today, -400));
  await ana("log", { title: "cses 1083", photo: await picture(10) });
  // The answers wait here, by the first day of the period each one is about.
  const waiting = {};
  let hold = false;
  const { $, w, tap, fill } = phone(t, ana, {
    async network(route) {
      if (!hold || !route.startsWith("me?")) return;
      const { data } = await ana(route);
      const answer = gate();
      waiting[new URLSearchParams(route.slice(3)).get("from")] = answer;
      if (await answer.opened) throw new TypeError("Failed to fetch");
      return Response.json(data);
    },
  });
  await until(() => $("#log"));
  tap('nav [data-do="2"]');
  await wait(50);
  hold = true;
  const choose = async (period, from) => {
    $("#range").value = period;
    $("#range").dispatchEvent(new w.Event("change", { bubbles: true }));
    await until(() => waiting[from]);
  };
  const solved = () => $(".player .points").textContent;
  const always = "0001-01-01",
    year = today.slice(0, 4) + "-01-01",
    month = today.slice(0, 7) + "-01";
  assert.equal(solved(), "1 dia1 feito");
  await choose("Ano", year);
  await choose("Tudo", always);
  waiting[always].release();
  await until(() => solved() === "2 dias2 feitos");
  waiting[year].release();
  await wait(50);
  assert.equal(solved(), "2 dias2 feitos");
  assert.equal($("#range").value, "Tudo");

  // Without the last answer, everything stays as it was before both.
  delete waiting[year];
  await choose("Ano", year);
  await choose("Mês", month);
  waiting[month].release("sem rede");
  await until(() => /Sem conexão/.test($("output").textContent));
  waiting[year].release();
  await wait(50);
  assert.equal(solved(), "2 dias2 feitos");
  assert.equal($("#range").value, "Tudo");

  // The one before it failing changes nothing.
  delete waiting[year];
  delete waiting[month];
  await choose("Ano", year);
  await choose("Mês", month);
  waiting[year].release("sem rede");
  await wait(50);
  waiting[month].release();
  await until(() => solved() === "1 dia1 feito");
  assert.equal($("#range").value, "Mês");

  // What was saved while an answer was on its way is newer than it.
  delete waiting[month];
  tap("[data-do=refresh]");
  await until(() => waiting[month]);
  hold = false;
  tap('nav [data-do="3"]');
  tap("[data-do=settings]");
  tap("dialog [data-do=editProfile]");
  fill("#profile [name=name]", "Ana Nova");
  tap("#profile .primary");
  await until(() => $(".who h2").textContent === "Ana Nova");
  waiting[month].release();
  await wait(150);
  assert.equal($(".who h2").textContent, "Ana Nova");
});

test("dois toques mandam um pedido só, e o ranking mostra o que ele conta", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  const bia = await player("bia");
  await bia("log", { title: "cses 1068", photo: await picture(10) });
  await bia("log", { title: "cses 1083", photo: await picture(50) });
  const slow = gate();
  let sent = 0;
  const { $, tap } = phone(t, ana, {
    async network(route) {
      if (!route.startsWith("friend")) return;
      sent++;
      await slow.opened;
    },
  });
  await until(() => $("#log"));
  tap('nav [data-do="2"]');
  assert.equal($(".player .points").textContent, "1 dia2 feitos");
  // Everybody fits on the screen, so there is nothing to search.
  assert.equal($("#search"), null);
  tap('.player[data-login="bia"]');
  const add = $("dialog [data-do=friend]");
  add.click();
  add.click();
  assert.equal(add.getAttribute("aria-busy"), "true");
  await wait(40);
  assert.equal(sent, 1);
  slow.release();
  await until(() => $("output").textContent === "Pedido enviado!");
});

test("o AC procurado chega mesmo com a pessoa em outra tela", async (t) => {
  const { db, atcoder, player } = await setup(t);
  const ana = await player("ana");
  await db.sql("UPDATE users SET atHandle='ana_at',atVerified='ana_at'").run();
  atcoder.push({
    id: 9,
    problem_id: "dp_c",
    contest_id: "dp",
    user_id: "ana_at",
    result: "AC",
    epoch_second: Math.floor(Date.now() / 1000) - 60,
  });
  const slow = gate();
  let asked, answered;
  const { $, tap, fill } = phone(t, ana, {
    async network(route) {
      if (!route.startsWith("recent")) return;
      asked = true;
      await slow.opened;
      const { data } = await ana(route);
      answered = true;
      return Response.json(data);
    },
  });
  await until(() => $("#log"));
  fill("#problem", "https://atcoder.jp/contests/dp/tasks/dp_c");
  await until(() => asked);
  assert.match($("#matches").textContent, /Procurando/);
  tap('nav [data-do="0"]');
  slow.release();
  await until(() => answered);
  await wait(50);
  tap("nav .register");
  assert.match($("#evidence").textContent, /✓ AC confirmado/);
  assert.equal($("#matches").textContent, "");
});

test("erro do próprio app vira aviso em português e chega ao painel sem dizer o que estava na tela", async (t) => {
  const { db, player } = await setup(t);
  const ana = await player("ana");
  const { $, tap } = phone(t, ana);
  await until(() => $("#log"));
  tap('nav [data-do="2"]');
  $(".player").dataset.login = "ninguem";
  tap(".player");
  assert.equal($("output").textContent, "Algo quebrou aqui, tente de novo");
  const errors = () =>
    db.sql("SELECT detail FROM events WHERE kind='error'").all();
  for (let i = 0; i < 250 && !(await errors()).length; i++) await wait(20);
  const [{ detail }] = await errors();
  assert.match(detail, /^Ranking · TypeError \d+:\d+$/);
});

test("trocar de problema descarta o que era procurado para o anterior", async (t) => {
  const { player } = await setup(t);
  const slow = gate();
  const { $, tap, fill } = phone(t, await player("ana"), {
    async network(route) {
      if (!route.startsWith("submission")) return;
      await slow.opened;
      const found = { site: "AtCoder", code: "dp_c", id: 9, title: "DP C" };
      return Response.json(found);
    },
  });
  await until(() => $("#log"));
  fill("#problem", "https://atcoder.jp/contests/dp/submissions/9");
  await until(() => /Conferindo o AC/.test($("#matches").textContent));
  tap('nav [data-do="0"]');
  tap("[data-do=proof]");
  const { value } = $("#problem");
  assert.doesNotMatch(value, /atcoder\.jp/);
  assert.equal($("#matches").textContent, "");
  slow.release();
  await wait(100);
  assert.equal($("#problem").value, value);
  assert.equal($("#matches").textContent, "");
});
