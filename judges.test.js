import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import sharp from "sharp";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { createApp } from "./app.js";
import { everyone } from "./social.js";

const busy = "O Codeforces não respondeu, tente de novo daqui a pouco";
const failed = (comment) => () =>
  Response.json({ status: "FAILED", comment }, { status: 400 });
const offline = () => {
  throw new TypeError("fetch failed");
};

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
  const site = { answer: offline };
  t.mock.method(globalThis, "fetch", async (url, options) =>
    String(url).startsWith("https://")
      ? site.answer(String(url))
      : real(url, options),
  );
  const origin = "http://127.0.0.1:" + server.address().port;
  let cookie = "";
  const send = async (path, body) => {
    const r = await fetch(origin + "/api/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { cookie, origin, "Content-Type": "application/json" },
      body,
    });
    cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
    return { status: r.status, data: await r.json() };
  };
  const call = (path, body) => send(path, body && JSON.stringify(body));
  await call("register", { login: "ana", password: "Aa-123" });
  const failures = async () =>
    (await db.sql("SELECT coalesce(sum(failures),0) AS n FROM pulse").get()).n;
  return { db, site, send, call, failures };
}
async function picture() {
  const drawing =
    '<svg width="100" height="80"><rect width="100" height="80" fill="navy"/><path fill="white" d="M20 30h60v8H20z"/></svg>';
  const jpeg = await sharp(Buffer.from(drawing)).jpeg().toBuffer();
  return "data:image/jpeg;base64," + jpeg.toString("base64");
}

test("Codeforces fora do ar não vira perfil inexistente nem falha do servidor", async (t) => {
  const { db, site, call, failures } = await setup(t);
  const save = () =>
    call("profile", { name: "Ana", handle: "tourist", rating: 800 });
  for (const answer of [
    failed("Call limit exceeded"),
    offline,
    () => new Response("<html>manutenção</html>"),
  ]) {
    site.answer = answer;
    assert.deepEqual(await save(), { status: 400, data: { error: busy } });
  }
  site.answer = failed("handles: User with handle tourist not found");
  assert.match((await save()).data.error, /^Não achei esse perfil/);
  assert.match(
    (await call("profile", { name: "Ana", handle: "a b", rating: 800 })).data
      .error,
    /^Use um nome ou link/,
  );

  // The same for the address of an AC: a busy site is not a wrong link.
  await db.sql("UPDATE users SET handle='tourist'").run();
  const link = "https://codeforces.com/contest/4/submission/123";
  site.answer = failed("Call limit exceeded");
  assert.equal((await call("submission", { link })).data.error, busy);
  site.answer = failed("contestId: Contest with id 4 not found");
  assert.match((await call("submission", { link })).data.error, /^Esse link/);
  // None of this is a problem of this server.
  assert.equal(await failures(), 0);
});

test("com o Codeforces fora do ar a foto vale, e o AC entra sozinho depois", async (t) => {
  const { db, site, call } = await setup(t);
  await db.sql("UPDATE users SET handle='ana_cf',verified='ana_cf'").run();
  const { data } = await call("log", { title: "4A", photo: await picture() });
  assert.deepEqual(
    [data.habit.count, data.logs[0].verifiedBy, data.logs[0].xp],
    [1, null, 5],
  );
  site.answer = (url) =>
    Response.json({
      status: "OK",
      result: url.includes("user.status")
        ? [
            {
              id: 7,
              verdict: "OK",
              problem: { contestId: 4, index: "A", name: "Watermelon" },
              author: { members: [{ handle: "ana_cf" }] },
              creationTimeSeconds: Math.floor(Date.now() / 1000) - 60,
            },
          ]
        : [{ handle: "ana_cf" }],
    });
  await db.sql("UPDATE users SET settledAt=0").run();
  const [log] = (await call("me")).data.logs;
  assert.deepEqual([log.verifiedBy, log.xp], ["ana_cf", 10]);
});

test("o catálogo antigo continua valendo enquanto o Codeforces não volta", async (t) => {
  const { site, call, failures } = await setup(t);
  // Nothing to show yet, so the app falls back to its own list.
  assert.deepEqual(await call("catalog"), {
    status: 400,
    data: { error: busy },
  });
  let asked = 0;
  const problems = (name) => () => {
    asked++;
    return Response.json({
      status: "OK",
      result: {
        problems: [{ contestId: 4, index: "A", name, rating: 800, tags: [] }],
      },
    });
  };
  site.answer = problems("Watermelon");
  assert.equal((await call("catalog")).data[0][0], "Watermelon");
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 2 * 3600000 });
  site.answer = () => {
    asked++;
    return offline();
  };
  assert.equal((await call("catalog")).data[0][0], "Watermelon");
  // It does not insist on every request while the site is down.
  await call("catalog");
  assert.equal(asked, 2);
  site.answer = problems("Melancia");
  t.mock.timers.setTime(Date.now() + 360000);
  assert.equal((await call("catalog")).data[0][0], "Melancia");
  assert.equal(await failures(), 0);
});

test("corpo que não é um objeto é recusado sem contar como falha do servidor", async (t) => {
  const { send, failures } = await setup(t);
  for (const body of ["null", "5", '"a"', "{", ""])
    assert.deepEqual(await send("feel", body), {
      status: 400,
      data: { error: "Requisição inválida" },
    });
  assert.equal(await failures(), 0);
});

test("o ranking lê todo mundo sem passar pelas fotos", async (t) => {
  const { db } = await setup(t);
  const plan = await db.sql("EXPLAIN QUERY PLAN " + everyone).all();
  assert.deepEqual(
    plan.map((p) => p.detail),
    ["SCAN logs USING COVERING INDEX credited_logs"],
  );
});
