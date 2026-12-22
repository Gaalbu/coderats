import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { createApp } from "./app.js";
import { flame, habit } from "./dates.js";
import { atcoderTask, submissionOf } from "./links.js";
import { problemIndex } from "./classify.js";
import { achievements, nowCalled, tierOf, dailyProblems, feats, titles, worth } from "./training.js";
import { honor } from "./views.js";

test("reconhece o link de submissão de cada site", () => {
  const read = (s) => {
    const { site, contest, id, open } = submissionOf(s) || {};
    return [site, contest, id, open];
  };
  assert.deepEqual(read("https://codeforces.com/contest/4/submission/123?x=1"), ["Codeforces", "4", 123, true]);
  assert.deepEqual(read("codeforces.com/problemset/submission/4/123"), ["Codeforces", "4", 123, true]);
  assert.deepEqual(read("https://codeforces.com/gym/100001/submission/9"), ["Codeforces", "100001", 9, true]);
  assert.deepEqual(read(" https://atcoder.jp/contests/abc300/submissions/41 "), ["AtCoder", "abc300", -41, true]);
  assert.deepEqual(read("https://cses.fi/problemset/result/55/"), ["CSES", "", 55, false]);
  assert.deepEqual(read("https://judge.beecrowd.com/pt/runs/code/77"), ["beecrowd", "", 77, false]);
  for (const other of ["", "4A", "https://codeforces.com/problemset/problem/4/A", "https://atcoder.jp/contests/abc300/submissions/me", "https://mau.com/codeforces.com/contest/4/submission/1"])
    assert.equal(submissionOf(other), null);
});
test("reconhece problema do AtCoder fora da lista e nome com número comum", () => {
  const dp = atcoderTask("https://atcoder.jp/contests/dp/tasks/dp_c?lang=en");
  assert.deepEqual([dp.id, dp.title, dp.url], ["DP C", "AtCoder DP C", "https://atcoder.jp/contests/dp/tasks/dp_c"]);
  for (const text of ["ABC489 C", "abc489_c", "AtCoder ABC489 C", "atcoder.jp/contests/abc489/tasks/abc489_c"])
    assert.equal(atcoderTask(text).id, "ABC489 C");
  for (const text of ["", "4A", "Matchups", "https://mau.com/atcoder.jp/contests/dp/tasks/dp_c"])
    assert.equal(atcoderTask(text), null);
  assert.equal(submissionOf("atcoder.jp/contest/abc489/submissions/81").id, -81);
  assert.equal(problemIndex()("Grid Paths 1").title, "CSES 1638 · Grid Paths I");
});
test("três valem cheio, o difícil vale mais e os extras descem até 1", () => {
  assert.deepEqual([worth(0, true, false), worth(2, true, true), worth(1, false, true)], [10, 13, 5]);
  assert.deepEqual([3, 4, 5, 6, 7, 8, 30].map((n) => worth(n, true, true)), [5, 4, 3, 2, 1, 1, 1]);
  const pool = [800, 900, 1000, 1200].map((r) => ({ r, title: "Q" + r, url: "/" + r, s: "A" }));
  assert.equal(dailyProblems(pool, 0)[2].r, 1000);
});
test("o fogo apaga até resolver o de hoje e congela com o escudo", () => {
  const at = (dates, today) => flame(habit(dates, today), dates.includes(today), today);
  assert.equal(at(["2026-01-05"], "2026-01-05"), "lit");
  assert.equal(at(["2026-01-05"], "2026-01-06"), "out");
  assert.equal(at(["2026-01-05"], "2026-01-07"), "ice");
  assert.equal(at(["2026-01-05", "2026-01-07"], "2026-01-07"), "lit");
  assert.equal(at([], "2026-01-07"), "out");
});
test("as conquistas olham só o que vale", () => {
  const log = (date, extra) => ({ date, credited: 1, source: "CSES", level: 900, ...extra });
  const logs = [1, 2, 3, 4, 5].map(() => log("2026-01-01"));
  logs.push(log("2026-01-02", { credited: 0, level: 3000 }), log("2026-01-02", { level: 1600 }));
  const won = titles({ all: 6, daysActive: 2, categories: [], ...feats(logs, 7) });
  assert.deepEqual(won, ["Primeiro passo", "Pegou no Tranco", "Esquentou", "Só Mais Uma", "Casca Grossa"]);
});
test("cada conquista tem um nome só, e título que não existe mais fica sem brilho", () => {
  const names = achievements.map((a) => a.name);
  assert.equal(new Set(names).size, names.length);
  // The names people already wear cannot disappear.
  for (const old of ["Primeiro passo", "Colecionador de Balões", "Centenário", "Esquentou", "Imparável", "Chama Eterna", "Maratonista", "Só Mais Uma", "AC na Veia", "Casca Grossa", "Lenda", "Poliglota", "Eclético", "Explorador de Grafos", "Domador de Árvores", "Mestre das Strings", "Memória de Elefante", "Rato de Matemática", "Guloso de Carteirinha", "Geômetra"])
    assert.ok(names.includes(old), old);
  assert.deepEqual(["Primeiro passo", "Casca Grossa", "Centenário", "Lenda", "Sumiu"].map(tierOf), [0, 1, 2, 3, 0]);
  // Whoever wore one that changed keeps it, with the new name.
  assert.equal(nowCalled("Especialista em DP"), "Memória de Elefante");
  assert.equal(nowCalled("Lenda"), "Lenda");
  assert.match(honor("Lenda"), /honor t3/);
  assert.match(honor("<b>"), /honor t0">&lt;b&gt;/);
  assert.equal(honor(null), "");
});
test("link colado confirma o AC, só da própria conta", async (t) => {
  const db = await open(":memory:");
  await migrate(db);
  const server = createServer(createApp(db, { port: 48758 })).listen(48758, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
    db.close();
  });
  const real = globalThis.fetch;
  const now = Math.floor(Date.now() / 1000);
  const run = (id, contestId, index, verdict = "OK", at = now, rating) => ({
    id,
    verdict,
    creationTimeSeconds: at,
    problem: { contestId, index, name: "Nome " + index, rating },
    author: { members: [{ handle: "Ana" }] },
  });
  const runs = [
    run(1, 9004, "A"),
    run(2, 9004, "B", "WRONG_ANSWER"),
    run(3, 9004, "C", "OK", now, 1500),
    run(4, 9004, "D", "OK", now - 9 * 86400),
  ];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    url = String(url);
    if (url.includes("contest.status")) {
      const mine = url.includes("contestId=9004") && url.includes("handle=ana");
      return mine
        ? Response.json({ status: "OK", result: runs })
        : Response.json({ status: "FAILED" }, { status: 400 });
    }
    if (url.startsWith("https://codeforces.com/")) return Response.json({ status: "OK", result: { problems: [] } });
    return real(url, options);
  });
  let cookie = "";
  const call = async (path, body) => {
    const r = await real("http://127.0.0.1:48758/api/" + path, {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
    return { status: r.status, data: await r.json() };
  };
  const link = (id, contest = 9004) => `https://codeforces.com/contest/${contest}/submission/${id}`;
  await call("register", { login: "ana", password: "Aa-123" });
  assert.match((await call("submission", { link: link(1) })).data.error, /Coloque seu usuário/);
  await db.sql("UPDATE users SET handle='ana',rating=1200,ratingFrom='own'").run();
  const found = await call("submission", { link: link(1) });
  assert.deepEqual([found.data.code, found.data.site], ["9004A", "Codeforces"]);
  for (const bad of [link(2), link(99), link(1, 5)])
    assert.match((await call("submission", { link: bad })).data.error, /não é de um AC de ana/);
  assert.match((await call("submission", { link: "https://cses.fi/problemset/result/5/" })).data.error, /mande a foto/);
  assert.equal((await call("submission", { link: "4A" })).status, 400);
  // The handle alone proves nothing: anyone could write a famous one.
  assert.equal((await call("log", { title: link(1), category: "Grafos" })).status, 400);
  await db.sql("UPDATE users SET verified=handle").run();
  const first = await call("log", { title: link(1), category: "Grafos" });
  assert.deepEqual([first.data.logs[0].xp, first.data.logs[0].verifiedBy], [10, "ana"]);
  assert.equal(first.data.board[0].flame, "lit");
  assert.equal((await call("log", { title: link(1), category: "Grafos" })).status, 400);
  // The screen sends the name of the problem, and the link on the side.
  assert.equal((await call("log", { title: "71A", link: link(3), category: "Grafos" })).status, 400);
  const hard = await call("log", { title: "Codeforces 9004C · Nome C", link: link(3), category: "Grafos" });
  assert.equal(hard.data.logs[0].xp, 13);
  const old = await call("log", { title: link(4), category: "Grafos" });
  assert.deepEqual([old.data.logs[0].xp, old.data.logs[0].credited, old.data.board[0].xp], [0, 0, 23]);
});
