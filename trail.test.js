import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { history } from "./history.js";
import { choices } from "./problems.js";
import { categories, parents } from "./classify.js";
import { climbed, estimate, nextStep, problemFor, solved, trail, trailPage } from "./trail.js";
// name, rating, contest, index, main tag, tags, how many solved it
const row = (c, r, tags, n = 100) => ["P" + c, r, c, "A", tags[0], tags, n];
const remote = [
  row(1, 800, ["Guloso"]),
  row(2, 800, ["Guloso", "Matemática"]),
  row(3, 900, ["Guloso"]),
  row(4, 900, ["Guloso"], 5000),
  row(5, 900, ["Guloso", "Matemática", "Strings"], 6000),
  row(6, 1500, ["Guloso"]),
  row(7, 1600, ["Grafos"]),
];
const log = (c, level, method = "Resolvi sozinho") => ({
  title: "Codeforces " + c + "A · P" + c,
  level,
  method,
  category: "Guloso",
  tags: ["Guloso"],
});
const greedy = (logs, past = [], rating = 800) =>
  trail(solved(logs, new Set(past), remote), remote, rating).find((s) => s.name === "Guloso");
test("três do mesmo nível abrem o próximo", () => {
  assert.deepEqual(greedy([]), { group: "Base", name: "Guloso", level: 800, count: 0, total: 0 });
  assert.equal(greedy([], ["1A", "2A"]).count, 2);
  const up = greedy([log(3, 900)], ["1A", "2A"]);
  // The harder one already counts for the level it opened.
  assert.deepEqual([up.level, up.count], [900, 1]);
  // The same problem, there and here, is one problem.
  assert.equal(greedy([log(1, 800)], ["1A", "2A"]).total, 2);
  // The editorial takes it back, even when Codeforces shows it as solved.
  assert.equal(greedy([log(1, 800, "Com editorial")], ["1A", "2A"]).total, 1);
  assert.equal(greedy([], [], 1650).level, 1300);
  // Never above the hardest problem there is.
  assert.equal(greedy([], [], 3000).level, 1500);
  assert.equal(climbed([greedy([])], [up]).name, "Guloso");
  assert.equal(climbed([up], [up]), undefined);
});
test("o próximo problema é conhecido, do nível certo e ainda não feito", () => {
  const pool = (past) => choices({ rating: 800, logs: [], past: new Set(past) }, "Todos", remote);
  const step = { name: "Guloso", level: 900 };
  // The sample list has Twins, a 900 nobody counted.
  assert.equal(problemFor(pool([]), step).name, "P4");
  assert.equal(problemFor(pool(["4A"]), step).name, "P5");
  assert.ok(!pool(["4A"]).some((q) => q.id === "4A"));
  assert.equal(problemFor(pool([]), { name: "Guloso", level: 3000 }), null);
  const steps = trail([], remote, 800);
  assert.equal(nextStep(steps).level, 800);
  assert.match(trailPage(steps, nextStep(steps), "", true), /Próximo passo/);
  assert.match(trailPage([], null, "", true), /não respondeu/);
  assert.equal(estimate(Array(5).fill({ r: 1500 })), 0);
  assert.equal(estimate(Array(6).fill({ r: 1500 })), 1300);
  // One lucky hard problem does not move it.
  assert.equal(estimate([{ r: 3000 }, ...Array(5).fill({ r: 1100 })]), 900);
  assert.equal(estimate(Array(30).fill({ r: 800 })), 800);
});
test("histórico do Codeforces fica guardado e aguenta o site fora do ar", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const db = await open(":memory:");
  t.after(() => db.close());
  await migrate(db);
  const at = (days) => Math.floor(Date.now() / 1000) - days * 86400;
  const sent = (contestId, verdict, days) => ({
    verdict,
    creationTimeSeconds: at(days),
    problem: { contestId, index: "A" },
  });
  let calls = 0,
    up = true;
  const past = history(db, async () => {
    calls++;
    if (!up) throw Error();
    return [sent(1, "OK", 3), sent(1, "OK", 2), sent(2, "WRONG_ANSWER", 2), sent(3, "OK", 0)];
  });
  const ana = { id: "1", handle: "ana" };
  assert.deepEqual(await past({ id: "1", handle: "" }), []);
  assert.deepEqual(await past(ana), ["1A"]);
  await past(ana);
  assert.equal(calls, 1);
  up = false;
  t.mock.timers.tick(7 * 3600000);
  assert.deepEqual(await past(ana), ["1A"]);
  // Another account never gets what belonged to the previous one.
  assert.deepEqual(await past({ id: "1", handle: "bia" }), []);
  assert.equal(calls, 3);
});

test("assunto pequeno sobe a trilha do maior", () => {
  const stack = { title: "beecrowd 1068 · Balanço", level: 1000, category: "Pilha", tags: [] };
  const [done] = solved([stack], new Set(), remote);
  assert.deepEqual(done.tags, ["Pilha", "Estruturas de dados"]);
  const all = trail([], [row(1, 800, categories)], 800).map((s) => s.name);
  // SQL is a beecrowd category without a counterpart in the Codeforces trail.
  assert.deepEqual(
    categories.filter((c) => !all.includes(parents[c] || c)),
    ["Interativo", "Outros", "SQL"],
  );
});
