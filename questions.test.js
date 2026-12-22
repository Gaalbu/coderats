import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { createApp } from "./app.js";
import { questions } from "./questions.js";
import { choices } from "./problems.js";
import { problemIndex } from "./classify.js";
import { questionsPage } from "./dashboard.js";
import { reports } from "./reports.js";
const outside = {
  name: "Soma de Pares",
  url: "https://neps.academy/br/exercise/1",
  level: "800",
  category: "Simulação",
};
test("sugestão só chega ao app depois de aprovada", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const db = await open(":memory:");
  await migrate(db);
  const server = createServer(createApp(db, { port: 48755 })).listen(48755, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
    db.close();
  });
  let cookie = "";
  const call = async (path, body) => {
    const r = await fetch("http://127.0.0.1:48755/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { cookie, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    cookie ||= r.headers.get("set-cookie")?.split(";")[0];
    return { status: r.status, data: await r.json() };
  };
  assert.equal((await call("suggest", outside)).status, 401);
  cookie = "";
  await call("register", { login: "ana", password: "Aa-123" });
  for (const bad of [
    { name: "" },
    { url: "javascript:alert(1)" },
    { url: "http://neps.academy/a" },
    { url: "https://a:b@neps.academy/" },
    { level: "850" },
    { category: "Inventada" },
  ])
    assert.equal((await call("suggest", { ...outside, ...bad })).status, 400, JSON.stringify(bad));
  assert.match(
    (await call("suggest", { ...outside, url: "https://codeforces.com/problemset/problem/4/A" })).data.error,
    /Watermelon/,
  );
  assert.match(
    (await call("suggest", { ...outside, url: "https://cses.fi/problemset/task/1068" })).data.error,
    /Weird Algorithm/,
  );
  assert.equal((await call("suggest", { ...outside, level: "" })).status, 200);
  assert.equal((await call("suggest", outside)).status, 400);
  assert.deepEqual((await call("questions")).data, []);
  const panel = questions(db);
  assert.equal(await panel.waiting(), 1);
  const [waiting] = (await panel.all()).list;
  assert.equal(waiting.login, "ana");
  // The administrator has to say how hard it is.
  await assert.rejects(panel.save({ ...outside, n: waiting.n, level: "" }), /rating/);
  await panel.save({ ...outside, n: waiting.n });
  assert.equal(await panel.waiting(), 0);
  t.mock.timers.tick(61000);
  const { data: live } = await call("questions");
  assert.equal(live.length, 1);
  assert.equal(live[0].level, 800);
  const found = choices({ logs: [], rating: 800 }, "ACaí", [], live);
  assert.equal(found[0].url, outside.url);
  const find = problemIndex([], live);
  assert.equal(find(outside.url).name, outside.name);
  assert.equal(find("soma de pares").s, "ACaí");
  assert.equal(find(String(live[0].n)), undefined);
  await panel.remove(waiting.n);
  t.mock.timers.tick(61000);
  assert.deepEqual((await call("questions")).data, []);
});
test("painel novo abre com o banco ainda sem a atualização", async () => {
  const db = await open(":memory:");
  await migrate(db);
  await db.batch([
    ["DROP TABLE questions"],
    ["DROP INDEX credited_logs"],
    ["ALTER TABLE logs DROP COLUMN xp"],
    ["INSERT INTO users(id,login,name,room,rating,handle) VALUES('1','ana','Ana',NULL,800,'')"],
    ["INSERT INTO logs(id,date,title) VALUES('1','2026-01-01','A')"],
  ]);
  const panel = questions(db);
  assert.equal(await panel.waiting(), 0);
  assert.match(questionsPage(await panel.all()), /publicada/);
  await assert.rejects(panel.save(outside), /Publique/);
  assert.equal((await reports(db).dashboard()).people[0].xp, 10);
  db.close();
});
test("beta fechado recusa conta nova e diz o motivo", async (t) => {
  const db = await open(":memory:");
  await migrate(db);
  const server = createServer(createApp(db, { port: 48756 })).listen(48756, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
    db.close();
  });
  const register = async (login) =>
    (
      await fetch("http://127.0.0.1:48756/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login, password: "Aa-123" }),
      })
    ).json();
  assert.equal((await register("ana")).me?.error, undefined);
  await db
    .sql(
      "CREATE TRIGGER closed_beta BEFORE INSERT ON users WHEN (SELECT count(*) FROM users)>=1 BEGIN SELECT RAISE(IGNORE); END",
    )
    .run();
  assert.match((await register("bia")).error, /beta fechado/);
  assert.match((await register("ana")).error, /já existe/);
});
