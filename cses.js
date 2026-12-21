// The API of the official command line tool, github.com/csesfi/cses-cli. The
// player signs in on cses.fi, so no password ever comes here. The token they
// authorize is only used to read their own submissions.
import { check } from "./accounts.js";
import { day } from "./dates.js";

const api = "https://cses.fi/api/";
const down = "O CSES não respondeu, tente de novo daqui a pouco";
const expired =
  "Sua conexão com o CSES caiu. Conecte de novo no perfil ou mande a foto";

async function call(path, token, method = "GET") {
  const r = await fetch(api + path, {
    method,
    redirect: "error",
    headers: token ? { "X-Auth-Token": token } : {},
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  const data = await r?.json().catch(() => null);
  if (["invalid_api_key", "pending_api_key"].includes(data?.code)) return null;
  check(
    data?.code !== "client_error",
    "O CSES não achou esse envio na sua conta",
  );
  check(r?.ok && data, down);
  return data;
}

const helsinki = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Helsinki",
  dateStyle: "short",
  timeStyle: "medium",
});
// The API does not promise a time zone. Without one, it is the site's own.
export function csesTime(text) {
  const [, date, time, zone] =
    String(text).match(
      /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.\d+)?\s*(Z|[+-]\d{2}:?\d{2})?$/,
    ) || [];
  if (!date) return null;
  if (zone) {
    const at = Date.parse(
      date + "T" + time + zone.replace(/(\d{2})(\d{2})$/, "$1:$2"),
    );
    return Number.isFinite(at) ? at / 1000 : null;
  }
  for (const offset of ["+02:00", "+03:00"]) {
    const at = Date.parse(date + "T" + time + offset);
    if (Number.isFinite(at) && helsinki.format(at) === date + " " + time)
      return at / 1000;
  }
  return null;
}

// Far below zero, so it never meets a Codeforces or AtCoder number.
const own = (id) => -(1e12 + id);
function solution(id, task, name, time) {
  const submittedAt = csesTime(time);
  // A few minutes of clock difference are fine, a later day is not.
  if (
    !Number.isSafeInteger(id) ||
    !submittedAt ||
    submittedAt * 1000 > Date.now() + 300000
  )
    return null;
  return {
    code: String(task),
    id: own(id),
    submittedAt,
    date: day(new Date(submittedAt * 1000)),
    name: name || "",
    rating: null,
    url: "https://cses.fi/problemset/task/" + task,
  };
}

export function cses(db) {
  const { sql } = db;
  // Names change hands on CSES, so the profile is found by its own id.
  async function read(handle, path, owner) {
    const row = await sql(
      "SELECT id,csesId,csesToken FROM users WHERE id=? AND csesUser=?",
    ).get(owner, handle);
    check(row?.csesToken, "Conecte sua conta do CSES no perfil");
    const data = await call("courses/problemset/" + path, row.csesToken);
    if (!data)
      await sql(
        "UPDATE users SET csesUser=NULL,csesId=NULL,csesToken=NULL WHERE id=? AND csesToken=?",
      ).run(row.id, row.csesToken);
    check(data, expired);
    return { data, row };
  }
  return {
    async verify(user, start) {
      if (start) {
        check(!user.csesUser, "Sua conta do CSES já está conectada");
        const data = await call("login", null, "POST");
        const token = data?.["X-Auth-Token"],
          url = data?.authentication_url;
        check(
          /^\w{16,128}$/.test(token) &&
            String(url).startsWith("https://cses.fi/"),
          down,
        );
        await sql(
          "UPDATE users SET csesToken=?,csesExpires=? WHERE id=? AND csesUser IS NULL",
        ).run(token, Date.now() + 1800000, user.id);
        return { url };
      }
      const row = await sql(
        "SELECT csesToken,csesExpires FROM users WHERE id=? AND csesUser IS NULL",
      ).get(user.id);
      check(
        row?.csesToken && Date.now() < row.csesExpires,
        "O pedido expirou, conecte de novo",
      );
      const who = await call("login", row.csesToken);
      check(
        Number.isSafeInteger(who?.id) &&
          typeof who.username === "string" &&
          who.username,
        "A autorização ainda não apareceu no CSES. Entre lá, autorize e tente de novo",
      );
      const saved = await sql(
        "UPDATE OR IGNORE users SET csesUser=?,csesId=?,csesExpires=NULL WHERE id=? AND csesToken=? AND csesUser IS NULL",
      ).run(who.username, who.id, user.id, row.csesToken);
      if (!saved.changes) {
        await call("logout", row.csesToken, "POST").catch(() => {});
        await sql(
          "UPDATE users SET csesToken=NULL,csesExpires=NULL WHERE id=? AND csesUser IS NULL",
        ).run(user.id);
      }
      check(saved.changes, "Essa conta do CSES já está em outro perfil");
    },
    // The token also stops working on their side.
    async leave(user) {
      const row = await sql("SELECT csesToken FROM users WHERE id=?").get(
        user.id,
      );
      if (row?.csesToken)
        await call("logout", row.csesToken, "POST").catch(() => {});
      await sql(
        "UPDATE users SET csesUser=NULL,csesId=NULL,csesToken=NULL,csesExpires=NULL WHERE id=?",
      ).run(user.id);
    },
    // CSES only lists the submissions of one task at a time.
    async recent(handle, code, owner) {
      if (!/^\d{1,6}$/.test(code || "")) return [];
      const { data } = await read(handle, "submissions?task=" + code, owner);
      check(Array.isArray(data.submissions), down);
      return data.submissions
        .filter((s) => s?.outcome_status === "pass")
        .map((s) => solution(s.id, code, "", s.time))
        .filter(Boolean)
        .sort((a, b) => b.submittedAt - a.submittedAt);
    },
    async submission(handle, { id }, owner) {
      const { data, row } = await read(handle, "submissions/" + id, owner);
      if (
        data.id !== id ||
        data.pending !== false ||
        data.result !== "ACCEPTED" ||
        data.sender?.id !== row.csesId ||
        !/^\d{1,6}$/.test(data.task?.id || "")
      )
        return null;
      return solution(id, data.task.id, data.task.name, data.time);
    },
  };
}
