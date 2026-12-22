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
import { csesTime } from "./cses.js";

const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + "Z";
let shade = 0;
async function picture() {
  const pixels = Buffer.from(
    Array.from({ length: 48 }, (_, i) => (i * 53 + ++shade * 77) % 256),
  );
  const jpeg = await sharp(pixels, {
    raw: { width: 4, height: 4, channels: 3 },
  })
    .resize(64)
    .jpeg()
    .toBuffer();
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
  // What cses.fi would answer. Tokens become valid once authorized.
  const site = {
    users: new Map(),
    runs: [],
    calls: [],
    down: false,
    atcoder: [],
    issued: 0,
  };
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    url = String(url);
    if (url.startsWith("https://kenkoooo.com/"))
      return Response.json(site.atcoder);
    if (url.startsWith("https://codeforces.com/")) throw Error("fora do ar");
    if (!url.startsWith("https://cses.fi/api/")) return real(url, options);
    if (site.down) throw Error("fora do ar");
    const path = url.slice("https://cses.fi/api/".length),
      method = options.method || "GET",
      token = options.headers?.["X-Auth-Token"];
    site.calls.push(method + " " + path);
    if (path === "login" && method === "POST") {
      const key = "token" + String(++site.issued).padStart(27, "0");
      return Response.json({
        "X-Auth-Token": key,
        authentication_url: "https://cses.fi/api/auth/abc",
      });
    }
    const user = site.users.get(token);
    if (!user)
      return Response.json(
        { message: "Invalid API key", code: "invalid_api_key" },
        { status: 401 },
      );
    if (path === "logout") return Response.json({}, { status: 200 });
    if (path === "login") return Response.json(user);
    const task = path.match(/submissions\?task=(\d+)$/)?.[1];
    if (task)
      return Response.json({
        submissions: site.runs
          .filter((r) => r.task.id === task && r.sender.id === user.id)
          .map(({ id, time, result }) => ({
            id,
            time,
            language: {},
            outcome_status: result === "ACCEPTED" ? "pass" : "fail",
          })),
      });
    const run = site.runs.find((r) => path.endsWith("submissions/" + r.id));
    return run
      ? Response.json(run)
      : Response.json(
          { message: "Not found", code: "client_error" },
          { status: 404 },
        );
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
      const text = await r.text();
      assert.doesNotMatch(text, /token0/, "o token não sai do servidor");
      return { status: r.status, data: JSON.parse(text) };
    };
    await call("register", { login, password: "Aa-123" });
    return call;
  };
  const connect = async (call, id, username) => {
    const start = await call("verify", { start: true, site: "CSES" });
    assert.deepEqual(start.data, { url: "https://cses.fi/api/auth/abc" });
    const key = "token" + String(site.issued).padStart(27, "0");
    assert.equal((await call("verify", { site: "CSES" })).status, 400);
    site.users.set(key, { id, username });
    return call("verify", { site: "CSES" });
  };
  const run = (id, task, more) => ({
    id,
    task: { id: task, name: "Weird Algorithm" },
    sender: { id: 7, username: "ana_cses" },
    time: iso(Date.now() - 60000),
    status: "READY",
    pending: false,
    result: "ACCEPTED",
    ...more,
  });
  return { db, site, player, connect, run };
}

test("horário do CSES com fuso, sem fuso e inválido", () => {
  const at = Date.parse("2026-12-21T10:00:00Z") / 1000;
  for (const text of [
    "2026-12-21T10:00:00Z",
    "2026-12-21 12:00:00 +0200",
    "2026-12-21T12:00:00+02:00",
    "2026-12-21 12:00:00",
  ])
    assert.equal(csesTime(text), at);
  assert.equal(
    csesTime("2026-07-21 13:00:00"),
    Date.parse("2026-07-21T10:00:00Z") / 1000,
  );
  for (const bad of ["", "ontem", "2026-13-41 10:00:00", null])
    assert.equal(csesTime(bad), null);
});

