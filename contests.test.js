import test from "node:test";
import assert from "node:assert/strict";
import { contests, parseAtCoder, parseCodeforces } from "./contests.js";
import { contestEvent } from "./reminder.js";
import { agenda, planContests, refresh, relead, toggle } from "./agenda.js";
const hour = 3600000;
const page = (rows) =>
  `<div id="contest-table-upcoming"><table><thead><tr><th>Start</th></tr></thead><tbody>${rows}</tbody></table></div><div id="contest-table-recent"><table><tbody><tr><td><time>2026-01-01 21:00:00+0900</time></td><td><a href="/contests/old1">Old</a></td><td>01:40</td></tr></tbody></table></div>`;
const row = (id, name, time) =>
  `<tr><td class="text-center"><a href='http://x'><time class='fixtime'>${time}</time></a></td><td ><span>◉</span> <a href="/contests/${id}">${name}</a></td><td class="text-center">01:40</td><td class="text-center"> - 1999</td></tr>`;
const contest = (id, start, site = "Codeforces") => ({
  id,
  site,
  name: "Round " + id,
  start,
  minutes: 120,
  url: "https://codeforces.com/contests/1",
});
test("lê os próximos contests das duas plataformas", () => {
  const [abc, ...rest] = parseAtCoder(
    page(row("abc489", "Tom &amp; Jerry&#39;s Contest", "2026-12-20 21:00:00+0900")),
  );
  assert.equal(rest.length, 0);
  assert.deepEqual(abc, {
    id: "atabc489",
    site: "AtCoder",
    name: "Tom & Jerry's Contest",
    start: Date.parse("2026-12-20T12:00:00Z"),
    minutes: 100,
    url: "https://atcoder.jp/contests/abc489",
  });
  assert.throws(() => parseAtCoder("<html>outra coisa</html>"), /mudou/);
  const [round] = parseCodeforces([
    { id: 1, name: "Fim", phase: "FINISHED", startTimeSeconds: 1 },
    { id: 2, name: "Div. 2", phase: "BEFORE", startTimeSeconds: 10, durationSeconds: 7200 },
  ]);
  assert.equal(round.id, "cf2");
  assert.equal(round.minutes, 120);
});
test("um site fora do ar não esconde o outro", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => {
    throw Error("fora do ar");
  });
  const soon = Math.floor(Date.now() / 1000) + 7200;
  const { list, sites } = await contests(async () => [
    { id: 2, name: "Div. 2", phase: "BEFORE", startTimeSeconds: soon, durationSeconds: 7200 },
  ])();
  assert.deepEqual(list.map((c) => c.id), ["cf2"]);
  assert.deepEqual(sites, ["Codeforces"]);
});
test("lembrete do contest avisa antes e acompanha mudanças", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  const far = contest("cf1", now + 48 * hour),
    near = contest("cf2", now + 2 * hour);
  let mine = { lead: 60, list: [] };
  mine = toggle(toggle(mine, far, now), near, now);
  const [first, second] = planContests(mine.list, now);
  assert.equal(+first.schedule.at, far.start - hour);
  assert.match(first.title, /1 hora/);
  assert.ok(first.id > 1000 && first.id !== second.id);
  // One day before no longer fits the near one, which keeps its hour.
  mine = relead(mine, 1440, now);
  assert.deepEqual(mine.list.map((c) => c.lead), [1440, 60]);
  assert.throws(
    () => toggle(mine, contest("cf3", now + hour), now),
    /aviso mais curto/,
  );
  const moved = { ...far, start: far.start + hour };
  const synced = refresh(mine, { list: [moved], sites: ["Codeforces"] }, now);
  assert.deepEqual(synced.list, [{ ...moved, lead: 1440 }]);
  // Without an answer from the site nothing is taken as cancelled.
  assert.equal(refresh(mine, { list: [], sites: ["AtCoder"] }, now).list.length, 2);
  assert.equal(toggle(mine, far, now).list.length, 1);
});
test("agenda do celular recebe o contest com o alarme antes", () => {
  const start = Date.parse("2026-12-20T12:00:00Z");
  const c = { ...contest("cf1", start), name: "SWERC (Unrated, Online; Mirror) " + "ã".repeat(80) };
  const file = contestEvent(c, 60);
  assert.match(file, /DTSTART:20261220T120000Z/);
  assert.match(file, /DTEND:20261220T140000Z/);
  assert.match(file, /TRIGGER:-PT60M/);
  assert.match(file, /Unrated\\, Online\\; Mirror/);
  assert.ok(file.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
  assert.throws(() => contestEvent(undefined, 60), /saiu da lista/);
  assert.throws(() => contestEvent(c, 7), /quando avisar/);
});
test("nome do contest não vira código na tela", () => {
  const c = { ...contest("cf1", Date.now() + hour), name: "<img src=x>" };
  const html = agenda([c], { lead: 15, list: [{ ...c, lead: 15 }] }, true, true);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /15 min antes/);
});
