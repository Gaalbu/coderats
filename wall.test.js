// The wall of "Turma": who appears on it, what it tells and the reactions.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { day, shift } from "./dates.js";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { recently, social } from "./social.js";
import { wall } from "./wall.js";

const today = day(),
  ago = (n) => shift(today, -n);
// ana, bia and caio are a team. duda and edu are friends of ana, but edu has
// not accepted yet. fer is nobody's.
async function setup(t) {
  const db = await open(":memory:");
  t.after(() => db.close());
  await migrate(db);
  const { sql } = db;
  for (const login of ["ana", "bia", "caio", "duda", "edu", "fer"])
    await sql(
      "INSERT INTO users(id,name,login,room,rating) VALUES(?,?,?,?,800)",
    ).run(
      "id-" + login,
      login.toUpperCase(),
      login,
      ["ana", "bia", "caio"].includes(login) ? "TRIO" : null,
    );
  await sql("INSERT INTO teams VALUES('TRIO','id-ana','Os 3',NULL)").run();
  await sql("INSERT INTO friends VALUES('id-duda','id-ana',1)").run();
  await sql("INSERT INTO friends VALUES('id-ana','id-edu',0)").run();
  const network = social(db);
  const user = (login) => sql("SELECT * FROM users WHERE login=?").get(login);
  return {
    db,
    solve: (login, date, title, category = "Grafos", credited = 1) =>
      sql(
        "INSERT INTO logs(id,date,recordedOn,title,category,tags,credited,xp,photo,hash) VALUES(?1,?2,?2,?3,?4,'[]',?5,5,X'FFD8','foto-de-'||?1||?3)",
      ).run("id-" + login, date, title, category, credited),
    see: async (login) => network.summary(await user(login)),
    cheer: async (from, login, date, on = true) =>
      network.cheer(await user(from), { login, date, on }),
    team: async (login, b) => network.team(await user(login), b),
  };
}
const names = (u) => u.wall.map((c) => c.login + " " + c.date);

test("o mural mostra uma semana de quem é próximo, e nunca a foto", async (t) => {
  const { solve, see } = await setup(t);
  await solve("bia", ago(6), "CSES 1 · Seis");
  await solve("bia", ago(7), "CSES 2 · Sete");
  await solve("caio", ago(1), "CSES 3 · Ontem", "Strings");
  await solve("duda", today, "CSES 4 · Hoje");
  await solve("ana", today, "CSES 5 · Minha");
  await solve("ana", today, "CSES 6 · Só histórico", "Grafos", 0);
  await solve("edu", today, "CSES 7 · Ainda não aceitou");
  await solve("fer", today, "CSES 8 · De fora");
  const ana = await see("ana");
  assert.deepEqual(names(ana), [
    "ana " + today,
    "duda " + today,
    "caio " + ago(1),
    "bia " + ago(6),
  ]);
  assert.deepEqual(ana.wall[2].done, [["CSES 3 · Ontem", "Strings"]]);
  assert.deepEqual(ana.wall[0].done, [["CSES 5 · Minha", "Grafos"]]);
  assert.doesNotMatch(JSON.stringify(ana), /foto-de|255,216/);
  // Friends of friends do not see each other.
  assert.deepEqual(names(await see("duda")), ["ana " + today, "duda " + today]);
  assert.deepEqual(names(await see("edu")), ["edu " + today]);
});

test("o mural conta os marcos, junta o dia e esconde o que não dá pra ler", async (t) => {
  const { solve, see, team } = await setup(t);
  for (let n = 6; n >= 0; n--) await solve("bia", ago(n), "CSES " + n);
  for (const title of ["Lista 1", "Lista do caralho", "http://a.b/c?eu=1"])
    await solve("caio", today, title);
  await solve("caio", today, "CSES 9 · Fim");
  const { wall } = await see("ana");
  const card = (login, date) =>
    wall.find((c) => c.login === login && c.date === date);
  assert.equal(card("bia", today).streak, 7);
  assert.equal(card("bia", ago(4)).streak, 3);
  assert.deepEqual(
    wall.filter((c) => c.first).map((c) => c.login + " " + c.date),
    ["caio " + today, "bia " + ago(6)],
  );
  const { done, more } = card("caio", today);
  assert.deepEqual(
    done.map(([title]) => title),
    ["CSES 9 · Fim", "", ""],
  );
  assert.equal(more, 1);

  // The team: who enters shows, who leaves does not.
  await team("bia", { leave: true });
  await team("duda", { code: "TRIO" });
  const duda = (await see("ana")).wall.find((c) => c.team);
  assert.deepEqual([duda.login, duda.team, duda.done], ["duda", "Os 3", []]);
  assert.equal(duda.streak, 0);
  assert.ok(!(await see("ana")).wall.some((c) => c.login === "bia"));
  await team("ana", { kick: "duda" });
  assert.ok(!(await see("ana")).wall.some((c) => c.team));
});

