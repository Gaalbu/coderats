import test from "node:test";
import assert from "node:assert/strict";
import { locate } from "./guide.js";
const on =
  (...seen) =>
  (selector) =>
    seen.some((s) => selector.includes(s));
test("a volta pelo app passa pelas quatro telas e termina no Perfil", () => {
  const seen = (...parts) => (selector) => parts.some((s) => selector.includes(s));
  // Each screen, how many stops it has, and what leads to the next one.
  for (const [screen, stops, next] of [
    [[".scene", ".week"], 5, 'nav [data-do="2"]'],
    [[".rankfilter"], 2, 'nav [data-do="4"]'],
    [['.switch [data-do="section"]'], 2, 'nav [data-do="3"]'],
    [[".profileMenu"], 4, "everything"],
  ]) {
    // On the other tabs "Toque em Hoje" is also possible, and loses.
    const look = seen(...screen, 'nav [data-do="0"]');
    const { stage, stop } = locate("app", new Map(), look);
    assert.equal(stop, 0);
    const end = locate("app", new Map([[stage, stops - 1]]), look);
    assert.equal(end.last, true);
    assert.ok(end.selector.includes(next));
  }
});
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
