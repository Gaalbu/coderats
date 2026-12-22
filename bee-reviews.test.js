import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import sharp from "sharp";
import { open } from "./db.js";
import { migrate, copy } from "./schema.js";
import { privateAccess } from "./access.js";
import { createApp } from "./app.js";
import { adminServer } from "./admin-server.js";
import { operations } from "./operations.js";
import { reports } from "./reports.js";
import { beeReviews } from "./bee-reviews.js";
import { linkBee } from "./bee-api.js";
import { beeRows } from "./beecrowd.js";
import { beePage } from "./admin/bee.js";
import { day, shift } from "./dates.js";

async function photo(x) {
  const jpeg = await sharp(
    Buffer.from(
      `<svg width="120" height="80"><rect width="120" height="80" fill="navy"/><path fill="white" d="M${x} 30h60v8H0zM20 50h40v8H20z"/></svg>`,
    ),
  )
    .jpeg()
    .toBuffer();
  return "data:image/jpeg;base64," + jpeg.toString("base64");
}
async function setup(t, beeEnv = {}) {
  const db = await open(":memory:");
  await migrate(db);
  const access = {
    mode: "local",
    verify: (req) =>
      privateAccess({ ADMIN_PORT: admin.address().port }).verify(req),
  };
  const app = createServer(createApp(db, { port: 0, beeEnv }));
  const admin = adminServer(db, access, operations(db), reports(db));
  for (const server of [app, admin]) {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
  }
  t.after(() => {
    for (const server of [admin, app]) {
      server.close();
      server.closeAllConnections();
    }
    db.close();
  });
  const client = (server) => {
    const origin = "http://127.0.0.1:" + server.address().port;
    let cookie = "",
      authorization = "";
    return async (path, body) => {
      const r = await fetch(origin + "/api/" + path, {
        method: body ? "POST" : "GET",
        headers: {
          cookie,
          origin,
          authorization,
          "Content-Type": "application/json",
        },
        body: body && JSON.stringify(body),
      });
      const data = await r.json();
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      if (data.secret) authorization = "Bearer " + data.secret;
      return { status: r.status, data };
    };
  };
  const ana = client(app),
    bia = client(app),
    panel = client(admin);
  const password = "Aa-123";
  await ana("register", { login: "ana", password });
  await bia("register", { login: "bia", password });
  await db.sql("UPDATE users SET admin=1 WHERE login='bia'").run();
  assert.equal((await panel("beeReviews")).status, 401);
  assert.equal((await panel("login", { login: "bia", password })).status, 200);
  return { db, ana, bia, panel, signedOut: client(admin) };
}

test("um Accepted às 00h54 salva ontem se faltava treino e, caso contrário, entra em hoje", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-21T01:00:00-03:00"),
  });
  const { ana, bia } = await setup(t);
  const line =
    "98123456\t\t1014\tConsumo\tAccepted\tC++20\t0.000\t21/12/2026 00:54";
  const [bee] = beeRows(line);
  const payload = { title: "1014", bee, photo: await photo(25) };
  const first = (await ana("log", payload)).data.logs[0];
  assert.deepEqual(
    [first.date, first.credited, first.xp],
    ["2026-12-20", 1, 5],
  );
  await bia("log", { title: "1001", photo: await photo(37) });
  const second = (
    await bia("log", { ...payload, bee: { ...bee, run: 98123457 } })
  ).data.logs[0];
  assert.deepEqual(
    [second.date, second.credited, second.xp],
    ["2026-12-21", 1, 5],
  );
  for (const log of [first, second]) {
    assert.equal(log.title, "beecrowd 1014 · Consumo");
    assert.equal(
      log.submittedAt,
      Date.parse("2026-12-21T00:54:00-03:00") / 1000,
    );
  }
});

