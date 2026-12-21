import test from "node:test";
import assert from "node:assert/strict";
import { categories, problemIndex } from "./classify.js";
import { choices } from "./problems.js";
import { matching, fresh } from "./picker.js";
import {
  beeProblemId,
  beeRows,
  beeTime,
  beeLocalTime,
  beeReceiptError,
  beeClipboard,
} from "./beecrowd.js";
import { day } from "./dates.js";
import { beeDate, beeWhen } from "./bee-form.js";

const find = problemIndex();
const pool = choices({ rating: 800, logs: [] }, "beecrowd");
test("formato real do beecrowd em português com links ou texto, antes da virada", () => {
  const run = "https://judge.beecrowd.com/pt/runs/code/98123456";
  const problem = "https://judge.beecrowd.com/pt/problems/view/1014";
  const linked = `[98123456](${run}) \t\t[1014](${problem}) \t[Consumo](${problem}) \t[Accepted](${run}) \tC++20 \t0.000 \t21/12/2026 00:54 `;
  const plain =
    "98123456 \t\t1014 \tConsumo \tAccepted \tC++20 \t0.000 \t21/12/2026 00:54 ";
  for (const line of [linked, plain, plain.replace(/\s+/g, " ")]) {
    assert.ok(beeClipboard(line));
    const [row] = beeRows(line);
    assert.deepEqual(row, {
      run: 98123456,
      code: "1014",
      submittedAt: Date.UTC(2026, 11, 21, 3, 54) / 1000,
    });
    assert.equal(find(row.code).title, "beecrowd 1014 · Consumo");
    assert.equal(day(new Date(row.submittedAt * 1000)), "2026-12-20");
    assert.equal(beeDate(row.submittedAt, "2026-12-20"), "2026-12-20");
    assert.equal(beeDate(row.submittedAt, "2026-12-21"), "2026-12-21");
    assert.match(beeWhen(row.submittedAt), /21\/12\/2026.*00:54/);
  }
  for (const mismatch of [
    linked.replace("code/98123456", "code/98123457"),
    linked.replace("view/1014", "view/1001"),
    linked.replace("[1014]", "[1001]"),
    linked.replace("[Accepted]", "[Wrong Answer]"),
    linked.replace("judge.beecrowd.com", "judge.beecrowd.com.example.org"),
  ])
    assert.deepEqual(beeRows(mismatch), []);
});
test("importa uma linha, uma tabela ou as células copiadas no celular sem misturar resultados", () => {
  const row =
    "99112233\t1001 - Extremamente Básico\tAccepted\tC++17\t0.000\t21/12/2026 00:32:18";
  const wa =
    "99112231\t1002 - Área do Círculo\tWrong answer (10%)\tC99\t0.000\t21/12/2026 00:30:53";
  const next =
    "99112234 1003 - Soma Simples Accepted Python 3 0.001 21/12/26 04:00";
  const expected = {
    run: 99112233,
    code: "1001",
    submittedAt: Date.parse("2026-12-21T03:32:18Z") / 1000,
  };
  assert.deepEqual(beeRows(row), [expected]);
  const legacy = row.replace("99112233", "77");
  assert.deepEqual(beeRows(legacy), [{ ...expected, run: 77 }]);
  assert.ok(beeClipboard(legacy));
  assert.equal(
    beeReceiptError(
      { ...expected, run: 77 },
      "1001",
      expected.submittedAt * 1000,
    ),
    undefined,
  );
  assert.deepEqual(beeRows(row + " " + next), []);
  assert.deepEqual(beeRows(legacy + " " + next), []);
  assert.deepEqual(beeRows(row.replaceAll("\t", "\n")), [expected]);
  const mobile = ["Submissão\tProblema\tResultado", row, wa, next]
    .join("\n")
    .replaceAll("\t", "\n");
  assert.deepEqual(beeRows(mobile), [expected, ...beeRows(next)]);
  assert.ok(beeClipboard(mobile));
  assert.ok(beeClipboard(wa));
  assert.ok(!beeClipboard("https://judge.beecrowd.com/pt/runs/code/99112233"));
  assert.ok(!beeClipboard("beecrowd 1014"));
  assert.deepEqual(
    beeRows(
      "99112231\n1002\nÁrea\n99112233\n1001\nExtremamente Básico\nAccepted\n21/12/2026 00:32:18",
    ),
    [expected],
  );
  assert.deepEqual(
    beeRows([row, wa, row, next].join("\r\n")).map((r) => r.code),
    ["1001", "1003"],
  );
  assert.deepEqual(beeRows(row + "\n" + row.replace("1001", "1002")), []);
  for (const bad of [
    wa,
    row.replace("Accepted", "Not accepted"),
    row.replace("Accepted", "Runtime error"),
    "99112233 1001 Wrong Answer\n99112234\nAccepted",
    "1001 Accepted 21/12/2026 00:30",
    "https://judge.beecrowd.com/pt/runs/code/99112233",
    "Accepted",
    row.repeat(500),
  ]) {
    assert.deepEqual(beeRows(bad), []);
  }
});
test("horário de Brasília, virada às 4h e validação dos dados informados", () => {
  const old = beeTime("21/12/2026 03:59:59");
  const current = beeTime("2026-12-21T04:00");
  assert.equal(beeLocalTime(old), "2026-12-21T03:59:59");
  assert.equal(day(new Date(old * 1000)), "2026-12-20");
  assert.equal(day(new Date(current * 1000)), "2026-12-21");
  assert.equal(beeTime("31/02/2026 10:59:00"), null);
  assert.equal(beeTime("01/01/2026 24:00:00"), null);
  assert.equal(
    beeTime("22/12/2017 12:34:56"),
    Date.parse("2017-12-22T14:34:56Z") / 1000,
  );
  assert.equal(beeTime("04/11/2018 00:30:00"), null);
  const receipt = { run: 99112233, code: "1001", submittedAt: old };
  assert.equal(beeReceiptError(receipt, "1001", current * 1000), undefined);
  assert.match(beeReceiptError(receipt, "1002"), /não confere/);
  assert.match(beeReceiptError(receipt, "1001", (old - 1) * 1000), /data/);
  for (const run of [0, -1, 100000.5, {}, true, "99112233", 2 ** 53])
    assert.ok(beeReceiptError({ ...receipt, run }, "1001", current * 1000));
});
test("catálogo do beecrowd inclui questões sem solução no Potigol e deixa as excluídas de fora", () => {
  assert.equal(pool.length, 2457);
  assert.equal(new Set(pool.map((q) => q.id)).size, pool.length);
  assert.equal(pool.filter((q) => q.tag === "SQL").length, 52);
  for (const q of pool) {
    assert.ok(categories.includes(q.tag));
    assert.equal(q.url, "https://judge.beecrowd.com/pt/problems/view/" + q.id);
    assert.equal(find(q.id).title, q.title);
    assert.equal(find(q.title).id, q.id);
    assert.equal(find(q.url).id, q.id);
  }
  assert.equal(find("1023").name, "Estiagem");
  assert.equal(find("2602").name, "Select Básico");
  assert.equal(find("1069").tag, "Pilha");
  assert.equal(find("1496").name, 'Suba os "Ultras"');
  assert.equal(find("3536").name, "Itens do baú");
  assert.equal(find("2612"), undefined);
  assert.equal(find("beecrowd 9999"), undefined);
  const logs = [
    { source: "beecrowd", title: "beecrowd 1014", url: find("1014").url },
  ];
  assert.ok(
    !choices({ rating: 800, logs }, "beecrowd").some((q) => q.id === "1014"),
  );
});
test("todas as questões importam em texto e com links, mesmo com siglas no título", () => {
  const link = (label, path) =>
    "[" + label + "](https://judge.beecrowd.com/pt/" + path + ")";
  for (const { id, name } of pool) {
    const run = 90000000 + Number(id);
    const problem = "problems/view/" + id;
    const submission = "runs/code/" + run;
    for (const columns of [
      [run, id, name, "Accepted"],
      [
        link(run, submission),
        link(id, problem),
        link(name, problem),
        link("Accepted", submission),
      ],
    ]) {
      const line = columns.join("\t") + "\tC++20\t0.000\t21/12/2026 00:54";
      assert.ok(beeClipboard(line), name);
      assert.deepEqual(
        beeRows(line),
        [{ run, code: id, submittedAt: Date.UTC(2026, 11, 21, 3, 54) / 1000 }],
        name,
      );
      assert.deepEqual(
        beeRows(line.replaceAll("Accepted", "Wrong Answer (10%)")),
        [],
        name,
      );
    }
  }
});
test("código e links de enunciado convergem no registro e na busca, sem confundir submissão ou CSES", () => {
  const q = find("1068");
  assert.equal(q.s, "beecrowd");
  assert.equal(find("cses 1068").s, "CSES");
  for (const text of [
    "Bee 1068",
    " BCrowd #1068 ",
    "beecrowd1068",
    "URI 1068",
    "https://judge.beecrowd.com/es/problems/view/1068/?lang=es#teste",
    "https://judge.beecrowd.com/en/problems/fullscreen/1068",
    "https://judge.beecrowd.com/pt/runs/add/1068",
    "https://www.beecrowd.com.br/judge/pt/problems/view/1068",
    "http://www.urionlinejudge.com.br/judge/en/problems/view/1068",
    "https://resources.beecrowd.com/repository/UOJ_1068_en.html",
    "resources.beecrowd.com/repository/UOJ_1068.html",
  ]) {
    assert.equal(find(text), q, text);
    assert.equal(matching(pool, { ...fresh(), text }, 800)[0].url, q.url, text);
  }
  for (const other of [
    "https://judge.beecrowd.com/pt/runs/code/1068",
    "https://evil.example/judge.beecrowd.com/pt/problems/view/1068",
    "https://judge.beecrowd.com.evil.example/pt/problems/view/1068",
    "https://judge.beecrowd.com/pt/problems/view/1068a",
    "https://judge.beecrowd.com@evil.example/pt/problems/view/1068",
    "abc1068",
    "01068",
    "CSES 1068",
    "1068A",
  ])
    assert.equal(beeProblemId(other), undefined, other);
});