test("o queijo vale um por pessoa, só entre próximos, e só quem recebe sabe de quem", async (t) => {
  const { db, solve, see, cheer, team } = await setup(t);
  for (const login of ["ana", "bia", "edu", "fer"])
    await solve(login, today, "CSES 1");
  await solve("bia", ago(7), "CSES 2");
  const refused = /já saiu do mural/;
  await cheer("ana", "bia", today);
  await cheer("ana", "bia", today);
  await cheer("caio", "bia", today);
  await cheer("duda", "ana", today);
  const bia = async (login) =>
    (await see(login)).wall.find((c) => c.login === "bia");
  assert.deepEqual(
    [(await bia("ana")).cheers, (await bia("ana")).cheered],
    [2, true],
  );
  assert.equal((await bia("ana")).by, undefined);
  assert.deepEqual((await bia("bia")).by, ["ANA", "CAIO"]);
  assert.equal((await bia("bia")).cheered, false);
  await cheer("ana", "bia", today, false);
  await cheer("ana", "bia", today, false);
  assert.deepEqual((await bia("bia")).by, ["CAIO"]);

  // Nobody else, nor a day that is not there.
  await assert.rejects(cheer("ana", "ana", today), refused);
  await assert.rejects(cheer("ana", "edu", today), refused);
  await assert.rejects(cheer("ana", "fer", today), refused);
  await assert.rejects(cheer("duda", "bia", today), refused);
  await assert.rejects(cheer("ana", "bia", ago(1)), refused);
  await assert.rejects(cheer("ana", "bia", ago(7)), refused);
  await assert.rejects(cheer("ana", "ninguem", today), refused);
  await assert.rejects(cheer("ana", "bia", undefined), refused);
  const { n } = await db.sql("SELECT count(*) AS n FROM cheers").get();
  assert.equal(n, 2);

  // Entering the team is also worth one.
  await team("bia", { leave: true });
  await team("duda", { code: "TRIO" });
  await cheer("caio", "duda", today);
  await assert.rejects(cheer("ana", "bia", today), refused);
});

test("o mural não passa pelas fotos nem pelas soluções dos outros", async (t) => {
  const { db } = await setup(t);
  const plan = await db
    .sql("EXPLAIN QUERY PLAN " + recently)
    .all("id-ana", "TRIO", ago(6));
  const steps = plan.map((p) => p.detail);
  assert.ok(
    steps.includes("SEARCH logs USING INDEX credited_logs (id=? AND date>?)"),
    steps.join("\n"),
  );
});

test("a tela do mural separa os dias e não confia em nenhum texto", () => {
  const person = (login, more) => ({ login, name: login, avatar: "", ...more });
  const card = (login, date, more) => ({
    login,
    date,
    done: [["CSES 1068 · Weird Algorithm", "Implementação"]],
    more: 0,
    streak: 2,
    cheers: 0,
    cheered: false,
    ...more,
  });
  const board = [
    person("ana", { me: true }),
    person("bia", { name: "<b>Bia</b>", teammate: true }),
  ];
  const draw = (cards) =>
    JSDOM.fragment(wall({ today: "2026-12-22", board, wall: cards }));
  const page = draw([
    // Before 4 am a friend may already be in the next day.
    card("bia", "2026-12-23", { streak: 7, cheers: 2, cheered: true }),
    card("ana", "2026-12-22", { by: ["Bia", "Caio", "Duda", "Edu"] }),
    card("bia", "2026-12-21", { done: [["", "Grafos"]], more: 2 }),
    card("ana", "2026-12-20", { done: [["<i>x</i>", "Outros"]] }),
    card("sumiu", "2026-12-20"),
    card("bia", "2026-12-19", { done: [], streak: 0, team: "A & <u>B</u>" }),
  ]);
  const texts = (s) =>
    [...page.querySelectorAll(s)].map((el) => el.textContent);
  assert.deepEqual(texts("h2"), ["Hoje", "Ontem", "Domingo", "Sábado"]);
  assert.equal(page.querySelectorAll(".post").length, 5);
  assert.deepEqual(texts(".author b"), [
    "<b>Bia</b>",
    "ana · você",
    "<b>Bia</b>",
    "ana · você",
    "<b>Bia</b>",
  ]);
  assert.deepEqual(texts(".fire"), ["7 dias seguidos!"]);
  assert.deepEqual(texts("li"), [
    "Weird AlgorithmCSES 1068 · Implementação",
    "Weird AlgorithmCSES 1068 · Implementação",
    "Bia, Caio e mais 2",
    "Um problemaGrafos",
    "e mais 2",
    "<i>x</i>Outros",
    "Entrou na equipeA & <u>B</u>",
  ]);
  // Nobody reacts to the own day.
  const buttons = [...page.querySelectorAll("[data-do=cheer]")];
  assert.deepEqual(
    buttons.map((b) => [
      b.dataset.login,
      b.textContent,
      b.getAttribute("aria-pressed"),
    ]),
    [
      ["bia", "2", "true"],
      ["bia", "Boa!", "false"],
      ["bia", "Boa!", "false"],
    ],
  );
  assert.match(draw([]).textContent, /Tudo quieto por aqui/);
  // What another version of the app left on the device has no wall.
  assert.match(draw(undefined).textContent, /Tudo quieto por aqui/);
});
