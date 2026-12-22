import { day } from "./dates.js";
import { checkName } from "./moderation.js";
import { guard, network } from "./guard.js";
import {
  scrypt,
  randomBytes,
  randomInt,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export const token = () => randomBytes(24).toString("hex");
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
export async function passwordHash(password, salt) {
  return derive(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
}
export function deviceName(ua = "") {
  return /android/i.test(ua)
    ? "Android"
    : /iphone|ipad/i.test(ua)
      ? "iOS"
      : "Computador ou outro";
}
// Columns the app needs on every request. The photo stays out since it is large.
export const profile =
  "id,login,name,room,rating,ratingFrom,ratingAt,handle,titleBadge,tour,verified,challenge,expiresAt,atHandle,atVerified,atChallenge,atExpires,avatar,photoKey,reminder,beeUser,csesUser,(SELECT 1 FROM rescue WHERE rescue.id=users.id AND kind='own') AS rescue";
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
    expected?.length === 128 &&
    timingSafeEqual(hash, Buffer.from(expected, "hex"))
  );
}
const seal = async (pass, salt = token()) =>
  salt + ":" + (await passwordHash(pass, salt)).toString("hex");
// There is no e-mail in the accounts, so a code opens the way to a new
// password, once. The person makes one in advance ("own") and the administrator
// can make another for whoever has none ("admin"), which lasts for a day.
// Letters and numbers that look alike on paper are left out.
const signs = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const stamp = (code) =>
  digest(
    String(code)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, ""),
  );
