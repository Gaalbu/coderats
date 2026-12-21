import { day } from "./dates.js";
import { checkName } from "./moderation.js";
import { guard, network } from "./guard.js";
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
  "id,login,name,room,rating,ratingFrom,ratingAt,handle,titleBadge,tour,verified,challenge,expiresAt,atHandle,atVerified,atChallenge,atExpires,avatar,photoKey,reminder,beeUser,csesUser";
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
const text = (pass) =>
  check(
    typeof pass === "string" && pass && pass.length <= 128,
    "Digite a senha, com até 128 caracteres",
  );
// Only for new passwords: accounts from before this rule still sign in.
const strong = (pass) =>
  check(
    pass.length >= 6 && /\p{Lu}/u.test(pass) && /[^\p{L}\p{N}\s]/u.test(pass),
    "A senha precisa de 6 ou mais caracteres, com uma maiúscula e um símbolo",
  );
export async function matches(pass, secret) {
  const [salt, expected] = secret?.split(":") || [];
  // Unknown accounts take the same time as known ones.
  const hash = await passwordHash(pass, salt || token());
  return (
    expected?.length === 128 && timingSafeEqual(hash, Buffer.from(expected, "hex"))
  );
}
const seal = async (pass, salt = token()) =>
  salt + ":" + (await passwordHash(pass, salt)).toString("hex");
export function accounts(db, secure = false) {
  const { sql } = db,
    watch = guard(db);
  // The current session stays open and all the others are closed, so changing
  // the password also takes out whoever was using the old one.
  async function changePassword(user, b, ip, device, session) {
    await watch.wait(ip, user.login, "app");
    await throttle(
      db,
      "senha:" + user.id,
      5,
      "Muitas tentativas, espere um minuto",
    );
    text(b.current);
    text(b.password);
    strong(b.password);
    check(b.password !== b.current, "Escolha uma senha diferente da atual");
    const { secret } = await sql("SELECT secret FROM users WHERE id=?").get(
      user.id,
    );
    if (!(await matches(b.current, secret))) {
      await watch.fail(ip, user.login, "app", device);
      check(false, "A senha atual não confere");
    }
    const next = await seal(b.password);
    const [saved] = await db.batch([
      ["UPDATE users SET secret=? WHERE id=? AND secret=?", next, user.id, secret],
      ["DELETE FROM sessions WHERE id=? AND hash<>?", user.id, session],
      ["DELETE FROM admin_sessions WHERE id=?", user.id],
    ]);
    check(saved.changes, "A senha já tinha mudado, entre de novo");
  }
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
      const now = Date.now(),
        ip = network(address(req)),
        device = deviceName(req.headers["user-agent"]);
      const login = String(b.login || "")
          .trim()
          .toLowerCase(),
        pass = b.password;
      if (path === "login") await watch.wait(ip, login.slice(0, 24), "app");
      await throttle(
        db,
        digest(ip),
        15,
        "Muitas tentativas, espere um minuto",
      );
      check(
        /^[a-z0-9_]{3,24}$/.test(login),
        "Usuário de 3 a 24 caracteres: letras sem acento, números ou _",
      );
      text(pass);
      if (path === "register") strong(pass);
      const row = await sql(
        "SELECT id,secret,suspended FROM users WHERE login=?",
      ).get(login);
      let id = row?.id;
      if (path === "register") {
        const name = String(b.name || login).trim();
        check(name && name.length <= 24, "Digite um nome de até 24 caracteres");
        checkName(name);
        checkName(login);
        id = token();
        const created = await sql(
          "INSERT OR IGNORE INTO users(id,name,rating,handle,login,secret,joined,tour) VALUES(?,?,800,?,?,?,?,1)",
        ).run(id, name, "", login, await seal(pass), day());
        // A trigger in the database may be holding new accounts back.
        check(
          created.changes || row,
          "O ACaí tá em beta fechado, por enquanto só pra quem foi convidado",
          403,
        );
        check(created.changes, "Esse usuário já existe");
      } else {
        if (!(await matches(pass, row?.secret))) {
          await watch.fail(ip, login, "app", device);
          check(false, "Usuário ou senha não conferem", 401);
        }
        await watch.clear(ip, login, "app");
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
          device,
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
    if (user && path === "password")
      await changePassword(
        user,
        b,
        network(address(req)),
        deviceName(req.headers["user-agent"]),
        hash,
      );
    return user;
  };
}
