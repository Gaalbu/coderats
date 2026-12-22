import { randomInt } from "node:crypto";
import { day } from "./dates.js";
import { check } from "./accounts.js";
export function codeforces(db, cf) {
  const { sql } = db;
  async function verify(user, start) {
    check(user.handle, "Salve o perfil do Codeforces antes de confirmar");
    if (start) {
      const challenge =
        "Acai" +
        Array.from({ length: 12 }, () =>
          String.fromCharCode(97 + randomInt(26)),
        ).join("");
      await sql("UPDATE users SET challenge=?,expiresAt=? WHERE id=?").run(
        challenge,
        Date.now() + 1800000,
        user.id,
      );
      return { challenge };
    }
    check(
      user.challenge && Date.now() < user.expiresAt,
      "O código expirou, gere outro",
    );
    const [profile] = await cf(
      "user.info?handles=" + encodeURIComponent(user.handle),
    );
    check(
      profile.handle.toLowerCase() === user.handle.toLowerCase() &&
        [profile.firstName, profile.lastName].includes(user.challenge),
      "O código ainda não apareceu no Codeforces, confira e tente de novo daqui a pouco",
    );
    const saved = await sql(
      "UPDATE OR IGNORE users SET verified=handle,challenge=NULL,expiresAt=NULL WHERE id=? AND handle=? AND challenge=? AND expiresAt>?",
    ).run(user.id, user.handle, user.challenge, Date.now());
    check(
      saved.changes,
      "Essa conta já foi confirmada em outro perfil ou o código expirou",
    );
  }
  async function recent(handle) {
    check(handle, "Vincule o Codeforces no perfil");
    const rows = await cf(
      "user.status?handle=" + encodeURIComponent(handle) + "&count=100",
    );
    const seen = new Set();
    return accepts(rows, handle).filter(
      (a) => !seen.has(a.code) && seen.add(a.code),
    );
  }
  // One submission by its number, however old it is.
  async function submission(handle, { contest, id }) {
    const rows = await cf(
      "contest.status?contestId=" +
        contest +
        "&handle=" +
        encodeURIComponent(handle),
    );
    return accepts(rows, handle).find((a) => a.id === id);
  }
  return { verify, recent, submission };
}
const accepts = (rows, handle) =>
  rows
    .filter(
      (s) =>
        s.verdict === "OK" &&
        s.problem?.contestId &&
        s.author?.members?.some(
          (m) => m.handle.toLowerCase() === handle.toLowerCase(),
        ),
    )
    .map((s) => ({
      code: String(s.problem.contestId) + s.problem.index,
      id: s.id,
      submittedAt: s.creationTimeSeconds,
      date: day(new Date(s.creationTimeSeconds * 1000)),
      name: s.problem.name,
      rating: s.problem.rating || null,
      // Gym problems are not in the problemset.
      ...(s.problem.contestId >= 100000 && {
        url: `https://codeforces.com/gym/${s.problem.contestId}/problem/${s.problem.index}`,
      }),
    }));
export function credit(user, accepted, today, photo) {
  const verifiedBy =
    accepted && user.handle && user.verified === user.handle
      ? user.handle
      : null;
  check(
    verifiedBy || photo,
    "Mande uma foto ou confirme a conta e escolha um AC",
  );
  const date = accepted?.date || today;
  check(date <= today, "Data de submissão inválida");
  return {
    date,
    credited: date === today ? 1 : 0,
    verifiedBy,
  };
}