test("captura privada, consentimento, cancelamento, recusa e conferência no painel", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 11, 22, 16) });
  const { db, ana, bia, panel } = await setup(t);
  const title = "https://judge.beecrowd.com/es/problems/fullscreen/1023";
  const now = Math.floor(Date.now() / 1000);
  const receipt = {
    run: 99112233,
    code: "1023",
    submittedAt: now,
    share: true,
  };
  const image = await photo(14);
  const save = (bee) => ana("log", { title, photo: image, bee });
  assert.equal(
    (await ana("log", { title, bee: receipt, verifiedBy: "Ana" })).status,
    400,
  );
  for (const wrong of [
    { code: "1001" },
    { submittedAt: now + 600 },
    { run: -1 },
  ])
    assert.equal((await save({ ...receipt, ...wrong })).status, 400);
  const { data } = await save({
    ...receipt,
    share: "true",
    review: "approved",
  });
  const log = data.logs[0];
  assert.equal(log.title, "beecrowd 1023 · Estiagem");
  assert.deepEqual(
    [log.beeReview, log.verifiedBy, log.submission, log.xp],
    [null, null, null, 5],
  );
  assert.deepEqual((await panel("beeReviews")).data.list, []);
  assert.equal((await panel("beePhoto", { n: log.n, ticket: "" })).status, 404);
  const request = { n: log.n, receipt };
  assert.equal((await bia("beeReview", request)).status, 400);
  assert.equal(
    (
      await ana("beeReview", {
        n: log.n,
        receipt: { ...receipt, share: false },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await ana("beeReview", {
        n: log.n,
        receipt: { ...receipt, submittedAt: now - 86400 },
      })
    ).status,
    400,
  );
  assert.equal(
    (await ana("beeReview", request)).data.logs[0].beeReview,
    "pending",
  );
  const list = async () => (await panel("beeReviews")).data.list;
  const [first] = await list();
  assert.equal(first.login, "ana");
  assert.equal(first.photo, undefined);
  assert.equal(first.beeRun, undefined);
  assert.equal((await panel("status")).data.beeWaiting, 1);
  assert.match(
    (await panel("beePhoto", first)).data.photo,
    /^data:image\/jpeg;base64,/,
  );
  assert.equal((await ana("beePhoto", first)).status, 400);
  assert.equal(
    (await bia("decideBee", { ...first, approve: true, run: receipt.run }))
      .status,
    400,
  );
  assert.equal(
    (await bia("beeReview", { n: log.n, cancel: true })).status,
    409,
  );
  assert.equal(
    (await ana("beeReview", { n: log.n, cancel: true })).status,
    200,
  );
  await ana("beeReview", request);
  assert.equal((await panel("beePhoto", first)).status, 404);
  assert.equal(
    (await panel("decideBee", { ...first, approve: true, run: receipt.run }))
      .status,
    409,
  );
  const [again] = await list();
  assert.notEqual(again.ticket, first.ticket);
  assert.equal(
    (await panel("decideBee", { ...again, approve: false })).status,
    200,
  );
  const refused = (await ana("me")).data.logs[0];
  assert.deepEqual([refused.beeReview, refused.xp], ["declined", 5]);
  await ana("beeReview", request);
  const [final] = await list();
  const approve = { ...final, approve: true, run: receipt.run };
  assert.equal(
    (await panel("decideBee", { ...approve, run: 12345678 })).status,
    400,
  );
  const both = await Promise.all([
    panel("decideBee", approve),
    panel("decideBee", approve),
  ]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await panel("beePhoto", final)).status, 404);
  assert.equal((await ana("beeReview", request)).status, 409);
  const me = (await ana("me")).data;
  assert.deepEqual(
    [me.logs[0].beeReview, me.logs[0].verifiedBy, me.week.xp, me.week.total],
    ["approved", null, 13, 1],
  );
  assert.equal((await reports(db).dashboard()).confirmed, 1);
  assert.equal(
    (
      await db
        .sql("SELECT count(*) n FROM audit WHERE event LIKE '%beecrowd%'")
        .get()
    ).n,
    2,
  );
  assert.deepEqual(await list(), []);
  assert.equal((await save(receipt)).status, 400);
  // A second account may ask for review, but a run or identical photo cannot win twice.
  for (const [code, run, picture] of [
    ["1001", receipt.run, await photo(30)],
    ["1002", 99112234, image],
  ]) {
    const bee = { ...receipt, code, run };
    assert.equal(
      (await bia("log", { title: code, photo: picture, bee })).status,
      200,
    );
    const current = (await list()).find((r) => r.title.includes(code));
    assert.equal(
      (await panel("decideBee", { ...current, approve: true, run })).status,
      409,
    );
  }
  // The player's history keeps its date and cannot give points or a streak.
  const old = {
    ...receipt,
    code: "1000",
    run: 99112235,
    submittedAt: now - 86400,
  };
  const prev = (
    await ana("log", { title: "1000", photo: await photo(35), bee: old })
  ).data.logs[0];
  assert.deepEqual(
    [prev.date, prev.credited, prev.xp],
    [shift(day(), -1), 0, 0],
  );
  const oldTicket = (await list()).find((r) => r.n === prev.n);
  assert.equal(
    (await panel("decideBee", { ...oldTicket, approve: true, run: old.run }))
      .status,
    200,
  );
  assert.equal((await ana("me")).data.logs[0].xp, 0);
  const backup = await open(":memory:");
  t.after(() => backup.close());
  await copy(db, backup);
  assert.equal((await beeReviews(backup).list()).list.length, 2);
});

