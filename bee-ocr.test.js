import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import sharp from "sharp";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { createApp } from "./app.js";
import { beeRows, beeSeen } from "./beecrowd.js";
import { reports } from "./reports.js";

const row = (run, code, name, verdict, time) => [
  run,
  code,
  name,
  verdict,
  "C++20",
  "0.000",
  time,
];
const good = row("98123456", "1014", "Consumo", "Accepted", "21/12/2026 00:54");
const wrong = row(
  "98123400",
  "1013",
  "O Maior",
  "Wrong answer (10%)",
  "21/12/2026 00:41",
);
async function screenshot(rows, { width = 1600, size = 17, dark } = {}) {
  const at = [0.03, 0.13, 0.21, 0.42, 0.62, 0.72, 0.8];
  const text = rows
    .map((cells, i) =>
      cells
        .map(
          (c, j) =>
            `<text x="${at[j] * width}" y="${130 + i * size * 2.6}">${c}</text>`,
        )
        .join(""),
    )
    .join("");
  const buffer = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="600"><rect width="100%" height="100%" fill="${dark ? "#222" : "#fff"}"/><rect width="100%" height="60" fill="#7a2a90"/><g font-family="Arial, DejaVu Sans, sans-serif" font-size="${size}" fill="${dark ? "#ddd" : "#444"}">${text}</g></svg>`,
    ),
  )
    .jpeg({ quality: 85 })
    .toBuffer();
  return "data:image/jpeg;base64," + buffer.toString("base64");
}
async function setup(t) {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-21T13:00:00-03:00"),
  });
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
  const origin = "http://127.0.0.1:" + server.address().port;
  const player = async (login) => {
    let cookie = "";
    const call = async (path, body) => {
      const r = await fetch(origin + "/api/" + path, {
        method: body ? "POST" : "GET",
        headers: { cookie, origin, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      return { status: r.status, data: await r.json() };
    };
    await call("register", { login, password: "Aa-123" });
    // Someone who already trained yesterday, so 00h54 counts for today.
    await db
      .sql(
        "INSERT INTO logs(id,date,title,recordedOn,credited,xp,source,url) SELECT id,'2026-12-20','x','2026-12-20',1,5,'Manual','' FROM users WHERE login=?",
      )
      .run(login);
    return call;
  };
  return { db, player };
}
const [receipt] = beeRows(good.join("\t"));

test("só vale a linha inteira, legível e igual ao que foi informado", () => {
  const text = [wrong, good].map((r) => r.join(" ")).join("\n");
  assert.ok(beeSeen("Minhas submissões\n" + text, receipt));
  assert.ok(beeSeen("| " + good.join(" "), receipt));
  assert.ok(
    beeSeen(
      good.slice(0, 3).join(" ") + "\n" + good.slice(3).join(" "),
      receipt,
    ),
  );
  for (const other of [
    { run: 98123400, code: "1013" },
    { run: 98123457 },
    { run: 9812345 },
    { code: "1013" },
    { submittedAt: receipt.submittedAt + 60 },
  ])
    assert.equal(beeSeen(text, { ...receipt, ...other }), false);
  assert.equal(beeSeen(good.slice(0, 6).join(" "), receipt), false);
  // The Accepted of the next row cannot complete a row without a verdict.
  const blank = row("98123456", "1014", "Consumo", "", "21/12/2026 00:54");
  const next = row(
    "98123460",
    "1014",
    "Consumo",
    "Accepted",
    "21/12/2026 00:54",
  );
  assert.equal(
    beeSeen([blank, next].map((r) => r.join(" ")).join("\n"), receipt),
    false,
  );
});

test("captura legível confirma o AC na hora, sem painel", async (t) => {
  const { db, player } = await setup(t);
  const [ana, bia, caio] = await Promise.all(
    ["ana", "bia", "caio"].map(player),
  );
  const [photo, dark, small, divergent] = await Promise.all([
    screenshot([good, wrong]),
    screenshot([wrong, good], { dark: true }),
    screenshot([good], { width: 720, size: 13 }),
    screenshot([wrong]),
  ]);
  const saved = (await ana("log", { title: "1014", photo, bee: receipt })).data;
  const log = saved.logs[0];
  assert.deepEqual(
    [log.date, log.beeReview, log.verifiedBy, log.xp],
    ["2026-12-21", "auto", null, 10],
  );
  assert.equal((await reports(db).dashboard()).confirmed, 1);
  // The same run confirms once, in whatever account comes first.
  const copy = (
    await bia("log", {
      title: "1014",
      photo: dark,
      bee: { ...receipt, share: true },
    })
  ).data.logs[0];
  assert.deepEqual([copy.beeReview, copy.xp], ["pending", 5]);
  // A run number that contradicts the settled ones needs a person.
  await db
    .sql(
      "UPDATE logs SET submittedAt=submittedAt-864000 WHERE beeReview='auto'",
    )
    .run();
  await db.sql("UPDATE logs SET beeRun=99999999 WHERE beeReview='auto'").run();
  await bia("beeReview", { n: copy.n, cancel: true });
  const again = { n: copy.n, receipt: { ...receipt, share: true } };
  assert.equal(
    (await bia("beeReview", again)).data.logs[0].beeReview,
    "pending",
  );
  // Later reading of a saved photo completes the XP.
  await db
    .sql("UPDATE logs SET beeReview=NULL,beeRun=NULL WHERE beeReview='auto'")
    .run();
  await bia("beeReview", { n: copy.n, cancel: true });
  const late = (await bia("beeReview", again)).data.logs[0];
  assert.deepEqual([late.beeReview, late.xp], ["auto", 10]);
  assert.equal((await bia("beeReview", again)).status, 409);
  // Another screenshot keeps the photo XP, and nobody else sees it.
  const bee = { ...receipt, run: 98123461 };
  for (const [title, code, image] of [
    ["1014", "1014", divergent],
    ["1013", "1013", small],
  ]) {
    const r = (
      await caio("log", {
        title,
        photo: image,
        bee: { ...bee, code, run: bee.run++ },
      })
    ).data.logs[0];
    assert.deepEqual([r.beeReview, r.verifiedBy], [null, null]);
  }
});

test("lê também a captura pequena do celular e no tema escuro", async () => {
  const { readsReceipt } = await import("./bee-ocr.js");
  const buffer = async (...a) =>
    Buffer.from((await screenshot(...a)).split(",")[1], "base64");
  const read = await Promise.all([
    readsReceipt(await buffer([good], { width: 720, size: 13 }), receipt),
    readsReceipt(await buffer([wrong, good], { dark: true }), receipt),
    readsReceipt(await buffer([wrong]), receipt),
    readsReceipt(Buffer.from("x"), receipt),
  ]);
  assert.deepEqual(read, [true, true, false, false]);
});
