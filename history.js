// What each person had already solved on Codeforces before using the app.
import { civil, day } from "./dates.js";
const keep = 6 * 3600000;
export function history(db, cf) {
  const { sql } = db;
  return async function past({ id, handle }) {
    if (!handle) return [];
    const row = await sql(
      "SELECT handle,at,codes FROM history WHERE id=?",
    ).get(id);
    const saved = row?.handle === handle ? row : null;
    if (saved && Date.now() - saved.at < keep) return JSON.parse(saved.codes);
    const sent = await cf(
      "user.status?handle=" +
        encodeURIComponent(handle) +
        "&from=1&count=10000",
    ).catch(() => null);
    // An old copy is better than nothing while Codeforces is down.
    if (!sent) return saved ? JSON.parse(saved.codes) : [];
    const today = day(),
      codes = new Set();
    for (const s of sent)
      if (
        s.verdict === "OK" &&
        s.problem?.contestId &&
        // The problem of the day stays on screen until it is registered.
        civil(new Date(s.creationTimeSeconds * 1000)) < today
      )
        codes.add(s.problem.contestId + s.problem.index);
    await sql(
      "INSERT INTO history(id,handle,at,codes) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET handle=excluded.handle,at=excluded.at,codes=excluded.codes",
    ).run(id, handle, Date.now(), JSON.stringify([...codes]));
    return [...codes];
  };
}