async function linkedAccount(t) {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-22T13:00:00-03:00"),
  });
  const env = { BEECROWD_APP: "acai", BEECROWD_API_TOKEN: "example.test.key" };
  const real = globalThis.fetch,
    calls = [];
  const run = {
    id: 91543210,
    answer: 1,
    problem: 1014,
    created: "2026-12-22T12:54:30-03:00",
  };
  const judge = { status: 200, run };
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (!String(url).startsWith("https://api.beecrowd.com.br/"))
      return real(url, opts);
    calls.push(url);
    return Response.json({ runs: [judge.run] }, { status: judge.status });
  });
  const fixture = await setup(t, env);
  await linkBee(fixture.db, "ana", "7777777");
  await fixture.db.sql("UPDATE users SET tour=0").run();
  const link = "https://judge.beecrowd.com/pt/runs/code/" + run.id;
  return { ...fixture, judge, calls, link };
}

test("registro pelo beecrowd exige a conta vinculada e consulta de novo ao salvar", async (t) => {
  const { db, ana, bia, panel, judge, calls, link } = await linkedAccount(t);
  const run = judge.run;
  const me = (await ana("me")).data;
  assert.equal(me.bee.id, "7777777");
  assert.ok(!JSON.stringify(me).includes("example.test.key"));
  assert.ok(
    !JSON.stringify((await bia("me?user=7777777")).data).includes("7777777"),
  );
  assert.equal(
    (await bia("submission", { link, beeUser: "7777777" })).status,
    400,
  );
  assert.equal(
    (
      await bia("log", {
        title: link,
        verifiedBy: "7777777",
        site: "beecrowd",
        submission: run.id,
      })
    ).status,
    400,
  );
  assert.equal((await ana("recent")).status, 400);
  assert.equal(calls.length, 0);
  const [ac] = (await ana("recent?bee=1")).data;
  assert.deepEqual(
    [ac.id, ac.name, ac.site, ac.date],
    [run.id, "Consumo", "beecrowd", "2026-12-22"],
  );
  const found = (await ana("submission", { link })).data;
  const payload = {
    title: found.title,
    link,
    submission: found.id,
    site: found.site,
  };
  assert.equal(found.title, "beecrowd 1014 · Consumo");
  assert.equal(calls.length, 2);
  for (const change of [{ answer: 6 }, { user: 7777778 }, { problem: 1001 }]) {
    judge.run = { ...run, ...change };
    assert.equal((await ana("log", payload)).status, 400);
  }
  judge.run = run;
  assert.equal(
    (await ana("log", { ...payload, submission: run.id + 1 })).status,
    400,
  );
  assert.equal((await ana("log", { ...payload, title: "1001" })).status, 400);
  assert.equal((await ana("me")).data.logs.length, 0);
  const saved = await ana("log", payload);
  assert.equal(saved.status, 200, saved.data.error);
  const log = saved.data.logs[0];
  assert.deepEqual(
    [
      log.beeRun,
      log.xp,
      log.hasPhoto,
      log.verifiedBy,
      log.submission,
      log.beeReview,
    ],
    [run.id, 10, 0, "7777777", null, null],
  );
  assert.equal(log.submittedAt, Date.parse(run.created) / 1000);
  assert.ok(calls.every((url) => url.includes("/users/submissions/7777777?")));
  assert.equal((await ana("log", { title: link })).status, 400);
  const bee = {
    code: "1014",
    run: run.id,
    submittedAt: log.submittedAt,
    share: true,
  };
  assert.equal(
    (await bia("log", { title: "1014", photo: await photo(20), bee })).status,
    200,
  );
  const [ticket] = (await panel("beeReviews")).data.list;
  assert.equal(
    (await panel("decideBee", { ...ticket, run: run.id, approve: true }))
      .status,
    409,
  );
  await linkBee(db, "ana", "off");
  assert.equal((await ana("submission", { link })).status, 400);
  assert.equal((await ana("me")).data.bee, undefined);
});