test("CSES conectado confirma o AC sem foto e só da própria conta", async (t) => {
  const { db, site, player, connect, run } = await setup(t);
  const [ana, bia] = [await player("ana"), await player("bia")];
  site.runs = [
    run(55, "1068"),
    run(56, "1083", { result: "WRONG ANSWER" }),
    run(57, "1069", { sender: { id: 8, username: "outra" } }),
    run(58, "1094", { time: iso(Date.now() - 3 * 86400000) }),
  ];
  const link = "https://cses.fi/problemset/result/";
  assert.equal((await ana("submission", { link: link + 55 })).status, 400);
  const linked = await connect(ana, 7, "ana_cses");
  assert.equal(linked.data.csesUser, "ana_cses");
  // One CSES account belongs to a single profile.
  assert.equal((await connect(bia, 7, "ana_cses")).status, 400);
  assert.equal((await bia("me")).data.csesUser, "");

  const { data: list } = await ana("recent?cses=1068");
  assert.deepEqual(
    list.map((a) => [a.site, a.code, a.name]),
    [["CSES", "1068", "Weird Algorithm"]],
  );
  assert.deepEqual((await ana("recent?cses=1083")).data, []);
  const pick = { title: "cses 1068", site: "CSES", submission: list[0].id };
  const log = (await ana("log", pick)).data.logs[0];
  assert.deepEqual(
    [log.source, log.verifiedBy, log.xp, log.credited],
    ["CSES", "ana_cses", 10, 1],
  );
  assert.equal(log.title, "CSES 1068 · Weird Algorithm");
  assert.equal((await ana("log", pick)).status, 400);
  // The address works alone, unless it is not an AC of this account.
  for (const id of [56, 57, 99]) {
    assert.equal((await ana("log", { title: link + id })).status, 400);
  }
  const old = (await ana("log", { title: link + 58 })).data.logs[0];
  assert.deepEqual([old.credited, old.xp, old.verifiedBy], [0, 0, "ana_cses"]);
  // Nothing besides reading was ever asked for.
  assert.ok(
    site.calls.every(
      (c) => c.startsWith("GET ") || /^POST log(in|out)$/.test(c),
    ),
  );

  const off = (await ana("verify", { site: "CSES", leave: true })).data;
  assert.equal(off.csesUser, "");
  assert.ok(site.calls.includes("POST logout"));
  assert.equal(
    (await db.sql("SELECT csesToken FROM users WHERE login='ana'").get())
      .csesToken,
    null,
  );
  assert.equal(off.logs.find((l) => l.n === log.n).verifiedBy, "ana_cses");
});

test("fora do ar a foto vale, e o AC entra sozinho quando aparece", async (t) => {
  const { db, site, player, connect, run } = await setup(t);
  const ana = await player("ana");
  await connect(ana, 7, "ana_cses");
  await db.sql("UPDATE users SET atHandle='ana_at',atVerified='ana_at'").run();
  site.down = true;
  await ana("log", { title: "cses 1068", photo: await picture() });
  let { logs } = (
    await ana("log", { title: "ABC086 A", photo: await picture() })
  ).data;
  assert.deepEqual(
    logs.map((l) => [l.source, l.verifiedBy, l.xp]),
    [
      ["AtCoder", null, 5],
      ["CSES", null, 5],
    ],
  );
  await ana("me");
  site.down = false;
  site.runs = [run(55, "1068")];
  site.atcoder = [
    {
      id: 1,
      problem_id: "abc086_a",
      contest_id: "abc086",
      user_id: "ana_at",
      result: "AC",
      epoch_second: Math.floor(Date.now() / 1000) - 60,
    },
  ];
  // The hour is not over yet.
  assert.equal((await ana("me")).data.logs[0].verifiedBy, null);
  await db.sql("UPDATE users SET settledAt=0").run();
  ({ logs } = (await ana("me")).data);
  assert.deepEqual(
    logs.map((l) => [l.verifiedBy, l.xp]),
    [
      ["ana_at", 10],
      ["ana_cses", 10],
    ],
  );
  // Access withdrawn on their side disconnects the account here.
  site.users.clear();
  assert.equal((await ana("recent?cses=1083")).status, 400);
  assert.equal((await ana("me")).data.csesUser, "");
  const photo = (
    await ana("log", { title: "cses 1083", photo: await picture() })
  ).data.logs[0];
  assert.deepEqual([photo.source, photo.verifiedBy], ["CSES", null]);
});