export function newRescue(id, kind) {
  const sign = () => signs[randomInt(signs.length)];
  const code = Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, sign).join(""),
  ).join("-");
  return {
    code,
    save: [
      "INSERT OR REPLACE INTO rescue(id,kind,hash,until) VALUES(?,?,?,?)",
      id,
      kind,
      stamp(code),
      kind === "admin" ? Date.now() + 86400000 : null,
    ],
  };
}
// `farewell` deletes everything a person has.
export function accounts(db, secure = false, farewell) {
  const { sql } = db,
    watch = guard(db);
  const find = (login) =>
    sql(
      "SELECT id,login,room,secret,suspended,admin FROM users WHERE login=?",
    ).get(login);
  async function refuse(login, from, message, status) {
    await watch.fail(from.ip, login, "app", from.device);
    check(false, message, status);
  }
  // Holding an open phone does not make it yours. Answers with the secret, so
  // whoever changes it knows that it is still the same one.
  async function prove(user, pass, from, wrong) {
    await watch.wait(from.ip, user.login, "app");
    await throttle(
      db,
      "senha:" + user.id,
      5,
      "Muitas tentativas, espere um minuto",
    );
    text(pass);
    const { secret } = await sql("SELECT secret FROM users WHERE id=?").get(
      user.id,
    );
    if (!(await matches(pass, secret)))
      await refuse(user.login, from, wrong, 400);
    return secret;
  }
  // The current session stays open and all the others are closed, so changing
  // the password also takes out whoever was using the old one. A recovery code
  // made with it is over too.
  async function changePassword(user, b, from, session) {
    text(b.password);
    strong(b.password);
    check(b.password !== b.current, "Escolha uma senha diferente da atual");
    const secret = await prove(
      user,
      b.current,
      from,
      "A senha atual não confere",
    );
    const next = await seal(b.password);
    const [saved] = await db.batch([
      [
        "UPDATE users SET secret=? WHERE id=? AND secret=?",
        next,
        user.id,
        secret,
      ],
      ["DELETE FROM sessions WHERE id=? AND hash<>?", user.id, session],
      ["DELETE FROM admin_sessions WHERE id=?", user.id],
      ["DELETE FROM rescue WHERE id=?", user.id],
    ]);
    check(saved.changes, "A senha já tinha mudado, entre de novo");
  }
  async function makeRescue(user, b, from) {
    await prove(user, b.password, from, "A senha não confere");
    const { code, save } = newRescue(user.id, "own");
    await db.batch([save]);
    return code;
  }
  // What works without being signed in. Each one answers with the account that
  // goes in, or with nothing.
  const doors = {
    async register(login, b) {
      text(b.password);
      strong(b.password);
      const taken = await find(login);
      const name = String(b.name || login).trim();
      check(name && name.length <= 24, "Digite um nome de até 24 caracteres");
      checkName(name);
      checkName(login);
      const id = token();
      const created = await sql(
        "INSERT OR IGNORE INTO users(id,name,rating,handle,login,secret,joined,tour) VALUES(?,?,800,?,?,?,?,1)",
      ).run(id, name, "", login, await seal(b.password), day());
      // A trigger in the database may be holding new accounts back.
      check(
        created.changes || taken,
        "O ACaí tá em beta fechado, por enquanto só pra quem foi convidado",
        403,
      );
      check(created.changes, "Esse usuário já existe");
      return id;
    },
    async login(login, b, from) {
      text(b.password);
      const row = await find(login);
      if (!(await matches(b.password, row?.secret)))
        await refuse(login, from, "Usuário ou senha não conferem", 401);
      await watch.clear(from.ip, login, "app");
      check(!row.suspended, "Conta suspensa", 403);
      return row.id;
    },
    // Whoever lost the password comes back with a code and takes out everybody
    // who was using the account.
    async recover(login, b, from) {
      text(b.password);
      strong(b.password);
      const code = stamp(b.code || "");
      const holds =
        "EXISTS(SELECT 1 FROM rescue WHERE rescue.id=users.id AND hash=? AND (until IS NULL OR until>?))";
      const wrong = "Usuário ou código não conferem";
      const row = await sql(
        `SELECT id,suspended FROM users WHERE login=? AND ${holds}`,
      ).get(login, code, Date.now());
      if (!row) await refuse(login, from, wrong, 401);
      check(!row.suspended, "Conta suspensa", 403);
      const next = await seal(b.password);
      const [saved] = await db.batch([
        [
          `UPDATE users SET secret=? WHERE id=? AND ${holds}`,
          next,
          row.id,
          code,
          Date.now(),
        ],
        ["DELETE FROM rescue WHERE id=?", row.id],
        ["DELETE FROM sessions WHERE id=?", row.id],
        ["DELETE FROM admin_sessions WHERE id=?", row.id],
      ]);
      // Sent twice at once, it works only once.
      check(saved.changes, wrong, 401);
      await watch.clear(from.ip, login, "app");
      return row.id;
    },
    // Also from outside the app and for a suspended account.
    async erase(login, b, from) {
      text(b.password);
      const row = await find(login);
      if (!(await matches(b.password, row?.secret)))
        await refuse(login, from, "Usuário ou senha não conferem", 403);
      check(!row.admin, "A conta do administrador não sai por aqui");
      await farewell(row);
    },
  };
  return async (req, res, path, b) => {
    const name = secure ? "__Host-acai" : "crsid";
    const key = req.headers.cookie
      ?.split(/;\s*/)
      .find((c) => c.startsWith(name + "="))
      ?.slice(name.length + 1);
    const cookie = (value, ttl) =>
      res.setHeader(
        "Set-Cookie",
        name +
          "=" +
          value +
          "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
          ttl +
          (secure ? "; Secure" : ""),
      );
    const from = {
      ip: network(address(req)),
      device: deviceName(req.headers["user-agent"]),
    };
    if (path === "logout") {
      if (key) await sql("DELETE FROM sessions WHERE hash=?").run(digest(key));
      cookie("", 0);
      return null;
    }
    if (Object.hasOwn(doors, path)) {
      const login = String(b.login || "")
        .trim()
        .toLowerCase();
      if (path !== "register")
        await watch.wait(from.ip, login.slice(0, 24), "app");
      await throttle(
        db,
        digest(from.ip),
        15,
        "Muitas tentativas, espere um minuto",
      );
      check(
        /^[a-z0-9_]{3,24}$/.test(login),
        "Usuário de 3 a 24 caracteres: letras sem acento, números ou _",
      );
      const id = await doors[path](login, b, from);
      if (!id) return null;
      const now = Date.now(),
        session = token(),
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
          from.device,
          now,
          now,
        ],
        [`SELECT ${profile} FROM users WHERE id=?`, id],
      ]);
      cookie(session, ttl);
      return results[2].rows[0];
    }
    if (!key) return;
    const now = Date.now(),
      hash = digest(key);
    const user = await sql(
      `SELECT ${profile},(SELECT seen FROM sessions WHERE hash=?1) AS seen FROM users WHERE suspended=0 AND id=(SELECT id FROM sessions WHERE hash=?1 AND expires>?2)`,
    ).get(hash, now);
    if (user && (!user.seen || now - user.seen > 60000))
      await sql("UPDATE sessions SET seen=? WHERE hash=?").run(now, hash);
    if (user && path === "password") await changePassword(user, b, from, hash);
    if (user && path === "rescue") user.code = await makeRescue(user, b, from);
    return user;
  };
}