test("fora do ar, a captura ainda vale e pode ser confirmada pela API depois, uma vez", async (t) => {
  const { ana, panel, judge, calls, link } = await linkedAccount(t);
  const run = judge.run;
  judge.status = 503;
  assert.equal((await ana("submission", { link })).status, 400);
  const bee = {
    code: "1014",
    run: run.id,
    submittedAt: Date.parse(run.created) / 1000 - 30,
    share: true,
  };
  const log = (await ana("log", { title: "1014", photo: await photo(38), bee }))
    .data.logs[0];
  assert.equal(calls.length, 1);
  assert.deepEqual(
    [log.xp, log.beeReview, log.verifiedBy],
    [5, "pending", null],
  );
  const [ticket] = (await panel("beeReviews")).data.list;
  judge.status = 200;
  for (const change of [
    { problem: 1001 },
    { created: "2026-12-20T14:00:00Z" },
  ]) {
    judge.run = { ...run, ...change };
    assert.equal((await ana("confirm", { n: log.n })).status, 400);
    assert.equal((await ana("me")).data.logs[0].xp, 5);
  }
  judge.run = run;
  const ac = (await ana("confirm", { n: log.n })).data.logs[0];
  assert.deepEqual(
    [ac.beeReview, ac.verifiedBy, ac.xp, ac.submittedAt],
    [null, "7777777", 10, Date.parse(run.created) / 1000],
  );
  assert.equal((await ana("confirm", { n: log.n })).status, 400);
  assert.equal((await panel("beePhoto", ticket)).status, 404);
  assert.equal(
    (await panel("decideBee", { ...ticket, run: run.id, approve: true }))
      .status,
    409,
  );
  assert.equal((await ana("me")).data.week.xp, 10);
});

