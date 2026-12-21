import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { day, shift } from "./dates.js";
import { reports } from "./reports.js";
import { insights } from "./insights.js";
import { dashboard } from "./dashboard.js";

const ops = { online: true, waiting: 0, users: [], backup: { enabled: true, last: Date.now() } };
test("o resumo do painel aponta quem precisa de atenção e não inventa sem dados", async () => {
  const db = await open(":memory:");
  await migrate(db);
  const empty = insights(await reports(db).dashboard(), ops);
  assert.equal(empty.headline, "Ninguém treinou hoje ainda");
  assert.deepEqual([empty.todo, empty.ideas], [[], []]);
  const today = day(),
    ago = (n) => shift(today, -n);
  const user = (id, handle, verified) => ["INSERT INTO users(id,login,name,room,rating,handle,verified,joined) VALUES(?,?,?,NULL,800,?,?,?)", id, id, id, handle, verified, ago(9)];
  const log = (id, n) => ["INSERT INTO logs(id,date,title,category,source,level) VALUES(?,?,?,'Grafos','CSES',900)", id, ago(n), "Q" + n];
  const view = (id, n, time) => ["INSERT INTO events VALUES(?,?,?,'view','Hoje','Celular')", id, ago(n), time];
  await db.batch([
    user("ana", "ana", null),
    user("bia", "bia", "bia"),
    user("caio", "", null),
    ...[1, 2, 3].map((n) => log("ana", n)),
    log("bia", 0),
    view("ana", 0, "21:10:00"),
    view("ana", 0, "22:10:00"),
    view("bia", 5, "02:00:00"),
    ["INSERT INTO feedback(id,date,time,kind,message,target) VALUES('ana',?,'10:00:00','Denúncia','<b>oi</b>','bia')", ago(2)],
    ["INSERT INTO feedback(id,date,time,kind,message) VALUES('ana',?,'10:00:00','Ideia','<b>ideia</b>')", ago(4)],
  ]);
  const d = await reports(db).dashboard();
  const { headline, todo, ideas } = insights(d, { ...ops, backup: { enabled: true, last: null } });
  assert.match(headline, /^1 pessoa treinou hoje, com 1 solução\. 1 sequência espera/);
  assert.equal(todo[0].title, "1 denúncia em aberto");
  const said = todo.map((a) => a.title + " " + a.text).join("\n");
  assert.match(said, /1 sequência em risco @ana ainda não treinou hoje/);
  assert.match(said, /1 pessoa sumida @bia/);
  assert.match(said, /1 conta sem nenhum treino @caio entrou/);
  assert.match(said, /Backup atrasado/);
  assert.match(ideas.map((a) => a.title + a.text).join(), /confirmação das contas@ana já colocou/);
  // Two views in the same part of the day are one visit.
  assert.deepEqual(d.heat.flat().filter(Boolean), [1, 1]);
  assert.equal(d.heat.reduce((n, row) => n + row[4], 0), 1);
  assert.equal(d.heat.reduce((n, row) => n + row[5], 0), 1);
  const page = dashboard(d, "home", ops);
  assert.doesNotMatch(page, /<b>ideia|NaN|undefined/);
  assert.match(page, /Precisa de você/);
  assert.doesNotMatch(dashboard(await reports(db).dashboard(7, "ana"), "home", ops), /Precisa de você/);
  for (const name of ["accounts", "training", "retention", "errors"])
    assert.doesNotMatch(dashboard(d, name, ops), /NaN|undefined/);
  db.close();
});
test("capturas do beecrowd esperando aparecem no resumo", async () => {
  const db = await open(":memory:");
  await migrate(db);
  const d = await reports(db).dashboard();
  const { todo } = insights(d, { ...ops, beeWaiting: 2 });
  assert.deepEqual(todo.map((a) => [a.title, a.page]), [["2 capturas do beecrowd para conferir", "beeReviews"]]);
  assert.match(dashboard(d, "home", { ...ops, beeWaiting: 1 }), /data-id="beeReviews"[^]*1 captura do beecrowd para conferir/);
  assert.doesNotMatch(dashboard(d, "home", { ...ops, beeWaiting: 1 }), /Tudo em dia/);
  db.close();
});
test("quem só conectou o CSES não aparece como sem vínculo", async () => {
  const db = await open(":memory:");
  await migrate(db);
  await db.sql("INSERT INTO users(id,login,name,rating,csesUser) VALUES('ana','ana','Ana',800,'ana')").run();
  await db.sql("INSERT INTO users(id,login,name,rating) VALUES('bia','bia','Bia',800)").run();
  const d = await reports(db).dashboard();
  const idea = insights(d, ops).ideas.find((a) => a.title === "Falta vincular um site");
  assert.match(idea.text, /^1 conta está .*@bia$/);
  db.close();
});
test("de madrugada quem já treinou no dia não fica com a sequência em risco", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-18T00:30:00-03:00") });
  const db = await open(":memory:");
  await migrate(db);
  for (const [id, dates] of [
    ["ana", ["15", "16", "17"]],
    ["bia", ["14", "15", "16"]],
  ]) {
    await db.sql("INSERT INTO users(id,login,name,rating) VALUES(?,?,?,800)").run(id, id, id);
    for (const n of dates)
      await db.sql("INSERT INTO logs(id,date,title,category,source,level) VALUES(?,?,?,'Grafos','CSES',900)").run(id, "2026-12-" + n, "Q" + n);
  }
  const d = await reports(db).dashboard();
  assert.equal(d.today, "2026-12-17");
  assert.equal(d.people.find((a) => a.login === "ana").flame, "lit");
  const { headline, todo } = insights(d, { ...ops, backup: {} });
  assert.match(headline, /1 sequência espera o AC do dia$/);
  assert.equal(todo.find((a) => a.title === "1 sequência em risco").text, "@bia ainda não treinou hoje");
  db.close();
});
