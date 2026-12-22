import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { habit, day, monday, shift } from "./dates.js";
import { social } from "./social.js";
import { credit, codeforces } from "./codeforces.js";
import { retention } from "./retention.js";
import { dailyProblems, recommend, weekly, titles } from "./training.js";
import { dashboard, inbox } from "./dashboard.js";
import { reports } from "./reports.js";

const dates = (n) =>
  Array.from({ length: n }, (_, i) => shift("2026-01-01", i));
test("os escudos seguram dois dias por semana e voltam na segunda, sem acumular", () => {
  // 2026-01-05 is a Monday.
  const full = habit(dates(6), "2026-01-07");
  assert.equal(full.count, 6);
  assert.equal(full.active, 6);
  assert.equal(habit([...dates(6), ...dates(6)], "2026-01-07").count, 6);
  // Today is still open, so it does not spend a shield.
  assert.equal(full.balance, 2);
  const used = habit(dates(6), "2026-01-08");
  assert.deepEqual(used.protectedDays, ["2026-01-07"]);
  assert.equal(used.count, 6);
  assert.equal(used.balance, 1);
  const twice = habit(dates(6), "2026-01-09");
  assert.deepEqual(twice.protectedDays, ["2026-01-07", "2026-01-08"]);
  assert.deepEqual([twice.count, twice.balance], [6, 0]);
  // A third day off in the same week ends the streak.
  const lost = habit(dates(6), "2026-01-10");
  assert.equal(lost.count, 0);
  assert.equal(lost.best, 6);
  assert.deepEqual(lost.losses, ["2026-01-10"]);
  // Sunday still spends this week's shields, and Monday brings new ones.
  assert.equal(habit([...dates(6), "2026-01-08"], "2026-01-11").balance, 0);
  const week = [...dates(6), "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11"];
  assert.equal(habit(week, "2026-01-11").balance, 1);
  assert.equal(habit(week, "2026-01-12").balance, 2);
  // Sunday and Monday off belong to different weeks, so both are held.
  const both = habit(dates(10), "2026-01-13");
  assert.deepEqual(both.protectedDays, ["2026-01-11", "2026-01-12"]);
  assert.equal(both.count, 10);
  // Weeks without a day off do not pile up shields.
  assert.equal(habit(dates(28), "2026-01-31").count, 28);
  assert.equal(habit(dates(28), "2026-02-01").count, 0);
});
test("corte de São Paulo, semana civil e resumo sem aceites antigos", () => {
  assert.equal(day(new Date("2026-01-01T02:59:59Z")), "2025-12-31");
  assert.equal(monday("2026-01-04"), "2025-12-29");
  const w = weekly(
    [
      { date: "2026-01-01", credited: 1, level: 900, category: "Grafos" },
      { date: "2026-01-02", credited: 0, level: 1600 },
    ],
    "2026-01-04",
  );
  assert.equal(w.total, 1);
  assert.equal(w.highest, 900);
  assert.ok(
    titles({ categories: [["Grafos", 20]], all: 20 }).includes(
      "Explorador de Grafos",
    ),
  );
  const pool = [800, 1000, 1200].map((r) => ({ r, title: String(r) }));
  assert.deepEqual(
    [0, 1, 2].map((mode) => recommend(pool, 1000, mode).r),
    [800, 1000, 1200],
  );
});
test("cada aba mantém sua questão mesmo com empate, catálogo reordenado ou questão resolvida", () => {
  const pool = [800, 800, 1000, 1000].map((r, i) => ({
    title: "Questão " + i,
    url: "/q/" + i,
    r,
    s: i ? "A" : "B",
  }));
  const trio = dailyProblems(pool, 800);
  const urls = trio.map((q) => q.url);
  assert.equal(new Set(urls).size, 3);
  assert.deepEqual(
    trio.map((q) => q.r),
    [800, 800, 1000],
  );
  assert.deepEqual(dailyProblems([...pool].reverse(), 800, urls), trio);
  const next = dailyProblems(
    pool.filter((q) => q !== trio[0]),
    800,
    urls,
  );
  assert.deepEqual(next, [pool[3], trio[1], trio[2]]);
  const short = dailyProblems(
    [pool[0], pool[1], { ...pool[1], title: "Outro nome" }],
    800,
    [],
    "B",
  );
  assert.equal(short.filter(Boolean).length, 2);
  assert.equal(new Set(short.filter(Boolean).map((q) => q.url)).size, 2);
});
async function legacy() {
  const db = await open(":memory:");
  const old = `CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT,room TEXT,rating INTEGER,handle TEXT,login TEXT);
 CREATE TABLE logs(id TEXT,date TEXT,title TEXT,photo BLOB,hash TEXT,UNIQUE(id,title),UNIQUE(id,hash));
 INSERT INTO users VALUES ('1','Ana',NULL,800,'ana','ana');
 INSERT INTO logs VALUES ('1','2025-01-01','ABC',X'1234','h')`;
  await db.batch(old.split(";").map((q) => [q]));
  await migrate(db);
  await migrate(db);
  return db;
}
test("migração repetível preserva comprovantes e separa arquivo de XP e ranking", async () => {
  const db = await legacy();
  await db.sql(
    "INSERT INTO logs(id,date,title,credited,recordedOn) VALUES('1',?,'antigo',0,?)",
  ).run(day(), day());
  const u = await social(db).summary(await db.sql("SELECT * FROM users").get());
  assert.equal(u.logs.length, 2);
  assert.equal(u.logs[1].hasPhoto, 1);
  assert.equal(u.logs[1].recordedOn, "2025-01-01");
  assert.equal(u.board[0].all, 1);
  assert.equal(u.board[0].total, 0);
  assert.equal(u.habit.count, 0);
  const data = await reports(db).dashboard();
  assert.equal(data.retention.cohorts.length, 0);
  assert.match(dashboard(data,"retention"), /Retenção por semana/);
  db.close();
});
test("confirmação por código, membros e veredito, sem aceitar propriedade declarada pelo cliente", async () => {
  const db = await legacy(),
    user = () => db.sql("SELECT * FROM users").get();
  let firstName = "";
  const accepted = {
    id: 102,
    problem: { contestId: 4, index: "A", name: "Watermelon" },
    verdict: "OK",
    author: { members: [{ handle: "Ana" }] },
    creationTimeSeconds: Date.parse("2026-01-02T01:00Z") / 1000,
  };
  const api = codeforces(db, async (path) =>
    path.startsWith("user.info")
      ? [{ handle: "ana", firstName }]
      : [
          accepted,
          {
            ...accepted,
            id: 103,
            problem: { contestId: 71, index: "A" },
            verdict: "WRONG_ANSWER",
          },
          {
            ...accepted,
            id: 200,
            problem: { contestId: 20, index: "C" },
            author: { members: [{ handle: "other" }] },
          },
        ],
  );
  const challenge = await api.verify(await user(), true);
  await assert.rejects(api.verify(await user(), false));
  const list = await api.recent("ana");
  assert.equal(list.length, 1);
  assert.equal(list[0].date, "2026-01-01");
  await assert.rejects(async () => credit(await user(), list[0], "2026-01-01", null));
  assert.equal(credit(await user(), list[0], "2026-01-02", true).credited, 0);
  firstName = challenge.challenge;
  await api.verify(await user(), false);
  await assert.rejects(api.verify(await user(), false));
  assert.equal(credit(await user(), list[0], "2026-01-02", null).credited, 0);
  assert.equal(credit(await user(), list[0], "2026-01-01", null).credited, 1);
  await assert.rejects(async () => credit(await user(), null, "2026-01-01", null));
  db.close();
});
test("retenção exclui janelas incompletas, mede formulários únicos e retomadas", () => {
  const users = [
    { login: "a", joined: "2026-01-01" },
    { login: "b", joined: "2026-01-18" },
  ];
  const logs = ["2026-01-01", "2026-01-06"].map((date) => ({
    date,
    login: "a",
  }));
  const events = ["2026-01-02", "2026-01-15"].map((date) => ({
    login: "a",
    kind: "view",
    date,
  }));
  for (const kind of ["form", "form", "submitted"])
    events.push({ login: "a", date: "2026-01-01", kind, detail: "1" });
  const r = retention(users, logs, events, "2026-01-01", "2026-01-19");
  assert.equal(r.cohorts[0].rates[0].eligible, 0);
  assert.deepEqual(
    r.cohorts[1].rates.map((v) => v.back),
    [1, 0, 1],
  );
  assert.deepEqual(r.forms, [1, 1]);
  assert.deepEqual(r.returns, [1, 2]);
});

