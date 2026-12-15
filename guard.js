// Failed sign-ins, with a wait that doubles for whoever keeps trying.
// One row per network and account tried, plus one per network alone (login ""),
// so guessing many accounts from the same place also has to wait.
const HOUR = 3600000;
const FIRST = 30000;
const LONGEST = 900000;
// Classmates share one network, so it has more room than a single account.
export const limits = { account: 5, network: 25 };
// An IPv6 home owns a whole /64, so a script could change address every time.
export function network(ip = "") {
  ip = ip.replace(/^::ffff:/, "");
  if (ip === "::1") return "127.0.0.1";
  if (!ip.includes(":")) return ip;
  const [start, end] = ip
    .split("::")
    .map((part) => (part ? part.split(":") : []));
  const full = end
    ? [...start, ...Array(8 - start.length - end.length).fill("0"), ...end]
    : start;
  return full.slice(0, 4).join(":") + "::/64";
}
const spoken = (ms) =>
  ms > 60000
    ? Math.ceil(ms / 60000) + " minutos"
    : Math.max(1, Math.ceil(ms / 1000)) + " segundos";
export function guard({ sql, batch }) {
  return {
    // Runs before the password is checked, so waiting costs almost nothing.
    async wait(ip, login, place) {
      const now = Date.now();
      const row = await sql(
        "SELECT login,until FROM strikes WHERE ip=? AND place=? AND login IN (?,'') AND until>? ORDER BY until DESC LIMIT 1",
      ).get(ip, place, login, now);
      if (!row) return;
      await sql(
        "UPDATE strikes SET blocked=blocked+1 WHERE ip=? AND place=? AND login=?",
      ).run(ip, place, row.login);
      throw Object.assign(
        Error("Muitas tentativas, espere " + spoken(row.until - now)),
        { status: 429 },
      );
    },
    async fail(ip, login, place, device) {
      const now = Date.now();
      const strike = (who, limit) => [
        [
          `INSERT INTO strikes(ip,login,place,device,tries,blocked,streak,first,last,until) VALUES(?,?,?,?,1,0,1,?5,?5,0)
           ON CONFLICT(ip,login,place) DO UPDATE SET tries=tries+1,device=excluded.device,last=excluded.last,
           streak=CASE WHEN last<excluded.last-${HOUR} THEN 1 ELSE streak+1 END`,
          ip,
          who,
          place,
          device,
          now,
        ],
        [
          `UPDATE strikes SET until=?4+min(${LONGEST},${FIRST}<<min(streak-?5,5)) WHERE ip=?1 AND login=?2 AND place=?3 AND streak>=?5`,
          ip,
          who,
          place,
          now,
          limit,
        ],
      ];
      await batch([
        ["DELETE FROM strikes WHERE last<?", now - 30 * 24 * HOUR],
        ...strike(login, limits.account),
        ...strike("", limits.network),
      ]);
    },
    // The network keeps its count, or one good account would reset it.
    clear: (ip, login, place) =>
      sql(
        "UPDATE strikes SET streak=0,until=0 WHERE ip=? AND login=? AND place=? AND streak>0",
      ).run(ip, login, place),
  };
}