test("fotos antigas também são conferidas, com rodízio no CSES", async (t) => {
  const { db, site, player, connect, run } = await setup(t);
  const ana = await player("ana");
  await connect(ana, 7, "ana_cses");
  await db.sql("UPDATE users SET atHandle='ana_at',atVerified='ana_at'").run();
  const { id } = await db.sql("SELECT id FROM users WHERE login='ana'").get();
  const { today } = (await ana("me")).data;
  const add = (source, title, url = "") =>
    db
      .sql(
        "INSERT INTO logs(id,date,recordedOn,title,source,url,photo,xp) VALUES(?,?,?,?,?,?,X'42',5)",
      )
      .run(id, today, today, source + " " + title, source, url);
  // The oldest ones are the only ones with an AC.
  await add("AtCoder", "ABC086 A · Product");
  const tasks = Array.from({ length: 12 }, (_, i) => String(2000 + i));
  for (const task of tasks)
    await add("CSES", task + " · X", "https://cses.fi/problemset/task/" + task);
  for (let i = 0; i < 6; i++) await add("AtCoder", "ABC001 " + i + " · X");
  site.runs = [run(55, "2000")];
  site.atcoder = [
    {
      id: 1,
      problem_id: "abc086_a",
      contest_id: "abc086",
      user_id: "ana_at",
      result: "AC",
      epoch_second: Math.floor(Date.now() / 1000) - 60,
    },
  ];
  const by = async (title) =>
    (
      await db
        .sql("SELECT verifiedBy FROM logs WHERE title LIKE ?")
        .get(title + "%")
    ).verifiedBy;
  const open = async () => {
    site.calls.length = 0;
    await db.sql("UPDATE users SET settledAt=0").run();
    await ana("me");
    return site.calls.filter((c) => c.includes("task=")).length;
  };
  assert.equal(await open(), 5);
  assert.equal(await by("AtCoder ABC086 A"), "ana_at");
  assert.equal(await by("CSES 2000"), null);
  assert.equal(await open(), 5);
  assert.equal(await open(), 5);
  assert.equal(await by("CSES 2000"), "ana_cses");
});

test("acesso retirado no CSES já aparece desconectado ao abrir", async (t) => {
  const { db, site, player, connect } = await setup(t);
  const ana = await player("ana");
  await connect(ana, 7, "ana_cses");
  await ana("log", { title: "cses 1068", photo: await picture() });
  site.users.clear();
  await db.sql("UPDATE users SET settledAt=0").run();
  assert.equal((await ana("me")).data.csesUser, "");
});

test("mesmo nome no CSES não mistura as contas", async (t) => {
  const { site, player, connect, run } = await setup(t);
  const [ana, bia] = [await player("ana"), await player("bia")];
  await connect(ana, 7, "nome");
  // The first one changed the name there, and someone else took it.
  assert.equal((await connect(bia, 8, "nome")).data.csesUser, "nome");
  site.runs = [
    run(55, "1068"),
    run(56, "1083", { sender: { id: 8, username: "nome" } }),
  ];
  const codes = async (call, task) =>
    (await call("recent?cses=" + task)).data.map((a) => a.code);
  assert.deepEqual(await codes(ana, 1068), ["1068"]);
  assert.deepEqual(await codes(ana, 1083), []);
  assert.deepEqual(await codes(bia, 1068), []);
  assert.deepEqual(await codes(bia, 1083), ["1083"]);
  const link = "https://cses.fi/problemset/result/";
  assert.equal((await bia("submission", { link: link + 55 })).status, 400);
  assert.equal((await bia("submission", { link: link + 56 })).status, 200);
});