import { spawn } from "node:child_process";
import {testEnv} from "./test-env.js";
import { once } from "node:events";
test("API só libera registro sem foto com propriedade confirmada e aceite do mesmo problema", async (t) => {
  const stub = `
 let code=''
 process.on('message',msg=>{code=msg;process.send('updated')})
 globalThis.fetch=async url=>{
 const ok=(id,contestId,ago)=>({id,problem:{contestId,index:'A'},author:{members:[{handle:'tester'}]},verdict:'OK',creationTimeSeconds:Math.floor(Date.now()/1000)-ago})
 const result=url.includes('user.info')?[{handle:'tester',firstName:code}]:[ok(1,4,0),ok(2,71,172800)]
 return Response.json({status:'OK',result})
 }
 await import('./server.js')
 process.send('ready')
 `;
  const proc = spawn(process.execPath, ["--input-type=module", "-e", stub], {
    stdio: ["ignore", "ignore", "inherit", "ipc"],
    env: testEnv("48732","48734"),
  });
  t.after(() => proc.kill());
  await once(proc, "message");
  let cookie = "";
  const call = async (path, data) => {
    const r = await fetch("http://127.0.0.1:48732/api/" + path, {
      headers: { cookie, "Content-Type": "application/json" },
      method: data ? "POST" : "GET",
      body: JSON.stringify(data),
    });
    if (r.headers.has("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    return r;
  };
  await call("register", { login: "tester", password: "Testing-only" });
  await call("profile", { name: "Tester", handle: "tester", rating: 800 });
  assert.equal((await call("log", { title: "4A", submission: 1 })).status, 400);
  const code = (await (await call("verify", { start: true })).json()).challenge;
  assert.ok(code);
  proc.send(code);
  await once(proc, "message");
  assert.equal((await call("verify", {})).status, 200);
  assert.equal((await call("log", { title: "4A", submission: 2 })).status, 400);
  const old = await (await call("log", { title: "71A", submission: 2 })).json();
  assert.equal(old.habit.count, 0);
  assert.equal(old.logs[0].credited, 0);
  assert.equal(old.board[0].all, 0);
  const current = await (
    await call("log", { title: "4A", submission: 1 })
  ).json();
  assert.equal(current.board[0].all, 1);
  assert.equal(current.habit.count, 1);
  assert.equal(current.logs[0].verifiedBy, "tester");
  assert.equal(current.logs[0].hasPhoto, 0);
  assert.equal((await call("log", { title: "4A", submission: 1 })).status, 400);
  assert.equal((await call("log", { title: "ABC086 A" })).status, 400);
});
test("mensagens se dividem em novas, denúncias e resolvidas", () => {
  const item = (n, kind, done) => ({ n, kind, done, login: "ana", date: "2026-01-01", message: "Mensagem" + n });
  const list = [item(1, "Ideia", 0), item(2, "Denúncia", 0), item(3, "Bug", 1), item(4, "Denúncia", 1)];
  const seen = (tab) => inbox(list, tab).match(/Mensagem\d/g);
  assert.deepEqual(seen(), ["Mensagem1"]);
  assert.deepEqual(seen("priority"), ["Mensagem2"]);
  assert.deepEqual(seen("done"), ["Mensagem3", "Mensagem4"]);
  // Reopening puts each one back where it belongs.
  list[2].done = list[3].done = 0;
  assert.deepEqual(seen(), ["Mensagem1", "Mensagem3"]);
  assert.deepEqual(seen("priority"), ["Mensagem2", "Mensagem4"]);
  assert.match(inbox(list, "done"), /Nada resolvido ainda/);
});

test("a madrugada conta pro dia anterior até as 4h de São Paulo", () => {
  const at = (time) => day(new Date("2026-12-18T" + time + "-03:00"));
  assert.equal(at("00:00:00"), "2026-12-17");
  assert.equal(at("03:59:59"), "2026-12-17");
  assert.equal(at("04:00:00"), "2026-12-18");
  assert.equal(at("23:59:59"), "2026-12-18");
});
