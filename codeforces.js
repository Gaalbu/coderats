import { randomInt } from "node:crypto";
import { day } from "./dates.js";
import { check } from "./accounts.js";
import { XP, PHOTO_XP } from "./training.js";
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
    const seen = new Set(),
      result = [];
    for (const s of rows) {
      if (
        s.verdict !== "OK" ||
        !s.problem?.contestId ||
        !s.author?.members?.some(
          (m) => m.handle.toLowerCase() === handle.toLowerCase(),
        )
      )
        continue;
      const code = String(s.problem.contestId) + s.problem.index;
      if (seen.has(code)) continue;
      seen.add(code);
      result.push({
        code,
        id: s.id,
        submittedAt: s.creationTimeSeconds,
        date: day(new Date(s.creationTimeSeconds * 1000)),
        name: s.problem.name,
        rating: s.problem.rating || null,
      });
    }
    return result;
  }
  return { verify, recent };
}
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
    xp: verifiedBy ? XP : PHOTO_XP,
  };
}
