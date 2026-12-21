import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { createApp } from "./app.js";
import { dayOf, isOpen, playerDay } from "./dates.js";

const at = (time) => new Date(time + "-03:00");
test("a meia-noite vira o dia só pra quem já treinou nele", () => {
  const today = (time, ...done) => playerDay((d) => done.includes(d), at(time));
  assert.equal(today("2026-12-17T23:59:59", "2026-12-17"), "2026-12-17");
  assert.equal(today("2026-12-18T00:00:00", "2026-12-17"), "2026-12-18");
  assert.equal(today("2026-12-18T00:00:00"), "2026-12-17");
  assert.equal(today("2026-12-18T03:59:59"), "2026-12-17");
  assert.equal(today("2026-12-18T04:00:00"), "2026-12-18");
});
test("aceite da madrugada entra no dia em jogo", () => {
  const of = (sent, today, now) => {
    const date = dayOf(at(sent), today, at(now));
    return [date, isOpen(date, today, at(now))];
  };
  // Saving the 17th, already in the 18th, and later that morning.
  assert.deepEqual(of("2026-12-18T00:30:00", "2026-12-17", "2026-12-18T01:00:00"), ["2026-12-17", true]);
  assert.deepEqual(of("2026-12-18T00:30:00", "2026-12-18", "2026-12-18T01:00:00"), ["2026-12-18", true]);
  assert.deepEqual(of("2026-12-18T00:30:00", "2026-12-18", "2026-12-18T10:00:00"), ["2026-12-18", true]);
  // Sent before midnight and registered after it.
  assert.deepEqual(of("2026-12-17T23:50:00", "2026-12-18", "2026-12-18T00:10:00"), ["2026-12-17", true]);
  assert.deepEqual(of("2026-12-17T23:50:00", "2026-12-18", "2026-12-18T04:10:00"), ["2026-12-17", false]);
});
test("de madrugada a primeira solução salva ontem e a segunda já é de hoje", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: at("2026-12-18T00:30:00") });
  const db = await open(":memory:");
  await migrate(db);
  const server = createServer(createApp(db, { port: 48759 })).listen(48759, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
    db.close();
  });
  const real = globalThis.fetch;
  let runs = [];
  t.mock.method(globalThis, "fetch", async (url, options) =>
    String(url).startsWith("https://codeforces.com/")
      ? Response.json({ status: "OK", result: String(url).includes("status") ? runs : { problems: [] } })
      : real(url, options),
  );
  const client = () => {
    let cookie = "";
    return async (path, body) => {
      const r = await real("http://127.0.0.1:48759/api/" + path, {
        method: body ? "POST" : "GET",
        headers: { cookie, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      const data = await r.json();
      assert.equal(r.status, 200, data.error);
      return data;
    };
  };
  let n = 0;
  const photo = async () => {
    const noise = Buffer.from(Array.from({ length: 48 }, (_, i) => (i * 53 + ++n * 77) % 256));
    const jpeg = await sharp(noise, { raw: { width: 4, height: 4, channels: 3 } }).resize(64).jpeg().toBuffer();
    return "data:image/jpeg;base64," + jpeg.toString("base64");
  };
  const ana = client(), bia = client();
  await bia("register", { login: "bia", password: "Aa-123" });
  assert.equal((await ana("register", { login: "ana", password: "Aa-123" })).today, "2026-12-17");
  const log = async (title) => ana("log", { title, category: "Outros", photo: await photo() });
  const saved = await log("Primeira");
  assert.deepEqual([saved.logs[0].date, saved.today, saved.habit.count], ["2026-12-17", "2026-12-18", 1]);
  assert.equal(saved.board.find((a) => a.me).flame, "out");
  const next = await log("Segunda");
  assert.deepEqual([next.logs[0].date, next.today, next.habit.count], ["2026-12-18", "2026-12-18", 2]);
  // Someone else still has yesterday to save, and sees who moved on.
  const seen = await bia("me");
  assert.equal(seen.today, "2026-12-17");
  const other = seen.board.find((a) => a.login === "ana");
  assert.deepEqual([other.streak, other.flame], [2, "lit"]);
  // An AC from 23:50 goes to its own day, as the second one there.
  await db.sql("UPDATE users SET handle='ana',verified='ana',ratingFrom='own' WHERE login='ana'").run();
  runs = [["A", "2026-12-17T23:50:00"], ["B", "2026-12-18T00:20:00"]].map(([index, time], i) => ({
    id: i + 1,
    verdict: "OK",
    creationTimeSeconds: at(time) / 1000,
    problem: { contestId: 9004, index, name: index },
    author: { members: [{ handle: "ana" }] },
  }));
  assert.deepEqual((await ana("recent")).map((a) => a.date), ["2026-12-18", "2026-12-17"]);
  const late = (await ana("log", { title: "https://codeforces.com/contest/9004/submission/1", category: "Outros" })).logs[0];
  assert.deepEqual([late.date, late.recordedOn, late.credited, late.xp], ["2026-12-17", "2026-12-17", 1, 10]);
  // At 4 am everyone is in the new day.
  t.mock.timers.setTime(at("2026-12-18T04:00:00").getTime());
  assert.equal((await bia("me")).today, "2026-12-18");
});
