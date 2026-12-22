// Losing the password and leaving for good.
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import sharp from "sharp";
import { newRescue } from "./accounts.js";
import { createApp } from "./app.js";
import { open } from "./db.js";
import { operations } from "./operations.js";
import { copy, migrate } from "./schema.js";

async function start(t) {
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
  const host = "http://127.0.0.1:" + server.address().port;
  // Each person keeps the own session, like a phone does.
  const phone = () => {
    let cookie = "";
    return async (route, body) => {
      const r = await fetch(host + "/api/" + route, {
        method: body ? "POST" : "GET",
        headers: { cookie, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      return { status: r.status, data: await r.json() };
    };
  };
  const player = async (login) => {
    const call = phone();
    const r = await call("register", {
      login,
      name: login,
      password: "Aa-123",
    });
    assert.equal(r.status, 200, r.data.error);
    return call;
  };
  return { db, phone, player };
}
async function picture(x) {
  const drawing = `<svg width="100" height="80"><rect width="100" height="80" fill="navy"/><path fill="white" d="M${x} 30h40v8H${x}z"/></svg>`;
  const jpeg = await sharp(Buffer.from(drawing)).jpeg().toBuffer();
  return "data:image/jpeg;base64," + jpeg.toString("base64");
}

test("o código de recuperação troca a senha uma vez e tira quem estava dentro", async (t) => {
  const { db, phone, player } = await start(t);
  const ana = await player("ana");
  await player("bia");
  assert.equal((await ana("me")).data.rescue, false);
  assert.equal((await phone()("rescue", { password: "Aa-123" })).status, 401);
  // A wrong password in here must not look like the end of the session.
  assert.equal((await ana("rescue", { password: "errada" })).status, 400);
  const first = (await ana("rescue", { password: "Aa-123" })).data;
  assert.match(first.code, /^([A-HJKMNP-Z2-9]{4}-){3}[A-HJKMNP-Z2-9]{4}$/);
  assert.deepEqual(Object.keys(first), ["code"]);
  const { code } = (await ana("rescue", { password: "Aa-123" })).data;
  const me = (await ana("me")).data;
  assert.equal(me.rescue, true);
  assert.ok(!JSON.stringify(me).includes(code));
  // The database does not know the code itself.
  const [saved] = await db.sql("SELECT * FROM rescue").all();
  assert.ok(!Object.values(saved).includes(code));

  const lost = phone();
  const recover = (login, code, password = "Bb-456") =>
    lost("recover", { login, code, password });
  assert.equal((await recover("ana", first.code)).status, 401);
  assert.equal((await recover("bia", code)).status, 401);
  assert.equal((await recover("ninguem", code)).status, 401);
  assert.equal((await recover("ana", code, "fraca")).status, 400);
  // Typed from paper, without the dashes and in any case.
  const typed = " " + code.replaceAll("-", " ").toLowerCase();
  const back = await recover("Ana", typed);
  assert.equal(back.status, 200, back.data.error);
  assert.equal(back.data.login, "ana");
  assert.equal(back.data.rescue, false);
  assert.equal((await lost("me")).status, 200);
  assert.equal((await ana("me")).status, 401);
  assert.equal((await recover("ana", code, "Cc-789")).status, 401);
  const enter = (password) => phone()("login", { login: "ana", password });
  assert.equal((await enter("Aa-123")).status, 401);
  assert.equal((await enter("Bb-456")).status, 200);

  // Whoever had the old password may have made a code with it.
  await lost("rescue", { password: "Bb-456" });
  await lost("password", { current: "Bb-456", password: "Dd-012" });
  assert.equal((await lost("me")).data.rescue, false);
});

test("o admin cria um código de um dia para quem não tem, menos para si", async (t) => {
  const { db, phone, player } = await start(t);
  await player("ana");
  await player("dona");
  await player("fora");
  await db.sql("UPDATE users SET admin=1 WHERE login='dona'").run();
  await db.sql("UPDATE users SET suspended=1 WHERE login='fora'").run();
  const ops = operations(db),
    session = { login: "dona" };
  for (const login of ["dona", "fora", "ninguem"])
    await assert.rejects(ops.rescue(session, { login }));
  const { code } = await ops.rescue(session, { login: "ana" });
  const [line] = await db.sql("SELECT * FROM audit").all();
  assert.deepEqual([line.actor, line.target], ["dona", "ana"]);
  assert.ok(!Object.values(line).includes(code));
  const recover = () =>
    phone()("recover", { login: "ana", code, password: "Bb-456" });
  await db.sql("UPDATE rescue SET until=?").run(Date.now() - 1);
  assert.equal((await recover()).status, 401);
  await db.sql("UPDATE rescue SET until=?").run(Date.now() + 1000);
  assert.equal((await recover()).status, 200);
});

test("mandado duas vezes ao mesmo tempo, o código vale uma vez só", async (t) => {
  const { phone, player } = await start(t);
  const ana = await player("ana");
  const { code } = (await ana("rescue", { password: "Aa-123" })).data;
  const both = await Promise.all(
    ["Bb-456", "Cc-789"].map((password) =>
      phone()("recover", { login: "ana", code, password }),
    ),
  );
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 401]);
});

test("os códigos não se repetem nem usam sinais parecidos", () => {
  const codes = Array.from({ length: 200 }, () => newRescue("x", "own").code);
  assert.equal(new Set(codes).size, 200);
  assert.doesNotMatch(codes.join(""), /[ILO01]/);
});

// Tables that say nothing about anybody.
const impersonal = ["bee_requests", "pulse"];
// Tables that the daily copy leaves out: what opens an account, counters and
// what the judges can tell again.
const uncopied = [
  "admin_sessions",
  "attempts",
  "bee_requests",
  "history",
  "invites",
  "pulse",
  "rescue",
  "sessions",
  "strikes",
];
test("a conta excluída não deixa nada para trás, e os outros seguem iguais", async (t) => {
  const real = globalThis.fetch;
  const sent = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (!String(url).startsWith("https://")) return real(url, options);
    sent.push(String(url));
    return Response.json({});
  });
  const { db, phone, player } = await start(t);
  const ana = await player("ana"),
    bia = await player("bia"),
    dona = await player("dona");
  const { id } = await db.sql("SELECT id FROM users WHERE login='ana'").get();
  const ops = operations(db),
    session = { login: "dona", sid: "s" };
  // Something in every table.
  await ana("room", { create: true, name: "Trio" });
  const { group } = (await ana("me")).data;
  await bia("room", { code: group });
  await ana("invite", { make: "team" });
  await ana("friend", { action: "request", login: "bia" });
  await dona("friend", { action: "request", login: "ana" });
  await ana("log", { title: "cses 1068", photo: await picture(10) });
  await bia("log", { title: "cses 1068", photo: await picture(20) });
  const { today } = (await ana("me")).data;
  await ana("cheer", { login: "bia", date: today, on: true });
  const liked = await bia("cheer", { login: "ana", date: today, on: true });
  assert.equal(liked.status, 200, liked.data.error);
  await ana("practice", { title: "4A" });
  await ana("track", { kind: "view", detail: "Hoje" });
  await ana("feedback", { kind: "Bug", message: "Travou" });
  await ana("feedback", { kind: "Denúncia", message: "Oi", target: "bia" });
  await bia("feedback", { kind: "Denúncia", message: "Oi", target: "ana" });
  await ana("suggest", {
    name: "Lista 1",
    url: "https://example.org/lista",
    category: "Grafos",
  });
  await ana("rescue", { password: "Aa-123" });
  await ana("password", { current: "errada", password: "Bb-456" });
  await phone()("login", { login: "ana", password: "errada" });
  await ops.rescue(session, { login: "ana" });
  await ops.moderate(session, "revokeAll", { login: "ana" });
  assert.equal((await ana("me")).status, 401);
  const back = await ana("login", { login: "ana", password: "Aa-123" });
  assert.equal(back.status, 200, back.data.error);
  await db.batch([
    ["INSERT INTO history VALUES(?,'ana_cf',0,'[]')", id],
    ["INSERT INTO admin_sessions VALUES('s','h',?,'',0,0,0)", id],
    ["INSERT INTO audit VALUES(0,'Captura','dona','ana · registro 1','')"],
    ["INSERT INTO audit VALUES(0,'Outra pessoa','dona','ana_2','')"],
    ["UPDATE users SET csesUser='ana_cses',csesToken='segredo' WHERE id=?", id],
  ]);
  const tables = (
    await db.sql("SELECT name FROM sqlite_master WHERE type='table'").all()
  ).map((a) => a.name);
  // Where each table mentions this person, by the id or by the login.
  const traces = async () => {
    const found = {};
    for (const table of tables) {
      const rows = await db.sql("SELECT * FROM " + table).all();
      const n = rows.filter((row) =>
        Object.values(row).some(
          (v) =>
            typeof v === "string" &&
            (v.includes(id) || /(^|:)ana($| ·)|ana_cf/.test(v)),
        ),
      ).length;
      if (n) found[table] = n;
    }
    return found;
  };
  // A new table has to be filled above and emptied by schema.js.
  assert.deepEqual(
    Object.keys(await traces()).sort(),
    tables.filter((name) => !impersonal.includes(name)).sort(),
  );
  // And has to be in the daily copy, unless it is in the list above.
  const backup = await open(":memory:");
  await copy(db, backup);
  const missing = [];
  for (const table of tables)
    if (!(await backup.sql("SELECT 1 FROM " + table).get()))
      missing.push(table);
  backup.close();
  assert.deepEqual(missing.sort(), uncopied);

  const leave = (login, password) => phone()("erase", { login, password });
  assert.equal((await leave("ana", "errada")).status, 403);
  assert.equal((await leave("ninguem", "Aa-123")).status, 403);
  assert.equal((await ana("me")).status, 200, "segue dentro");
  await db.sql("UPDATE users SET admin=1 WHERE login='dona'").run();
  assert.equal((await leave("dona", "Aa-123")).status, 400);
  // From the page outside the app, even when suspended.
  await db.sql("UPDATE users SET suspended=1 WHERE login='ana'").run();
  const gone = await leave("ANA", "Aa-123");
  assert.equal(gone.status, 200, gone.data.error);
  assert.deepEqual(gone.data, {});
  assert.deepEqual(await traces(), {});
  assert.equal((await ana("me")).status, 401);
  assert.equal((await leave("ana", "Aa-123")).status, 403);
  // The authorization on CSES ends there too.
  assert.ok(sent.some((url) => url.endsWith("/logout")));

  const left = (await bia("me")).data;
  assert.equal(left.logs.length, 1);
  assert.equal(left.group, group);
  assert.deepEqual(left.board.map((a) => [a.login, a.captain]).sort(), [
    ["bia", true],
    ["dona", false],
  ]);
  const lines = await db.sql("SELECT target FROM audit ORDER BY rowid").all();
  assert.deepEqual(
    lines.map((a) => a.target),
    [
      "conta excluída",
      "conta excluída",
      "conta excluída · registro 1",
      "ana_2",
      "",
    ],
  );
  const [question] = await db.sql("SELECT name,author FROM questions").all();
  assert.deepEqual(Object.values(question), ["Lista 1", null]);
  // The name is free again, and starts from nothing.
  const again = await player("ana");
  assert.equal((await again("me")).data.logs.length, 0);
});

test("quem sai por último leva a equipe junto", async (t) => {
  const { db, player } = await start(t);
  const ana = await player("ana");
  await ana("room", { create: true, name: "Solo" });
  await ana("erase", { login: "ana", password: "Aa-123" });
  assert.equal(await db.sql("SELECT 1 FROM teams").get(), undefined);
});