function screen(t, dir, fetcher) {
  const source = readFileSync(dir + "/index.html", "utf8");
  const w = new JSDOM(source, {
    url: "http://127.0.0.1:4173/",
    runScripts: "outside-only",
  }).window;
  t.after(() => w.close());
  // Both halves of the test use the same clock, including midnight fixtures.
  w.Date = Date;
  w.scrollTo = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function (result) {
    this.open = false;
    this.returnValue = result || "";
    this.dispatchEvent(new w.Event("close"));
  };
  w.fetch = fetcher;
  w.eval(
    readFileSync(
      dir + w.document.querySelector("script[type=module]").getAttribute("src"),
      "utf8",
    ),
  );
  return w;
}
async function until(ready) {
  for (let i = 0; i < 250; i++) {
    if (ready()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.fail("A interface não chegou ao estado esperado: " + ready);
}

const bridge =
  (client, calls = []) =>
  async (path, options) => {
    const route = path.slice(5).split("?")[0];
    if (["catalog", "questions", "contests", "history"].includes(route))
      return Response.json([]);
    calls.push({ route, body: options?.body });
    const { status, data } = await client(
      path.slice(5),
      options?.body && JSON.parse(options.body),
    );
    return Response.json(data, { status });
  };
function pasteAtProblem(w, text) {
  const event = new w.Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", {
    value: { getData: () => text },
  });
  const field = w.document.querySelector("#problem");
  field.dispatchEvent(event);
  assert.ok(event.defaultPrevented);
  assert.equal(field.value, "");
}
test("a colagem direta em Problema abre o importador e não transmite nome ou linguagem", async (t) => {
  const { db, ana } = await setup(t);
  await db.sql("UPDATE users SET tour=0").run();
  const calls = [];
  const w = screen(t, "dist", bridge(ana, calls));
  const $ = (s) => w.document.querySelector(s);
  await until(() => $("#log"));
  const row =
    "98123456\t\t1014\tConsumo\tAccepted\tC++20\t0.000\t05/04/2023 00:54";
  pasteAtProblem(w, row.replace("Accepted", "Wrong Answer"));
  assert.equal($("#beeForm .primary").disabled, true);
  $("dialog").close();
  pasteAtProblem(w, row);
  assert.equal($("#beeForm [name=code]").value, "1014");
  assert.equal($("#beeForm [name=run]").value, "98123456");
  $("#beeForm .primary").click();
  assert.equal($("#problem").value, "beecrowd 1014 · Consumo");
  assert.match($("#beeDetails").textContent, /05\/04\/2023.*00:54/);
  assert.ok($("#beeDay").textContent.includes("04/04"));
  assert.equal($("#shareBee").checked, false);
  assert.ok(!$("#beePaste"));
  assert.ok(
    calls.every(
      (c) => !c.body?.includes("C++20") && !c.body?.includes("98123456"),
    ),
  );
  const field = $("#problem");
  const inserted = row
    .replace("1014", "9999")
    .replace("Consumo", "Texto do jogador");
  field.value = inserted;
  field.dispatchEvent(
    new w.InputEvent("input", {
      bubbles: true,
      data: inserted,
      inputType: "insertText",
    }),
  );
  assert.equal(field.value, "");
  assert.match($("#beeName").textContent, /Fora do catálogo/);
  $("#beeForm .primary").click();
  assert.equal($("#problem").value, "beecrowd 9999");
  assert.equal($("#log [name=category]").hidden, false);
  assert.ok($("#shareBee") && !$("#shareBee").checked);
});

test("um link privado só envia o endereço canônico à API e permite usar captura se a API falhar", async (t) => {
  const { ana, judge, link } = await linkedAccount(t);
  const apiCalls = [];
  const w = screen(t, "dist", bridge(ana, apiCalls));
  const $ = (s) => w.document.querySelector(s);
  await until(() => $("#log"));
  judge.status = 403;
  const input = $("#problem");
  input.value = link + "?dado=reservado#sufixo";
  input.dispatchEvent(new w.Event("input", { bubbles: true }));
  await until(() => $("#matches").textContent.includes("autorização"));
  assert.equal($("#log .primary").disabled, true);
  assert.deepEqual(
    JSON.parse(apiCalls.find((c) => c.route === "submission").body),
    { link },
  );
  $('[data-do="importBee"]').click();
  assert.equal($("#beeForm [name=run]").value, String(judge.run.id));
  assert.equal(
    $("#beeForm a").href,
    "https://judge.beecrowd.com/pt/authorizations/app/acai",
  );
  assert.ok(apiCalls.every((c) => !c.body?.includes("reservado")));
});

