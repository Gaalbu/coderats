import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { day, monday, shift } from "./dates.js";
import { social } from "./social.js";
import { distance, places } from "./training.js";
import { community } from "./views.js";

const row = (days, total) => ({ days, total });
test("quem empata em dias e em soluções divide a posição", () => {
  const rows = [
    row(5, 9),
    row(5, 9),
    row(5, 7),
    row(2, 8),
    row(2, 8),
    row(0, 0),
  ];
  assert.deepEqual(places(rows), [1, 1, 3, 4, 4, 6]);
  // Both of the same place read the same, wherever each one is on the list.
  assert.deepEqual(
    rows.map((_, i) => distance(rows, i)),
    [
      "Empate no topo! Mais uma desempata",
      "Empate no topo! Mais uma desempata",
      "3 soluções pra passar",
      "3 dias ativos pra empatar",
      "3 dias ativos pra empatar",
      "2 dias ativos pra empatar",
    ],
  );
  assert.equal(distance(rows.slice(1), 0), "No topo! Agora segura");
  assert.match(distance([row(0, 0), row(0, 0)], 1), /Ninguém treinou ainda/);
  assert.equal(distance(rows, -1), "");
  assert.deepEqual(places([]), []);
});
test("a mesma posição vale para pessoas, equipes e a semana", async (t) => {
  const db = await open(":memory:");
  t.after(() => db.close());
  await migrate(db);
  // Written out of order, so the position does not come from the name.
  for (const [login, room] of [
    ["duda", null],
    ["caio", "T2"],
    ["bia", "T1"],
    ["ana", null],
    ["edu", "T2"],
  ])
    await db
      .sql(
        "INSERT INTO users(id,name,login,room,rating) VALUES(?1,?1,?1,?2,800)",
      )
      .run(login, room);
  for (const [code, owner] of [
    ["T1", "bia"],
    ["T2", "caio"],
  ])
    await db.sql("INSERT INTO teams VALUES(?,?,?,NULL)").run(code, owner, code);
  const today = day();
  for (const [login, title] of [
    ["duda", "A"],
    ["duda", "B"],
    ["ana", "A"],
    ["bia", "A"],
    ["caio", "A"],
  ])
    await db
      .sql(
        "INSERT INTO logs(id,date,recordedOn,title,category,tags,credited,xp) VALUES(?1,?2,?2,?3,'Outros','[]',1,5)",
      )
      .run(login, today, title);
  const seen = async (login, filter = {}) => {
    const user = await db.sql("SELECT * FROM users WHERE id=?").get(login);
    const u = await social(db).summary(user);
    const to = filter.to || u.today;
    const page = community(u, 0, { mode: "Mês", label: "", to, ...filter });
    const el = JSDOM.fragment(page);
    return {
      week: u.week.rank,
      box: el.querySelector(".place").textContent,
      list: [...el.querySelectorAll(".player")].map(
        (p) => p.querySelector("b").textContent + p.dataset.login,
      ),
    };
  };
  const caio = await seen("caio");
  assert.deepEqual(caio.list, ["1ºduda", "2ºana", "2ºbia", "2ºcaio", "5ºedu"]);
  assert.equal(caio.box, "2º2 soluções pra passar");
  assert.equal(caio.week, 2);
  assert.equal((await seen("edu")).week, 5);
  assert.equal((await seen("duda")).week, 1);
  const teams = await seen("edu", { team: true });
  assert.deepEqual(
    teams.list.map((s) => s.slice(0, 2)),
    ["1º", "1º"],
  );
  assert.equal(teams.box, "1ºEmpate no topo! Mais uma desempata");
  // A period that is over has nobody left to catch.
  const past = await seen("caio", { to: shift(monday(today), -1) });
  assert.equal(past.box, "2ºnesse período");
});
