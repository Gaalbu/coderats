import { day } from "./dates.js";
import { checkName } from "./moderation.js";
import { scrypt, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export const token = () => randomBytes(24).toString("hex");
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
export async function passwordHash(password, salt) {
  return derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
}
export function deviceName(ua = "") {
  return /android/i.test(ua) ? "Android" : /iphone|ipad/i.test(ua) ? "iOS" : "Computador ou outro";
}
// Columns the app needs on every request. The photo stays out since it is large.
export const profile =
  "id,login,name,room,rating,handle,titleBadge,tour,verified,challenge,expiresAt,avatar,photoKey";
// Counts tries in the database, as cloud instances do not share memory.
export async function throttle(db, who, limit, message) {
  const now = Date.now();
  const results = await db.batch([
    ["DELETE FROM attempts WHERE at<=?", now - 60000],
    ["INSERT INTO attempts VALUES(?,?)", who, now],
    ["SELECT count(*) AS n FROM attempts WHERE who=?", who],
  ]);
  check(results[2].rows[0].n <= limit, message, 429);
}
// Vercel fills this header itself, so players cannot forge it there.
const address = (req) =>
  process.env.VERCEL ? req.headers["x-real-ip"] : req.socket.remoteAddress;
export function accounts(db, secure = false) {
  const { sql } = db;
  return async (req, res, path, b) => {
    const name=secure ? "__Host-acai" : "crsid";
    const key = req.headers.cookie?.split(/;\s*/).find(c=>c.startsWith(name+"="))?.slice(name.length+1);
    const cookie = (value, ttl) =>
      res.setHeader(
        "Set-Cookie",
        name+"=" + value + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" + ttl + (secure ? "; Secure" : ""),
      );
    if (path === "logout") {
      if (key) await sql("DELETE FROM sessions WHERE hash=?").run(digest(key));
      cookie("", 0);
      return null;
    }
    if (path === "register" || path === "login") {
      const now = Date.now();
      await throttle(
        db,
        digest(address(req) || ""),
        15,
        "Muitas tentativas, espere um minuto",
      );
      const login = String(b.login || "")
          .trim()
          .toLowerCase(),
        pass = b.password;
      check(
        /^[a-z0-9_]{3,24}$/.test(login),
        "Usuário de 3 a 24 caracteres: letras sem acento, números ou _",
      );
      check(
        typeof pass === "string" && pass && pass.length <= 128,
        "Digite a senha, com até 128 caracteres",
      );
      // Only new passwords: accounts from before this rule still sign in.
      check(
        path === "login" ||
          (pass.length >= 6 &&
            /\p{Lu}/u.test(pass) &&
            /[^\p{L}\p{N}\s]/u.test(pass)),
        "A senha precisa de 6 ou mais caracteres, com uma maiúscula e um símbolo",
      );
      const row = await sql(
        "SELECT id,secret,suspended FROM users WHERE login=?",
      ).get(login);
      const salt = row?.secret?.split(":")[0] || token();
      const hash = await passwordHash(pass, salt);
      let id = row?.id;
      if (path === "register") {
        const name = String(b.name || login).trim();
        check(name && name.length <= 24, "Digite um nome de até 24 caracteres");
        checkName(name);
        checkName(login);
        id = token();
        const created = await sql(
          "INSERT OR IGNORE INTO users(id,name,rating,handle,login,secret,joined,tour) VALUES(?,?,800,?,?,?,?,1)",
        ).run(id, name, "", login, salt + ":" + hash.toString("hex"), day());
        check(created.changes, "Esse usuário já existe");
      } else {
        check(
          row?.secret &&
            timingSafeEqual(hash, Buffer.from(row.secret.split(":")[1], "hex")),
          "Usuário ou senha não conferem",
          401,
        );
        check(!row.suspended, "Conta suspensa", 403);
      }
      const session = token(),
        ttl = 30 * 86400;
      const results = await db.batch([
        [
          "DELETE FROM sessions WHERE expires<=? OR hash=?",
          now,
          digest(key || ""),
        ],
        [
          "INSERT INTO sessions(hash,id,expires,sid,device,created,seen) VALUES(?,?,?,?,?,?,?)",
          digest(session),
          id,
          now + ttl * 1000,
          token(),
          deviceName(req.headers["user-agent"]),
          now,
          now,
        ],
        [`SELECT ${profile} FROM users WHERE id=?`, id],
      ]);
      cookie(session, ttl);
      return results[2].rows[0];
    }
    if(!key) return;
    const now=Date.now(),hash=digest(key);
    const user = await sql(
      `SELECT ${profile},(SELECT seen FROM sessions WHERE hash=?1) AS seen FROM users WHERE suspended=0 AND id=(SELECT id FROM sessions WHERE hash=?1 AND expires>?2)`,
    ).get(hash, now);
    if (user && (!user.seen || now - user.seen > 60000))
      await sql("UPDATE sessions SET seen=? WHERE hash=?").run(now, hash);
    return user;
  };
}