test("no app, conectar o CSES e registrar sem foto", async (t) => {
  const { db, site, player, run } = await setup(t);
  const ana = await player("ana");
  await db.sql("UPDATE users SET tour=0").run();
  site.runs = [run(55, "1068")];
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
  w.fetch = async (path, options) => {
    const route = path.slice(5);
    if (/^(catalog|questions|contests|history)/.test(route))
      return Response.json([]);
    const r = await ana(route, options?.body && JSON.parse(options.body));
    return Response.json(r.data, { status: r.status });
  };
  const $ = (s) => w.document.querySelector(s);
  const until = async (ready) => {
    for (let i = 0; i < 250; i++) {
      if (ready()) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    assert.fail("A interface não chegou ao estado esperado: " + ready);
  };
  w.eval(readFileSync("dist" + $("script[type=module]").getAttribute("src"), "utf8"));
  await until(() => $("#log"));
  const type = (value) => {
    $("#problem").value = value;
    $("#problem").dispatchEvent(new w.Event("input", { bubbles: true }));
  };
  type("https://cses.fi/problemset/result/55/");
  await until(() => $('#matches [data-do="verifyCses"]'));
  $('#matches [data-do="verifyCses"]').click();
  await until(() => $('[data-do="checkCses"]'));
  assert.equal($("dialog a").href, "https://cses.fi/api/auth/abc");
  site.users.set("token" + "1".padStart(27, "0"), {
    id: 7,
    username: "ana_cses",
  });
  $('[data-do="checkCses"]').click();
  await until(() => $("output").textContent.includes("CSES conectado"));
  // The link that asked for the account is read again by itself.
  await until(() => $("#evidence")?.textContent.includes("✓ AC confirmado"));
  assert.match($("#problem").value, /^CSES 1068/);
  type("cses 1068");
  await until(() => $("#evidence").textContent.includes("✓ AC confirmado"));
  assert.equal($("#problem").value, "CSES 1068");
  assert.equal($("#log .primary").disabled, false);
  $("#log .primary").click();
  await until(() => $(".week"));
  const [log] = (await ana("me")).data.logs;
  assert.deepEqual(
    [log.title, log.verifiedBy, log.xp],
    ["CSES 1068 · Weird Algorithm", "ana_cses", 10],
  );
});

test("no app, o AC é achado pelo problema e a conta que falta é oferecida", async (t) => {
  const { db, site, player } = await setup(t);
  const ana = await player("ana");
  await db.sql("UPDATE users SET tour=0").run();
  await ana("log", { title: "cses 1083", photo: await picture() });
  const tracked = [];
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
  w.fetch = async (path, options) => {
    const route = path.slice(5);
    if (route === "track") tracked.push(JSON.parse(options.body).kind);
    if (/^(catalog|questions|contests|history)/.test(route))
      return Response.json([]);
    const r = await ana(route, options?.body && JSON.parse(options.body));
    return Response.json(r.data, { status: r.status });
  };
  const $ = (s) => w.document.querySelector(s);
  const until = async (ready) => {
    for (let i = 0; i < 250; i++) {
      if (ready()) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    assert.fail("A interface não chegou ao estado esperado: " + ready);
  };
  w.eval(readFileSync("dist" + $("script[type=module]").getAttribute("src"), "utf8"));
  await until(() => $("#log"));
  const type = (value) => {
    $("#problem").value = value;
    $("#problem").dispatchEvent(new w.Event("input", { bubbles: true }));
  };

  // Looking at the first screen is not starting a form.
  assert.ok(!tracked.includes("form"));
  $('nav [data-do="0"]').click();
  // Whoever is starting finds it in the first steps, and later in a tip.
  $("[data-do=firsts]").click();
  assert.ok($('dialog [data-next="accounts"]'));
  $("[data-do=firstsOff]").click();
  $('.tip[data-key="twoShields"]')?.click();
  $('nav [data-do="0"]').click();
  assert.match($(".tip").textContent, /Conecte um site/);
  $(".tip").click();
  await until(() => $('dialog [data-do="verifyCses"]'));
  assert.equal(w.document.querySelectorAll('dialog [data-do="editProfile"]').length, 2);
  $("dialog").close();
  $("nav .register").click();
  type("https://atcoder.jp/contests/dp/tasks/dp_c");
  assert.deepEqual(tracked.filter((k) => k === "form"), ["form"]);
  assert.equal($("#connect").textContent, "Conectar AtCoder");
  assert.equal($("#connect").hidden, false);
  assert.equal($("#log select[name=category]").hidden, false);

  await db.sql("UPDATE users SET atHandle='ana_at',atVerified='ana_at'").run();
  site.atcoder = [
    {
      id: 9,
      problem_id: "dp_c",
      contest_id: "dp",
      user_id: "ana_at",
      result: "AC",
      epoch_second: Math.floor(Date.now() / 1000) - 60,
    },
  ];
  $('nav [data-do="2"]').click();
  await until(() => $("main h1")?.textContent === "Ranking");
  await new Promise((r) => setTimeout(r, 200));
  $("nav .register").click();
  await until(() => $("#evidence").textContent.includes("✓ AC confirmado"));
  assert.equal($("#connect").hidden, true);
  $("#log select[name=category]").value = "Programação dinâmica";
  $("#log .primary").click();
  await until(() => $(".week"));
  const [log] = (await ana("me")).data.logs;
  assert.deepEqual([log.title, log.source, log.verifiedBy, log.xp], ["AtCoder DP C", "AtCoder", "ana_at", 10]);
  // A problem without a level has nothing to compare, so nobody is asked.
  assert.equal($(".feel"), null);
  await ana("log", { title: "cses 1068", photo: await picture() });
  $('nav [data-do="2"]').click();
  await new Promise((r) => setTimeout(r, 300));
  $('nav [data-do="0"]').click();
  assert.match($(".feel").textContent, /Como foi\?/);
  $('.feel [data-v="3"]').click();
  await until(() => !$(".feel"));
  assert.equal((await ana("me")).data.logs[0].feel, 3);
  assert.equal((await ana("feel", { n: 9999, feel: 1 })).status, 400);
  assert.equal((await ana("feel", { n: 1, feel: 4 })).status, 400);
});
