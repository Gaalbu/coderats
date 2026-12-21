import test from "node:test";
import assert from "node:assert/strict";
import { beeApi, linkBee } from "./bee-api.js";
import { open } from "./db.js";
import { migrate } from "./schema.js";

const env = { BEECROWD_APP: "acai", BEECROWD_API_TOKEN: "example.test.key" };
const user = "12345";
const run = {
  id: 81234567,
  problem: 1014,
  answer: 1,
  time: 0,
  created: "2023-02-23T03:54:12+00:00",
};
async function setup(t, respond) {
  const db = await open(":memory:");
  t.after(() => db.close());
  await migrate(db);
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    requests.push({ url, opts });
    return respond(url);
  });
  return { db, requests, api: beeApi(db, env) };
}

test("API do beecrowd desativada sem configuração e vínculo exclusivo feito no servidor", async (t) => {
  const { db, requests, api } = await setup(t);
  assert.equal(beeApi(db, {}), undefined);
  assert.equal(beeApi(db, { ...env, BEECROWD_API_TOKEN: "" }), undefined);
  assert.equal(
    beeApi(db, { ...env, BEECROWD_APP: "/app?redirect=outro" }),
    undefined,
  );
  assert.equal(
    api.authorize,
    "https://judge.beecrowd.com/pt/authorizations/app/acai",
  );
  await db
    .sql(
      "INSERT INTO users(id,login,secret) VALUES('a','ana','x'), ('b','bia','x')",
    )
    .run();
  for (const invalid of ["0", "01", "1.5", "/outro", "1?user=2", "5e4", " 123"])
    await assert.rejects(linkBee(db, "ana", invalid));
  await linkBee(db, "ana", user);
  await assert.rejects(linkBee(db, "ana", "23456"));
  await assert.rejects(linkBee(db, "bia", user));
  await assert.rejects(linkBee(db, "juca", "23456"));
  await linkBee(db, "ana", "off");
  await linkBee(db, "bia", user);
  assert.equal((await db.sql("SELECT count(*) AS n FROM audit").get()).n, 3);
  await assert.rejects(api.recent("5?a"));
  await assert.rejects(api.submission(user, { id: "6&run=3" }));
  assert.equal(requests.length, 0);
});

test("somente Accepted completo, com autoria e horário válidos, na lista privada da conta", async (t) => {
  const bad = [
    { answer: 6 },
    { answer: 0 },
    { answer: true },
    { answer: "1" },
    { problem: "1014" },
    { problem: 12 },
    { percentage: 50 },
    { user: 1 },
    { user: null },
    { created: "2021-02-29T12:00:00-03:00" },
    { created: "2021-01-01T14:00:00" },
    { created: "2021-01-01T24:00:00Z" },
    { created: "2099-12-31T13:20:00Z" },
    { created: null },
  ];
  const runs = [
    run,
    { ...run, id: 10000000 },
    ...bad.map((props, i) => ({
      ...run,
      id: 10000001 + i,
      problem: 1020 + i,
      ...props,
    })),
  ];
  const { api, requests } = await setup(t, () => Response.json({ runs }));
  const [found, ...others] = await api.recent(user);
  assert.deepEqual(others, []);
  assert.deepEqual(found, {
    id: run.id,
    code: "1014",
    url: "https://judge.beecrowd.com/pt/problems/view/1014",
    submittedAt: Date.parse(run.created) / 1000,
  });
  assert.deepEqual(await api.submission(user, run), found);
  assert.ok(!(await api.submission(user, { id: 10000001 })));
  runs.push({ ...run, answer: 6 });
  assert.ok(!(await api.submission(user, run)));
  for (const { url, opts } of requests) {
    assert.equal(
      url,
      "https://api.beecrowd.com.br/users/submissions/12345?sort=created&direction=desc",
    );
    assert.equal(opts.redirect, "error");
    assert.equal(
      opts.headers.authorization,
      "Bearer " + env.BEECROWD_API_TOKEN,
    );
    assert.ok(opts.signal instanceof AbortSignal);
    assert.equal(opts.body, undefined);
  }
});

test("submissão antiga exige número e conta exatos no status da API", async (t) => {
  let detail;
  const { api, requests } = await setup(t, (url) =>
    Response.json(
      url.includes("/runs/status/") ? { run: [detail] } : { runs: [] },
    ),
  );
  for (const extra of [
    {},
    { user: 12346 },
    { user: 12345, id: 101 },
    { user: 12345, answer: 6 },
  ]) {
    detail = { ...run, ...extra };
    assert.ok(!(await api.submission(user, run)));
  }
  detail = { ...run, user: 12345, percentage: 100 };
  assert.equal((await api.submission(user, run)).code, "1014");
  assert.equal(
    requests.at(-1).url,
    "https://api.beecrowd.com.br/runs/status/12345?run=81234567",
  );
});

test("bloqueios, indisponibilidade e limite compartilhado não expõem segredos", async (t) => {
  let reply;
  const { api, db, requests } = await setup(t, () => reply());
  for (reply of [
    () => {
      throw Error(env.BEECROWD_API_TOKEN);
    },
    () => new Response("<html>aguarde</html>"),
    () => Response.json({ message: env.BEECROWD_API_TOKEN }),
    ...[401, 403, 429, 500].map(
      (status) => () => new Response(env.BEECROWD_API_TOKEN, { status }),
    ),
  ]) {
    await assert.rejects(
      api.recent(user),
      (err) =>
        [400, 429].includes(err.status) &&
        !err.message.includes(env.BEECROWD_API_TOKEN),
    );
  }
  await db.batch(
    Array.from({ length: 93 }, () => [
      "INSERT INTO bee_requests VALUES(?)",
      Date.now(),
    ]),
  );
  await assert.rejects(api.recent("2222"), { status: 429 });
  assert.equal(requests.length, 7);
  await db.sql("UPDATE bee_requests SET at=?").run(Date.now() - 3600001);
  reply = () => Response.json({ runs: [] });
  assert.deepEqual(await api.recent(user), []);
});
