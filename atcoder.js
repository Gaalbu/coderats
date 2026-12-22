// AtCoder has no official API. The profile page proves who owns the account,
// and the public AtCoder Problems service lists the submissions.
import { randomInt } from "node:crypto";
import { day } from "./dates.js";
import { check } from "./accounts.js";
const down = "O AtCoder não respondeu, tente de novo daqui a pouco";
async function load(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(9000) }).catch(
    () => null,
  );
  check(r && (r.ok || r.status === 404), down);
  return r.status === 404 ? null : r;
}
export function atcoderHandle(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const handle =
    raw.match(
      /^(?:https?:\/\/)?atcoder\.jp\/users\/(\w+)\/?(?:[?#].*)?$/i,
    )?.[1] || raw;
  check(
    /^\w{3,16}$/.test(handle),
    "Use um nome ou link de perfil do AtCoder",
  );
  return handle;
}
export function readProfile(html) {
  const cell = html.match(/Affiliation<\/th>\s*<td[^>]*>([^<]*)</)?.[1] || "";
  return {
    handle: html.match(/<a href="\/users\/(\w+)" class="username"/)?.[1],
    affiliation: cell.trim(),
  };
}
async function profile(handle) {
  const page = await load("https://atcoder.jp/users/" + handle + "?lang=en");
  check(page, "Não achei esse perfil no AtCoder, confira e tente de novo");
  return readProfile(await page.text());
}
// Accepted solutions of the last month, newest first. The service can be
// days late, so a photo may be confirmed long after it was sent.
async function accepts(handle) {
  check(handle, "Coloque seu usuário do AtCoder no perfil");
  const rows = [];
  let since = Math.floor(Date.now() / 1000) - 30 * 86400;
  // Each answer brings at most 500, from the oldest.
  for (let page = 0; page < 4; page++) {
    const r = await load(
      "https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?" +
        new URLSearchParams({ user: handle, from_second: since }),
    );
    const next = r ? await r.json().catch(() => null) : [];
    check(Array.isArray(next), down);
    rows.push(...next);
    if (next.length < 500) break;
    since = Math.max(...next.map((s) => s.epoch_second)) + 1;
  }
  return rows
    .filter(
      (s) =>
        s.result === "AC" && s.user_id?.toLowerCase() === handle.toLowerCase(),
    )
    .sort((a, b) => b.epoch_second - a.epoch_second)
    .map((s) => ({
      code: s.problem_id.toUpperCase().replace(/_(?=[^_]*$)/, " "),
      // Below zero, so it never meets a Codeforces number.
      id: -s.id,
      submittedAt: s.epoch_second,
      date: day(new Date(s.epoch_second * 1000)),
      name: "",
      rating: null,
      url:
        "https://atcoder.jp/contests/" + s.contest_id + "/tasks/" + s.problem_id,
    }));
}
export function atcoder(db) {
  const { sql } = db;
  return {
    // The name as AtCoder writes it.
    find: async (handle) => (await profile(handle)).handle || handle,
    async verify(user, start) {
      check(user.atHandle, "Salve seu usuário do AtCoder antes de confirmar");
      if (start) {
        const challenge =
          "Acai" +
          Array.from({ length: 12 }, () =>
            String.fromCharCode(97 + randomInt(26)),
          ).join("");
        await sql("UPDATE users SET atChallenge=?,atExpires=? WHERE id=?").run(
          challenge,
          Date.now() + 1800000,
          user.id,
        );
        return { challenge };
      }
      check(
        user.atChallenge && Date.now() < user.atExpires,
        "O código expirou, gere outro",
      );
      const { affiliation } = await profile(user.atHandle);
      check(
        affiliation === user.atChallenge,
        "O código ainda não apareceu no AtCoder, confira e tente de novo",
      );
      const saved = await sql(
        "UPDATE OR IGNORE users SET atVerified=atHandle,atChallenge=NULL,atExpires=NULL WHERE id=? AND atHandle=? AND atChallenge=? AND atExpires>?",
      ).run(user.id, user.atHandle, user.atChallenge, Date.now());
      check(
        saved.changes,
        "Essa conta já foi confirmada em outro perfil ou o código expirou",
      );
    },
    // Only the newest solution of each problem.
    async recent(handle) {
      const seen = new Set();
      return (await accepts(handle)).filter(
        (s) => !seen.has(s.code) && seen.add(s.code),
      );
    },
    submission: async (handle, { id }) =>
      (await accepts(handle)).find((s) => s.id === id),
  };
}