test("problema fora do catálogo usa número, categoria e captura, sem novo crédito ao mudar de título", async (t) => {
  const { db, ana, panel } = await setup(t);
  const submittedAt = Math.floor(Date.now() / 1000);
  const bee = { run: 90234567, code: "9999", submittedAt, share: true };
  const draft = { title: "beecrowd 9999", bee, photo: await photo(32) };
  assert.equal((await ana("log", draft)).status, 400);
  const saved = await ana("log", { ...draft, category: "Grafos" });
  assert.equal(saved.status, 200, saved.data.error);
  const log = saved.data.logs[0];
  assert.deepEqual(
    [log.source, log.category, log.level, log.beeReview, log.url],
    [
      "beecrowd",
      "Grafos",
      null,
      "pending",
      "https://judge.beecrowd.com/pt/problems/view/9999",
    ],
  );
  const [request] = (await panel("beeReviews")).data.list;
  assert.equal(
    (await panel("decideBee", { ...request, approve: true, run: bee.run }))
      .status,
    200,
  );
  await db
    .sql("UPDATE logs SET title='beecrowd 9999 · Título antigo' WHERE rowid=?")
    .run(log.n);
  const next = {
    ...draft,
    category: "Grafos",
    photo: await photo(46),
    bee: { ...bee, run: 90234568 },
  };
  assert.equal((await ana("log", next)).status, 400);
  assert.equal((await ana("me")).data.logs.length, 1);
});

test("o app consulta a API por ação da pessoa, conserva a alternativa por foto e confirma sem foto", async (t) => {
  const { ana, judge, calls } = await linkedAccount(t);
  const w = screen(t, "dist", bridge(ana));
  const $ = (s) => w.document.querySelector(s);
  await until(() => $("#log"));
  assert.equal(calls.length, 0);
  $('[data-do="recent"]').click();
  await until(() => $('[data-do="pick"]'));
  $('[data-do="pick"]').click();
  assert.match($("#evidence").textContent, /AC confirmado/);
  assert.equal($("#log .primary").disabled, false);
  judge.status = 503;
  $("#log .primary").click();
  await until(() => $("#logError")?.textContent);
  assert.match($("#logError").textContent, /captura/);
  $('[data-do="importBee"]').click();
  assert.equal($("#beeForm [name=run]").value, String(judge.run.id));
  assert.equal($("#beeForm [name=stamp]").value, "2026-12-22T12:54:30");
  $("#beeForm .primary").click();
  assert.equal($("#log .primary").disabled, true);
  judge.status = 200;
  $('[data-do="checkBee"]').click();
  await until(() => !$("#log .primary").disabled);
  assert.equal($("#shareBee"), null);
  $("#log .primary").click();
  await until(() => $(".week"));
  const [log] = (await ana("me")).data.logs;
  assert.deepEqual(
    [log.title, log.xp, log.hasPhoto, log.verifiedBy],
    ["beecrowd 1014 · Consumo", 10, 0, "7777777"],
  );
});

