// Optional server-side, read-only access. See https://docs.beecrowd.com/.
// No cookies, player credentials, user-supplied hosts or source code.
import { check, throttle } from "./accounts.js";

const number = /^[1-9]\d{0,14}$/;
const unavailable =
  "Não consegui consultar o beecrowd agora. Use a linha de Minhas submissões e a captura.";
const limited =
  "Limite de consultas do beecrowd atingido. Tente depois ou registre com a captura.";

// The authorization redirect only has a user number. It does not identify
// the local account that should receive that person's private submissions.
export async function linkBee(db, login, id) {
  const remove = id === "off";
  check(
    /^[a-z0-9_]{3,24}$/.test(login || "") && (remove || number.test(id)),
    "Informe o login e o ID numérico do beecrowd ou off",
  );
  const [saved] = await db.batch([
    [
      remove
        ? "UPDATE users SET beeUser=NULL WHERE login=? AND beeUser IS NOT NULL"
        : "UPDATE OR IGNORE users SET beeUser=? WHERE login=? AND suspended=0 AND secret IS NOT NULL AND beeUser IS NULL",
      ...(remove ? [login] : [id, login]),
    ],
    [
      "INSERT INTO audit SELECT ?,?,'servidor',?,'' WHERE changes()=1",
      Date.now(),
      remove ? "beecrowd desvinculado" : "beecrowd vinculado",
      login,
    ],
  ]);
  check(
    saved.changes,
    "Confira a conta e os vínculos existentes. Nenhum vínculo foi alterado.",
  );
}

function accepted(run, user) {
  if (
    !run ||
    run.answer !== 1 ||
    (run.percentage != null && run.percentage !== 100) ||
    !Number.isSafeInteger(run.id) ||
    !number.test(run.id) ||
    !Number.isInteger(run.problem) ||
    !/^[1-9]\d{3}$/.test(run.problem) ||
    ("user" in run && run.user !== Number(user)) ||
    typeof run.created !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(
      run.created,
    )
  )
    return;
  const date = run.created.slice(0, 10);
  const ms = Date.parse(run.created);
  if (
    !Number.isFinite(ms) ||
    ms < Date.UTC(2011, 0, 1) ||
    ms > Date.now() ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    return;
  const code = String(run.problem);
  return {
    id: run.id,
    code,
    submittedAt: Math.floor(ms / 1000),
    url: "https://judge.beecrowd.com/pt/problems/view/" + code,
  };
}

export function beeApi(db, env) {
  const app = env.BEECROWD_APP;
  const token = env.BEECROWD_API_TOKEN;
  if (!app || !/^[a-zA-Z0-9_-]{1,100}$/.test(app) || !token || /\s/.test(token))
    return;
  async function get(user, path) {
    check(number.test(user), "Essa conta não está vinculada ao beecrowd");
    await throttle(db, "bee:" + user, 12, limited);
    // The default hourly quota is shared by all players and server instances.
    const now = Date.now();
    const [, slot] = await db.batch([
      ["DELETE FROM bee_requests WHERE at<=?", now - 3600000],
      [
        "INSERT INTO bee_requests SELECT ? WHERE (SELECT count(*) FROM bee_requests)<100",
        now,
      ],
    ]);
    check(slot.changes, limited, 429);
    const r = await fetch("https://api.beecrowd.com.br/" + path, {
      redirect: "error",
      headers: { accept: "application/json", authorization: "Bearer " + token },
      signal: AbortSignal.timeout(6500),
    }).catch(() => null);
    check(r?.status !== 429, limited, 429);
    check(
      r?.status !== 403,
      "Confira a autorização do beecrowd ou use a linha e a captura.",
    );
    check(r?.ok, unavailable);
    const data = await r.json().catch(() => null);
    check(data, unavailable);
    return data;
  }
  async function latest(user) {
    const { runs } = await get(
      user,
      "users/submissions/" + user + "?sort=created&direction=desc",
    );
    check(Array.isArray(runs), unavailable);
    return runs;
  }
  return {
    authorize: "https://judge.beecrowd.com/pt/authorizations/app/" + app,
    async recent(user) {
      const seen = new Set();
      const list = [];
      for (const run of await latest(user)) {
        const ac = accepted(run, user);
        if (ac && !seen.has(ac.code)) {
          seen.add(ac.code);
          list.push(ac);
        }
      }
      return list;
    },
    async submission(user, { id }) {
      check(
        Number.isSafeInteger(id) && number.test(id),
        "Número de submissão inválido",
      );
      // Use the ordinary read permission first. The status endpoint for
      // older runs may require an additional permission from beecrowd.
      const matches = (await latest(user)).filter((r) => r?.id === id);
      if (matches.length)
        return matches.length === 1 && accepted(matches[0], user);
      const { run } = await get(user, "runs/status/" + user + "?run=" + id);
      if (
        Array.isArray(run) &&
        run.length === 1 &&
        run[0]?.id === id &&
        run[0].user === Number(user)
      )
        return accepted(run[0], user);
    },
  };
}
