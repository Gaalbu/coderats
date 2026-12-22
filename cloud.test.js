import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { promisify } from "node:util";
import sharp from "sharp";
import { fakeTurso, testEnv } from "./test-env.js";
import { open, cloud } from "./db.js";
import { migrate } from "./schema.js";
import { operations } from "./operations.js";
import { adminServer } from "./admin-server.js";
import { privateAccess } from "./access.js";
import { reports } from "./reports.js";
import { social } from "./social.js";

const run = promisify(execFile);
const listen = (server, port) =>
  new Promise((ready) => server.listen(port, "127.0.0.1", ready));
test("a fila de escrita desfaz tudo quando um passo falha", async () => {
  const db = await open(":memory:");
  await migrate(db);
  await assert.rejects(
    db.batch([
      ["INSERT INTO users(id,login) VALUES('1','ana')"],
      ["INSERT INTO users(id,login) VALUES('2','ana')"],
    ]),
  );
  assert.equal((await db.sql("SELECT count(*) AS n FROM users").get()).n, 0);
  db.close();
});
test("a equipe nunca passa de três nem fica sem liderança", async () => {
  const db = await open(":memory:");
  await migrate(db);
  for (const n of [1, 2, 3, 4, 5])
    await db
      .sql("INSERT INTO users(id,name,login) VALUES(?,?,?)")
      .run("u" + n, "P" + n, "p" + n);
  const { team } = social(db);
  const user = (n) => ({ id: "u" + n, name: "P" + n });
  await team(user(1), { create: true });
  const { code } = await db.sql("SELECT code FROM teams").get();
  const joins = await Promise.allSettled(
    [2, 3, 4, 5].map((n) => team(user(n), { code })),
  );
  assert.equal(joins.filter((j) => j.status === "fulfilled").length, 2);
  await team(user(1), { leave: true });
  const { owner } = await db.sql("SELECT owner FROM teams").get();
  const members = await db.sql("SELECT id FROM users WHERE room=?").all(code);
  assert.equal(members.length, 2);
  assert.ok(members.some((m) => m.id === owner));
  for (const { id } of members) await team({ id, name: "X" }, { leave: true });
  assert.equal(await db.sql("SELECT 1 FROM teams").get(), undefined);
  db.close();
});
// What the computer of the owner went through when its internet fell.
test("a queda de conexão com o banco é tentada de novo e contada uma vez só", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "acai-queda-")),
    turso = fakeTurso(join(dir, "nuvem.sqlite"), "segredo");
  await listen(turso, 0);
  const real = globalThis.fetch;
  // The codes the next requests to the database fail with. One that stays is
  // an internet that did not come back.
  let falls = [],
    down = null,
    asked = 0;
  t.mock.method(globalThis, "fetch", async (request, options) => {
    if (!String(request.url || request).includes(turso.address().port))
      return real(request, options);
    asked++;
    const code = down || falls.shift();
    if (code)
      throw new TypeError("fetch failed", {
        cause: Object.assign(Error(code), { code }),
      });
    return real(request, options);
  });
  const db = await cloud({
    TURSO_DATABASE_URL: "http://127.0.0.1:" + turso.address().port,
    TURSO_AUTH_TOKEN: "segredo",
  });
  const access = privateAccess(testEnv("0", "48745")),
    ops = operations(db),
    panel = adminServer(db, access, ops, reports(db));
  await listen(panel, access.port);
  t.after(async () => {
    for (const s of [panel, turso]) {
      s.closeAllConnections();
      await new Promise((done) => s.close(done));
    }
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  });
  await migrate(db);
  const count = () => db.sql("SELECT count(*) AS n FROM users").get();
  const add = (id) => db.sql("INSERT INTO users(id) VALUES(?)").run(id);
  falls = ["ENOTFOUND", "ECONNRESET"];
  assert.equal((await count()).n, 0);
  falls = ["ENOTFOUND"];
  await add("a");
  // This one may have arrived, so it is not sent again.
  falls = ["ECONNRESET"];
  asked = 0;
  await assert.rejects(add("b"), (e) => e.unreachable);
  assert.equal(asked, 1);
  assert.equal((await count()).n, 1);
  // A refusal of the database is not a fall.
  asked = 0;
  await assert.rejects(add("a"), (e) => !e.unreachable);
  assert.equal(asked, 1);

  const said = [];
  for (const kind of ["log", "error"])
    t.mock.method(console, kind, (...text) => said.push(text.join(" ")));
  const status = () =>
    fetch("http://127.0.0.1:" + access.port + "/api/status", {
      headers: { Authorization: "Bearer " + "a".repeat(48) },
    });
  down = "ENOTFOUND";
  for (let i = 0; i < 2; i++) {
    const r = await status();
    assert.equal(r.status, 503);
    assert.match((await r.json()).error, /Sem conexão com o banco/);
  }
  assert.equal(said.length, 1);
  assert.match(said[0], /Sem conexão com o banco/);
  down = null;
  ops.start();
  for (let i = 0; i < 100 && said.length < 2; i++)
    await new Promise((next) => setTimeout(next, 20));
  ops.stop();
  assert.match(said[1], /voltou/);
});
test("nuvem: importa o banco local, atende pela função e abre o painel à parte", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "acai-nuvem-")),
    secret = "token-de-teste";
  const closing = [];
  t.after(async () => {
    for (const s of closing) {
      s.closeAllConnections?.();
      await new Promise((done) => s.close(done));
    }
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  });
  const turso = fakeTurso(join(dir, "nuvem.sqlite"), secret);
  closing.push(turso);
  await listen(turso, 48741);
  const env = {
    ...testEnv("0", "48743", join(dir, "local.sqlite")),
    TURSO_DATABASE_URL: "http://127.0.0.1:48741",
    TURSO_AUTH_TOKEN: secret,
  };
  await assert.rejects(cloud({ TURSO_DATABASE_URL: env.TURSO_DATABASE_URL }));

  // A local history with gaps in the row numbers must keep them.
  const photo = await sharp(
    Buffer.from(
      '<svg width="90" height="80"><rect width="90" height="80" fill="navy"/><path fill="white" d="M20 30h50v8H20z"/></svg>',
    ),
  )
    .jpeg()
    .toBuffer();
  const local = await open(env.DB);
  await migrate(local);
  await local.batch([
    [
      "INSERT INTO users(id,name,login,rating,handle,challenge) VALUES('x','Ana','ana',800,'','Acai')",
    ],
    ["INSERT INTO sessions(hash,id,expires,sid) VALUES('h','x',9e15,'s')"],
    ...[3, 7, 9, 12, 15, 16, 17, 18, 40].map((n) => [
      "INSERT INTO logs(rowid,id,date,title,photo,tags) VALUES(?,'x','2025-01-02',?,?,'[]')",
      n,
      "P" + n,
      photo,
    ]),
  ]);
  const node = (...args) => run(process.execPath, args, { env });
  await node("migrate.js");
  await node("import.js", env.DB);
  await assert.rejects(node("import.js", env.DB), /já tem contas/);
  const db = await cloud(env);
  closing.push({ close: (done) => done(db.close()) });
  const rows = await db
    .sql("SELECT rowid AS n,photo FROM logs ORDER BY rowid")
    .all();
  assert.equal(rows.length, 9);
  assert.equal(rows.at(-1).n, 40);
  assert.deepEqual(rows[0].photo, photo);
  assert.equal(await db.sql("SELECT 1 FROM sessions").get(), undefined);
  assert.equal(
    (await db.sql("SELECT challenge FROM users").get()).challenge,
    null,
  );
  assert.ok(await local.sql("SELECT 1 FROM sessions").get());
  local.close();

  // The same function Vercel runs.
  Object.assign(process.env, {
    TURSO_DATABASE_URL: env.TURSO_DATABASE_URL,
    TURSO_AUTH_TOKEN: secret,
    APP_ORIGIN: "https://127.0.0.1:48742",
    VERCEL: "1",
  });
  const { default: handler } = await import("./api/index.js");
  const app = createServer(handler);
  closing.push(app);
  await listen(app, 48742);
  const call = (path, body, cookie = "", ip = "192.0.2.1") =>
    fetch("http://127.0.0.1:48742/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        cookie,
        "X-Real-Ip": ip,
        Origin: process.env.APP_ORIGIN,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
    });
  assert.equal((await call("healthz")).status, 200);
  const password = "Aa-123";
  const joined = await call("api/register", { login: "bia", password });
  assert.equal(joined.status, 200);
  const cookie = joined.headers.get("set-cookie").split(";")[0];
  const entry = {
    title: "4A",
    photo: "data:image/jpeg;base64," + photo.toString("base64"),
    attempt: "b".repeat(32),
  };
  const logged = await (await call("api/log", entry, cookie)).json();
  assert.equal(logged.habit.count, 1);
  assert.equal(logged.board.length, 2);
  // Sending the same attempt twice, even at once, saves it once.
  const twice = { ...entry, title: "71A", attempt: "c".repeat(32) };
  twice.photo =
    "data:image/jpeg;base64," +
    (await sharp(photo).negate().jpeg().toBuffer()).toString("base64");
  const both = await Promise.all(
    [1, 2].map(() => call("api/log", twice, cookie)),
  );
  assert.deepEqual(
    both.map((r) => r.status),
    [200, 200],
  );
  assert.equal((await both[0].json()).logs.length, 2);
  const image = await call("api/photo/" + logged.logs[0].n, null, cookie);
  assert.equal(image.headers.get("content-type"), "image/jpeg");
  assert.ok(
    (await sharp(Buffer.from(await image.arrayBuffer())).metadata()).width,
  );
  assert.equal(
    (
      await call(
        "api/feedback",
        { kind: "Denúncia", message: "Nome ruim", target: "ana" },
        cookie,
      )
    ).status,
    200,
  );
  for (let i = 0; i < 15; i++)
    await call("api/login", { login: "!" }, "", "192.0.2.9");
  const blocked = { login: "bia", password };
  assert.equal((await call("api/login", blocked, "", "192.0.2.9")).status, 429);
  assert.equal((await call("api/login", blocked, "", "192.0.2.8")).status, 200);

  // The panel is another program, opened only when needed.
  await node("owner.js", "bia");
  await assert.rejects(node("owner.js", "ana"));
  const ops = operations(db, { backupDir: join(dir, "copias") });
  const panel = adminServer(
    db,
    privateAccess({ ADMIN_PORT: "48743" }),
    ops,
    reports(db),
  );
  closing.push(panel);
  await listen(panel, 48743);
  const host = "http://127.0.0.1:48743";
  const manage = async (path, body, key = "") => {
    const r = await fetch(host + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Origin: host,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
    });
    assert.equal(r.status, 200);
    return r.json();
  };
  const { secret: key } = await manage("login", { login: "bia", password });
  const report = await manage("admin?days=7", null, key);
  assert.equal(report.feedback[0].target, "ana");
  assert.equal(report.accounts, 2);
  // Someone lost the password and asked for help.
  const { code } = await manage("rescue", { login: "ana" }, key);
  const lost = { login: "ana", code, password: "Outra#9" };
  const recover = () => call("api/recover", lost, "", "192.0.2.7");
  assert.equal((await recover()).status, 200);
  assert.equal((await recover()).status, 401);
  await manage("suspend", { login: "ana", suspended: true }, key);
  await manage("backup", {}, key);
  const status = await manage("operations", null, key);
  assert.equal(status.online, null);
  assert.ok(status.backup.last);
  assert.ok(status.users.find((u) => u.login === "ana").suspended);
  const saved = await open(
    join(dir, "copias", readdirSync(join(dir, "copias"))[0]),
  );
  assert.equal((await saved.sql("SELECT count(*) AS n FROM logs").get()).n, 11);
  saved.close();
});
