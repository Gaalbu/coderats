import test from "node:test";
import assert from "node:assert/strict";
import { locate } from "./guide.js";
const on =
  (...seen) =>
  (selector) =>
    seen.some((s) => selector.includes(s));
test("o tutorial acompanha a tela em que a pessoa está", () => {
  assert.equal(locate("team", new Map(), on('nav [data-do="4"]')).text, "Toque em Turma");
  // Whoever is already there skips ahead.
  assert.match(locate("team", new Map(), on(".slots", '"create"')).text, /Crie a sua/);
  assert.match(locate("team", new Map(), on(".slots", '"shareTeam"')).text, /Convidar/);
  assert.match(locate("team", new Map(), on(".slots")).text, /completo/);
  assert.equal(locate("team", new Map(), on()), null);
  const form = on("#feedback");
  const first = locate("feedback", new Map(), form);
  assert.equal(first.last, false);
  assert.equal(locate("feedback", new Map([[first.stage, 2]]), form).last, true);
});
