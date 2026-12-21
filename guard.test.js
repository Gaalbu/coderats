import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { createApp } from "./app.js";
import { operations } from "./operations.js";
import { guard, limits, network } from "./guard.js";
import { gain, training } from "./rating.js";
import { dailyProblems } from "./training.js";
import { systemPage } from "./dashboard.js";

async function start(t, port) {
  const db = await open(":memory:");
  await migrate(db);
  const server = createServer(createApp(db, { port })).listen(
    port,
    "127.0.0.1",
  );
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
    db.close();
  });
  const call = async (path, body, cookie = "") => {
    const r = await fetch("http://127.0.0.1:" + port + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { cookie, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    return {
      status: r.status,
      cookie: r.headers.get("set-cookie")?.split(";")[0],
      data: await r.json(),
    };
  };
  return { db, call };
}
test("rating sobe mais com problemas difíceis e não sobe com fáceis demais", () => {
  assert.equal(gain(1200, 1200), 12);
  assert.ok(gain(1200, 1600) > gain(1200, 1200));
  assert.ok(gain(1200, 1000) < gain(1200, 1200));
  assert.ok(gain(800, 3500) <= 24);
  assert.equal(gain(1500, 1200), 0);
  assert.equal(gain(1500, null), 0);
  assert.ok(gain(1200, 1200, 2) < gain(1200, 1200, 1));
  assert.equal(gain(1200, 1200, 0, 99), 6);
  assert.equal(gain(1200, 1200, 0, 0, 0.5), 6);
  // Repeating the same level slows down and stops by itself.
  let rating = 800;
  for (let i = 0; i < 500; i++) rating += gain(rating, 1200);
  assert.ok(rating > 1400 && rating < 1410, rating);
});
test("nível de treino sobe e desce, e prova melhor pesa mais", () => {
  let n = 0;
  const log = (level, more) => ({ n: ++n, level, credited: 1, source: "Codeforces", verifiedBy: "a", ...more });
  assert.equal(training(350, []), 800);
  assert.equal(training(1000, [log(1000)]), 1000);
  const up = training(1000, [log(1300), log(1300)]);
  assert.ok(up > 1100 && up < 1300, up);
  assert.ok(training(1000, [log(1300, { verifiedBy: null }), log(1300, { verifiedBy: null })]) < up);
  assert.ok(training(1000, [log(1300, { source: "beecrowd" }), log(1300, { source: "beecrowd" })]) < up);
  // An easy problem alone says nothing. The answer does.
  assert.equal(training(1200, [log(900), log(900)]), 1200);
  assert.ok(training(1200, [log(1200, { feel: 3 })]) < 1200);
  assert.ok(training(1200, [log(1200, { feel: 1 })]) > 1200);
  assert.ok(training(1200, [log(1200, { method: "Com editorial" })]) < 1200);
  assert.equal(training(1200, [log(3000, { method: "Com editorial" })]), 1200);
  assert.equal(training(1200, [log(1500, { credited: 0 }), log(null)]), 1200);
  // Never far from the rating, however many there are.
  const many = (level, feel) => Array.from({ length: 30 }, () => log(level, { feel }));
  assert.equal(training(1200, many(3000)), 1600);
  assert.equal(training(1200, many(800, 3)), 900);
});
test("os sites se revezam no desafio, sempre perto do nível", () => {
  const sites = ["Codeforces", "AtCoder", "CSES", "beecrowd"];
  const pool = sites.flatMap((s) =>
    Array.from({ length: 40 }, (_, i) => ({ s, r: 800 + (i % 8) * 100, url: s + i, title: s + i })),
  );
  const seen = new Set();
  for (let day = 0; day < 5; day++) {
    const trio = dailyProblems(pool, 1000, [], "Todos", day);
    trio.forEach((q, i) => {
      seen.add(q.s);
      assert.equal(q.r, [800, 1000, 1200][i]);
    });
    assert.equal(new Set(trio.map((q) => q.url)).size, 3);
    assert.deepEqual(dailyProblems(pool, 1000, trio.map((q) => q.url), "Todos", day), trio);
  }
  assert.equal(seen.size, 4);
  // A site with nothing near gives its turn away.
  const far = pool.map((q) => (q.s === "Codeforces" ? q : { ...q, r: 2400 }));
  for (let day = 0; day < 5; day++)
    assert.ok(dailyProblems(far, 1000, [], "Todos", day).every((q) => q.s === "Codeforces"));
});
test("rede IPv6 conta como uma casa só", () => {
  assert.equal(network("::ffff:10.0.0.1"), "10.0.0.1");
  assert.equal(network("2001:db8:1:2:3:4:5:6"), network("2001:db8:1:2::9"));
  assert.notEqual(network("2001:db8:1:2::9"), network("2001:db8:1:3::9"));
});
test("a espera dobra, tem teto e pode ser liberada no painel", async (t) => {
  const { db } = await start(t, 48750);
  const watch = guard(db),
    ops = operations(db);
  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 0, 1) });
  const fail = () => watch.fail("10.0.0.1", "ana", "app", "Android");
  const until = async () =>
    (await db.sql("SELECT until FROM strikes WHERE login='ana'").get()).until -
    Date.now();
  for (let i = 1; i < limits.account; i++) await fail();
  await watch.wait("10.0.0.1", "ana", "app");
  for (const seconds of [30, 60, 120, 240, 480, 900, 900]) {
    await fail();
    assert.equal(await until(), seconds * 1000);
    await assert.rejects(watch.wait("10.0.0.1", "ana", "app"), /espere/);
    // Neither another account nor another place pays for it.
    await watch.wait("10.0.0.1", "bia", "app");
    await watch.wait("10.0.0.2", "ana", "app");
    t.mock.timers.tick(seconds * 1000);
    await watch.wait("10.0.0.1", "ana", "app");
  }
  await fail();
  const session = { login: "dono", sid: "x" };
  const { strikes } = await ops.overview(session);
  assert.equal(strikes.find((s) => s.login === "ana").blocked, 7);
  const html = systemPage("logins", { strikes });
  assert.match(html, /10\.0\.0\.1/);
  assert.match(html, /data-do="release"/);
  await ops.moderate(session, "release", { ip: "10.0.0.1" });
  await watch.wait("10.0.0.1", "ana", "app");
  // Trying a different account each time also has an end.
  for (let i = 0; i < limits.network; i++)
    await watch.fail("10.0.0.9", "u" + i, "app", "");
  await assert.rejects(watch.wait("10.0.0.9", "nova", "app"), /espere/);
  // A month later nothing is left.
  t.mock.timers.tick(31 * 86400000);
  await watch.fail("10.0.0.3", "ana", "app", "");
  assert.equal(
    (await db.sql("SELECT count(*) AS n FROM strikes").get()).n,
    2,
  );
});
test("login barra a conta depois de cinco erros, mesmo com a senha certa", async (t) => {
  const { db, call } = await start(t, 48751);
  await call("register", { login: "ana", password: "Aa-123" });
  const wrong = { login: "ana", password: "errada" };
  for (let i = 0; i < limits.account; i++)
    assert.equal((await call("login", wrong)).status, 401);
  const right = { login: "ana", password: "Aa-123" };
  const held = await call("login", right);
  assert.equal(held.status, 429);
  assert.match(held.data.error, /espere \d+ segundos/);
  await db.sql("UPDATE strikes SET until=0").run();
  assert.equal((await call("login", right)).status, 200);
});
test("troca de senha exige a atual e tira os outros aparelhos", async (t) => {
  const { db, call } = await start(t, 48752);
  const first = await call("register", { login: "ana", password: "Aa-123" });
  // Accounts created under the old rule can still change their password.
  await db.sql("UPDATE users SET admin=1").run();
  await db.sql("INSERT INTO admin_sessions SELECT 's','h',id,'',0,0,9e15 FROM users").run();
  const other = await call("login", { login: "ana", password: "Aa-123" });
  const change = (current, password, cookie = first.cookie) =>
    call("password", { current, password }, cookie);
  assert.equal((await change("Aa-123", "Bb-456", "")).status, 401);
  assert.equal((await change("errada", "Bb-456")).status, 400);
  assert.equal((await change("Aa-123", "fraca1")).status, 400);
  assert.equal((await change("Aa-123", "Aa-123")).status, 400);
  const done = await change("Aa-123", "Bb-456");
  assert.equal(done.status, 200);
  assert.equal(done.data.login, "ana");
  assert.equal((await call("me", null, first.cookie)).status, 200);
  assert.equal((await call("me", null, other.cookie)).status, 401);
  assert.equal(await db.sql("SELECT 1 FROM admin_sessions").get(), undefined);
  const enter = (password) => call("login", { login: "ana", password });
  assert.equal((await enter("Aa-123")).status, 401);
  assert.equal((await enter("Bb-456")).status, 200);
});
test("rating segue o Codeforces ou anda com os acertos", async (t) => {
  const { db, call } = await start(t, 48753);
  const real = globalThis.fetch;
  let rating = 1500,
    down = false,
    asked = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (!String(url).startsWith("https://codeforces.com/"))
      return real(url, options);
    asked++;
    if (down) throw Error("fora do ar");
    const result = String(url).includes("user.info")
      ? [{ handle: "ana", titlePhoto: "", ...(rating && { rating }) }]
      : [];
    return Response.json({ status: "OK", result });
  });
  const { cookie } = await call("register", {
    login: "ana",
    password: "Aa-123",
  });
  const save = async (body) =>
    (await call("profile", { name: "Ana", rating: 900, ...body }, cookie)).data;
  const me = async () => (await call("me", null, cookie)).data;
  const stale = () => db.sql("UPDATE users SET ratingAt=0").run();
  let n = 0;
  const { default: sharp } = await import("sharp");
  const solve = async (title) => {
    const noise = Buffer.from(
      Array.from({ length: 48 }, (_, i) => (i * 37 + ++n * 91) % 256),
    );
    const photo = await sharp(noise, {
      raw: { width: 4, height: 4, channels: 3 },
    })
      .resize(64)
      .jpeg()
      .toBuffer();
    const r = await call(
      "log",
      { title, photo: "data:image/jpeg;base64," + photo.toString("base64") },
      cookie,
    );
    assert.equal(r.status, 200, r.data.error);
    return r.data;
  };
  let user = await save({ handle: "ana", ratingFrom: "cf" });
  assert.deepEqual([user.rating, user.ratingFrom], [1500, "cf"]);
  // After a contest the new value arrives, but not at every request.
  rating = 1560;
  const before = asked;
  assert.equal((await me()).rating, 1500);
  assert.equal(asked, before);
  await stale();
  assert.equal((await me()).rating, 1560);
  down = true;
  await stale();
  assert.equal((await me()).rating, 1560);
  down = false;
  assert.equal((await solve("279B")).rating, 1560);
  // Chosen by hand, it starts there and moves with the solutions.
  user = await save({ handle: "ana", ratingFrom: "own", rating: 1400 });
  assert.deepEqual([user.rating, user.ratingFrom], [1400, "own"]);
  await stale();
  assert.equal((await me()).rating, 1400);
  assert.equal((await solve("20C")).rating, 1400 + gain(1400, 1900, 0, 0, 0.5));
  const now = (await me()).rating;
  assert.equal((await solve("4A")).rating, now);
  // Nobody is rated before the first contest.
  rating = null;
  user = await save({ handle: "ana", ratingFrom: "cf", rating: 1000 });
  assert.deepEqual([user.rating, user.ratingFrom], [1000, "own"]);
});
test("AC confirmado vale 10 XP, foto vale 5 e pode ser confirmada depois", async (t) => {
  const { db, call } = await start(t, 48754);
  const real = globalThis.fetch;
  let affiliation = "UFX",
    solved = [],
    broken = false;
  const ac = (id, problem_id, daysAgo = 0, result = "AC") => ({
    id,
    problem_id,
    contest_id: problem_id.split("_")[0],
    user_id: "ana_at",
    result,
    epoch_second: Math.floor(Date.now() / 1000) - daysAgo * 86400,
  });
  t.mock.method(globalThis, "fetch", async (url, options) => {
    url = String(url);
    if (url.startsWith("https://atcoder.jp/users/"))
      return new Response(
        `<a href="/users/ana_at" class="username">ana_at</a><tr><th class="no-break">Affiliation</th><td class="break-all">${affiliation}</td></tr>`,
        { status: url.includes("ninguem") ? 404 : 200 },
      );
    if (url.startsWith("https://kenkoooo.com/")) {
      if (broken) throw Error("fora do ar");
      return Response.json(solved);
    }
    if (url.startsWith("https://codeforces.com/")) throw Error("fora do ar");
    return real(url, options);
  });
  const { cookie } = await call("register", { login: "ana", password: "Aa-123" });
  const post = (path, body) => call(path, body, cookie);
  const me = async () => (await call("me", null, cookie)).data;
  const { default: sharp } = await import("sharp");
  let n = 0;
  const picture = async () => {
    const noise = Buffer.from(
      Array.from({ length: 48 }, (_, i) => (i * 53 + ++n * 77) % 256),
    );
    const jpeg = await sharp(noise, { raw: { width: 4, height: 4, channels: 3 } })
      .resize(64)
      .jpeg()
      .toBuffer();
    return "data:image/jpeg;base64," + jpeg.toString("base64");
  };
  const profile = { name: "Ana", rating: 800, handle: "", ratingFrom: "own" };
  assert.equal((await post("profile", { ...profile, atHandle: "ninguem" })).status, 400);
  assert.equal((await post("profile", { ...profile, atHandle: "a/b" })).status, 400);
  const saved = await post("profile", { ...profile, atHandle: "ANA_AT" });
  assert.equal(saved.data.atHandle, "ana_at");
  // Before the account is confirmed, its solutions are worth what a photo is.
  solved = [ac(1, "abc086_a")];
  assert.equal((await post("log", { title: "ABC086 A", submission: -1, site: "AtCoder" })).status, 400);
  let user = (await post("log", { title: "ABC086 A", photo: await picture() })).data;
  assert.equal(user.logs[0].xp, 5);
  assert.equal(user.board[0].xp, 5);
  assert.equal((await post("confirm", { n: user.logs[0].n })).status, 400);
  const { challenge } = (await post("verify", { start: true, site: "AtCoder" })).data;
  assert.equal((await post("verify", { site: "AtCoder" })).status, 400);
  affiliation = challenge;
  user = (await post("verify", { site: "AtCoder" })).data;
  assert.equal(user.atVerified, true);
  assert.equal(user.verified, false);
  user = (await post("confirm", { n: user.logs[0].n })).data;
  assert.equal(user.logs[0].xp, 10);
  assert.equal(user.logs[0].verifiedBy, "ana_at");
  assert.equal((await post("confirm", { n: user.logs[0].n })).status, 400);
  // Straight from the list, without a photo.
  solved = [ac(2, "abc081_a"), ac(3, "xyz001_b"), ac(4, "dp_a", 2), ac(5, "dp_d", 0, "WA")];
  const { data: list } = await call("recent", null, cookie);
  assert.deepEqual(list.map((a) => a.code), ["ABC081 A", "XYZ001 B", "DP A"]);
  assert.equal(list[0].name, "Placing Marbles");
  user = (await post("log", { title: "ABC081 A", submission: -2, site: "AtCoder" })).data;
  assert.equal(user.board[0].xp, 20);
  assert.equal((await post("log", { title: "DP D", submission: -5, site: "AtCoder" })).status, 400);
  user = (await post("log", { title: "XYZ001 B", submission: -3, site: "AtCoder", category: "Grafos" })).data;
  assert.equal(user.logs[0].url, "https://atcoder.jp/contests/xyz001/tasks/xyz001_b");
  // Old solutions only go to the history.
  user = (await post("log", { title: "DP A", submission: -4, site: "AtCoder" })).data;
  assert.equal(user.logs[0].credited, 0);
  assert.equal(user.board[0].xp, 30);
  // The site being down does not cost the day to who has a photo.
  broken = true;
  user = (await post("log", { title: "DP F", photo: await picture() })).data;
  assert.equal(user.logs[0].xp, 5);
  assert.equal(user.week.xp, 35);
  // After three in the day each one is worth less, down to 1.
  for (const [title, xp] of [["DP G", 4], ["DP H", 3], ["DP I", 2], ["DP J", 1], ["DP K", 1]]) {
    user = (await post("log", { title, category: "Outros", photo: await picture() })).data;
    assert.deepEqual([user.logs[0].xp, user.logs[0].credited], [xp, 1]);
  }
  await db.sql("DELETE FROM logs WHERE title LIKE '%DP G%' OR title LIKE '%DP H%' OR title LIKE '%DP I%' OR title LIKE '%DP J%' OR title LIKE '%DP K%'").run();
  // What was solved before this rule keeps its 10 XP.
  await db.sql("INSERT INTO logs(id,date,title) SELECT id,'2026-01-01','Antigo' FROM users").run();
  assert.equal((await me()).board[0].xp, 45);
  // Another account means confirming again.
  assert.equal((await post("profile", { ...profile, atHandle: "" })).data.atVerified, false);
});