test("da colagem e foto no app até o painel, sem transmitir a tabela da pessoa", async (t) => {
  const { db, ana, signedOut } = await setup(t);
  await db.sql("UPDATE users SET tour=0").run();
  const calls = [];
  const w = screen(t, "dist", bridge(ana, calls));
  const $ = (s) => w.document.querySelector(s);
  await until(() => $("#log"));
  const change = (field, value) => {
    $(field).value = value;
    $(field).dispatchEvent(new w.Event("input", { bubbles: true }));
  };
  $('[data-do="importBee"]').click();
  const row =
    "93847125\t1023 - Estiagem\tAccepted\tC++17\t0.012\t05/04/2023 13:12:14";
  change("#beePaste", row.replace("Accepted", "Wrong Answer"));
  assert.equal($("#beeForm .primary").disabled, true);
  change(
    "#beePaste",
    row +
      "\n" +
      row
        .replace("93847125", "93847126")
        .replace("1023", "1001")
        .replace("Estiagem", "DADO PRIVADO"),
  );
  assert.equal(w.document.querySelectorAll("#beeRows button").length, 2);
  $("#beeRows button").click();
  $("#beeForm .primary").click();
  assert.equal($("#problem").value, "beecrowd 1023 · Estiagem");
  assert.equal($("#shareBee").checked, false);
  assert.equal($("#log .primary").disabled, true);
  assert.match($("#evidence").textContent, /Só histórico/);
  $("#shareBee").click();
  change("#problem", "4A");
  assert.equal($("#shareBee"), null);
  assert.ok($("#beeBox").hidden);
  change("#problem", "https://judge.beecrowd.com/pt/runs/code/93847125");
  $('[data-do="importBee"]').click();
  assert.equal($("#beeForm [name=run]").value, "93847125");
  change("#beePaste", row.replace("93847125", "93847126"));
  assert.equal($("#beeForm .primary").disabled, true);
  change("#beePaste", row);
  $("#beeForm .primary").click();
  assert.equal($("#shareBee").checked, false);
  $("#shareBee").click();
  const image = await photo(19);
  // Almost square, so the longest side alone would leave too many pixels.
  let drawn;
  w.createImageBitmap = async () => ({ width: 2400, height: 2200, close() {} });
  w.HTMLCanvasElement.prototype.getContext = () => ({
    drawImage: (_, x, y, width, height) => (drawn = [width, height]),
  });
  w.HTMLCanvasElement.prototype.toDataURL = () => image;
  Object.defineProperty($("#file"), "files", {
    value: [new w.File(["image"], "example.jpg")],
  });
  $("#file").dispatchEvent(new w.Event("change", { bubbles: true }));
  await until(() => !$("#log .primary").disabled);
  assert.ok(drawn[0] * drawn[1] <= 5000000, "cabe no limite do servidor");
  assert.ok(drawn[0] > 2200, "o texto continua legível");
  $("#log .primary").click();
  await until(() => $(".week"));
  assert.ok(
    calls.every(
      (c) => !c.body?.includes("DADO PRIVADO") && !c.body?.includes("C++17"),
    ),
  );
  assert.equal(
    JSON.parse(calls.find((c) => c.route === "log").body).bee.share,
    true,
  );
  assert.equal((await ana("me")).data.logs[0].beeReview, "pending");

  const panel = screen(t, "admin-dist", bridge(signedOut));
  const select = (s) => panel.document.querySelector(s);
  select("#login [name=login]").value = "bia";
  select("#login [name=password]").value = "Aa-123";
  select("#login button").click();
  await until(() => select("#beeWaiting")?.textContent === "1");
  select('[data-id="beeReviews"]').click();
  await until(() => select(".beeCase"));
  assert.equal(select(".beeCase img").hasAttribute("src"), false);
  select('[data-do="beePhoto"]').click();
  await until(() => select(".beeCase img").src);
  select(".beeCase input").value = "93847125";
  select('[data-do="approveBee"]').click();
  select("dialog").close("ok");
  await until(() => select("#content").textContent.includes("Nenhum pedido"));
  assert.equal((await ana("me")).data.logs[0].beeReview, "approved");
});

test("painel não expõe capturas antigas e funciona antes da migração do app", async (t) => {
  const db = await open(":memory:");
  t.after(() => db.close());
  await db
    .sql(
      "CREATE TABLE logs(id TEXT, date TEXT, title TEXT, photo BLOB, hash TEXT)",
    )
    .run();
  await db
    .sql("INSERT INTO logs VALUES('a','2026-01-01','1001',X'42','abc')")
    .run();
  const bee = beeReviews(db);
  assert.equal(await bee.waiting(), 0);
  assert.match(beePage(await bee.list()), /atualização/);
  await migrate(db);
  await migrate(db);
  assert.deepEqual(await bee.list(), { ready: true, list: [] });
});
