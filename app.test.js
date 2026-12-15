import { problemIndex, handleOf } from "./classify.js";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import sharp from "sharp";
import { shift, streak } from "./dates.js";
import { choices } from "./problems.js";
test("sequência atravessa o ano e preserva ontem até o fim do dia", () => {
  const days = new Set(["2025-12-31", "2026-01-01"]);
  assert.equal(streak(days, "2026-01-02"), 2);
  assert.equal(streak(days, "2026-01-03"), 0);
  assert.equal(shift("2024-03-01", -1), "2024-02-29");
});
test("filtra por nível, site e histórico", () => {
  const user = { logs: [], rating: 800 };
  const q = choices(user, "Todos")[0];
  assert.equal(q.name, "Watermelon");
  user.logs.push({ title: q.title });
  assert.notEqual(choices(user, "Todos")[0].name, q.name);
  user.rating = 1400;
  assert.equal(choices(user, "AtCoder")[0].name, "Knapsack 1");
});
test("identifica URLs, códigos, nomes e categorias", () => {
  const find = problemIndex();
  for (const v of [
    "4A",
    "cf 4a",
    "Watermelon",
    "https://codeforces.com/contest/4/problem/A?x=1",
    "https://codeforces.com/problemset/problem/4/A",
  ])
    assert.equal(find(v).tag, "Matemática");
  assert.equal(find("abc086_a").name, "Product");
  assert.equal(
    find("https://judge.beecrowd.com/pt/problems/view/1001").s,
    "beecrowd",
  );
  assert.equal(handleOf("https://codeforces.com/profile/tourist/"), "tourist");
  assert.throws(() => handleOf("https://other.com/profile/tourist"));
});
test("servidor, comprovantes privados, ranking e interface", async (t) => {
  const host = "http://127.0.0.1:48731";
  const child = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, HOST: "127.0.0.1", PORT: "48731", DB: ":memory:" },
  });
  t.after(() => child.kill());
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(host);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 80));
    }
  }
  const call = (path, body, cookie = "") =>
    fetch(host + "/api/" + path, {
      headers: { cookie, Origin: host, "Content-Type": "application/json" },
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
    });
  const password = "random.test." + Math.random();
  async function client(login, path = "register") {
    const r = await call(path, { login, password });
    assert.equal(r.status, 200);
    const cookie = r.headers.get("set-cookie").split(";")[0];
    return (path, body) => call(path, body, cookie);
  }
  assert.equal((await call("me")).status, 401);
  const a = await client("alice"),
    b = await client("bruno"),
    c = await client("carol"),
    d = await client("davi");
  assert.equal(
    (await call("register", { login: "Alice", password })).status,
    400,
  );
  assert.equal(
    (await call("login", { login: "alice", password: "wrong-password" }))
      .status,
    401,
  );
  assert.equal((await b("admin")).status, 403);
  assert.equal((await a("claim", {})).status, 200);
  assert.equal((await b("claim", {})).status, 403);
  assert.equal((await (await a("admin")).json()).accounts, 4);
  assert.equal((await (await b("me")).json()).board.length, 4);
  await a("friend", { action: "request", login: "bruno" });
  assert.equal(
    (await a("friend", { action: "accept", login: "bruno" })).status,
    400,
  );
  assert.equal(
    (
      await (await b("friend", { action: "accept", login: "alice" })).json()
    ).board.find((a) => a.login === "alice").relation,
    "friends",
  );
  await b("friend", { action: "remove", login: "alice" });
  const friendship = await (await a("invite", { make: "friend" })).json();
  assert.equal((await call("invite", friendship)).status, 401);
  assert.equal((await (await b("invite", friendship)).json()).login, "alice");
  assert.equal(
    (await b("invite", { ...friendship, accept: true })).status,
    200,
  );
  assert.equal(
    (await (await a("me")).json()).board.find((p) => p.login === "bruno")
      .relation,
    "friends",
  );
  const { group } = await (
    await a("room", { create: true, name: "Code Trio" })
  ).json();
  const teamLink = await (await a("invite", { make: "team" })).json();
  assert.equal((await (await d("invite", teamLink)).json()).team, true);
  for (const person of [b, c])
    assert.equal((await person("room", { code: group })).status, 200);
  assert.equal((await d("room", { code: group })).status, 400);
  assert.equal((await d("invite", { ...teamLink, accept: true })).status, 400);
  assert.equal((await c("room", { leave: true })).status, 200);
  assert.equal((await d("invite", { ...teamLink, accept: true })).status, 200);
  assert.equal((await b("room", { edit: true, name: "Outro" })).status, 403);
  await a("track", { kind: "view", detail: "Início" });
  for (const client of [a, b])
    await client("track", {
      kind: "open",
      detail: "Codeforces 4A · Watermelon",
    });
  await b("feedback", { kind: "Bug", message: "<img src=x>" });
  assert.equal((await b("resolve", { n: 1, done: true })).status, 403);
  assert.equal((await a("resolve", { n: 1, done: true })).status, 200);
  assert.equal((await a("log", { title: "a" })).status, 400);
  assert.equal(
    (await a("log", { title: "a", photo: "data:image/jpeg;base64,1234" }))
      .status,
    400,
  );
  const photo =
    "data:image/jpeg;base64," +
    (
      await sharp({
        create: { width: 100, height: 80, channels: 3, background: "blue" },
      })
        .jpeg()
        .toBuffer()
    ).toString("base64");
  const edited = await (
    await a("room", { edit: true, name: "Trio", badge: photo })
  ).json();
  const captain = edited.board.find((p) => p.me);
  assert.equal(captain.team, "Trio");
  assert.equal((await c("badge/" + captain.teamId)).status, 200);
  const practice = await (await a("practice", { title: "4A" })).json();
  assert.equal(practice.practice.length, 1);
  assert.equal(practice.habit.count, 0);
  const attempt = "a".repeat(32);
  await a("track", { kind: "form", detail: attempt });
  const body = { title: "4A", photo, attempt, method: "Com editorial" };
  const logged = await (await a("log", body)).json();
  assert.equal(logged.practice.length, 0);
  assert.ok(logged.logs[0].reviewOn);
  assert.equal((await a("log", body)).status, 200);
  assert.equal((await a("title", { title: "Maratonista" })).status, 400);
  assert.equal((await a("title", { title: "Primeiro passo" })).status, 200);
  assert.equal((await a("review", { n: 1, done: true })).status, 200);
  assert.equal(logged.logs.length, 1);
  assert.equal((await a("log", { title: "71A", photo })).status, 400);
  assert.equal((await a("photo/1")).status, 200);
  assert.equal((await b("photo/1")).status, 404);
  const me = await (await b("me")).json();
  assert.equal(me.board.length, 4);
  assert.equal(me.board[0].streak, 1);
  assert.deepEqual(me.board[0].categories, [["Matemática", 1]]);
  assert.equal((await b("category", { n: 1, category: "Grafos" })).status, 400);
  assert.equal((await a("category", { n: 1, category: "Grafos" })).status, 200);
  const report = await (await a("admin?days=7")).json();
  assert.deepEqual(report.retention.forms, [1, 1]);
  assert.equal(report.series.length, 7);
  assert.equal(report.feedback[0].done, 1);
  assert.equal(report.visitors, 1);
  assert.ok(report.errors > 0);
  assert.equal(report.problems[0].rate, 50);
  assert.equal(report.people[0].streak, 1);
  assert.equal((await (await a("admin?days=7&login=bruno")).json()).solved, 0);
  const old = (
    await (await b("me?from=2000-01-01&to=2000-12-31")).json()
  ).board.find((p) => p.login === "alice");
  assert.equal(old.total, 0);
  assert.equal(old.all, 1);
  await a("logout", {});
  assert.equal((await a("admin")).status, 401);
  const again = await client("alice", "login");
  assert.equal((await (await again("me")).json()).logs[0].category, "Grafos");
  assert.equal((await again("admin")).status, 200);
  assert.equal(me.board[0].days, 1);
  assert.equal(me.board[0].me, false);
  const dom = new JSDOM(readFileSync("dist/index.html", "utf8"), {
    runScripts: "outside-only",
    url: host,
  });
  const w = dom.window;
  t.after(() => w.close());
  w.scrollTo = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.fetch = async (path) => Response.json(path.includes("catalog") ? [] : me);
  w.eval(
    readFileSync(
      "dist/assets/" +
        readdirSync("dist/assets").find((s) => s.endsWith(".js")),
      "utf8",
    ),
  );
  await new Promise((r) => setTimeout(r, 80));
  const doc = w.document;
  assert.match(doc.body.textContent, /Watermelon/);
  assert.ok(doc.querySelector("nav svg"));
  doc.querySelector("[data-do=proof]").click();
  assert.ok(doc.querySelector("#log button").disabled);
  assert.equal(
    doc.querySelector("#camera").getAttribute("capture"),
    "environment",
  );
  assert.equal(doc.querySelector("#log select").value, "Matemática");
  const previousFetch = w.fetch;
  w.createImageBitmap = async () => ({ width: 3, height: 3, close() {} });
  w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
  w.HTMLCanvasElement.prototype.toDataURL = () => photo;
  const file = doc.querySelector("#file");
  Object.defineProperty(file, "files", {
    value: [new w.File(["image"], "a.jpg")],
  });
  file.dispatchEvent(new w.Event("change", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 5));
  const form = doc.querySelector("#log");
  assert.equal(form.querySelector(".primary").disabled, false);
  let tries = [];
  w.fetch = async (path, params) => {
    if (path.startsWith("/api/log")) {
      const input = JSON.parse(params.body);
      tries.push(input);
      if (tries.length === 1) throw Error("offline");
      return Response.json({
        ...me,
        logs: [{ ...logged.logs[0], attempt: input.attempt }],
      });
    }
    return previousFetch(path);
  };
  form.querySelector(".primary").click();
  await new Promise((r) => setTimeout(r, 20));
  assert.match(doc.querySelector("#logError").textContent, /offline/);
  assert.equal(doc.querySelector("#log img").src, photo);
  form.querySelector(".primary").click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(tries.length, 2);
  assert.deepEqual(tries[0], tries[1]);
  assert.ok(doc.querySelector(".reward"));
  w.fetch = previousFetch;
  doc.querySelector("dialog").close();
  doc.querySelector(".week").click();
  assert.equal(doc.querySelector("main h1").textContent, "Calendário");
  doc.querySelector("[data-do=profileHome]").click();
  for (const [i, s] of ["Ranking", "Turma", "Perfil"].entries()) {
    doc.querySelectorAll("nav button")[[1, 3, 4][i]].click();
    assert.equal(doc.querySelector("main h1").textContent, s);
    if (i === 0) {
      doc.querySelector(".player").click();
      assert.match(doc.querySelector("dialog").textContent, /Matemática/);
      doc.querySelector("dialog").close();
    }
  }
});
