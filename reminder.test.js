import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { createApp } from "./app.js";
test("o lembrete fica na conta, inclusive quando foi desligado", async (t) => {
  const db = await open(":memory:");
  await migrate(db);
  const server = createServer(createApp(db, { port: 48757 })).listen(48757, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
    db.close();
  });
  let cookie = "";
  const call = async (path, body) => {
    const r = await fetch("http://127.0.0.1:48757/api/" + path, {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
    return { status: r.status, data: await r.json() };
  };
  const me = { login: "ana", password: "Aa-123" };
  assert.equal((await call("register", me)).data.reminder, "");
  assert.equal((await call("remind", { time: "18:30" })).data.reminder, "18:30");
  assert.equal((await call("remind", { time: "25:00" })).status, 400);
  assert.equal((await call("remind", {})).status, 400);
  cookie = "";
  // Another phone gets the answer as soon as the person signs in.
  assert.equal((await call("login", me)).data.reminder, "18:30");
  assert.equal((await call("remind", { time: "" })).data.reminder, "off");
});
