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
export function accounts(db) {
  const sql = (q) => db.prepare(q);
  const fields = {
    users: {
      titleBadge: "TEXT",
      tour: "INTEGER DEFAULT 0",
      login: "TEXT",
      joined: "TEXT",
      verified: "TEXT",
      challenge: "TEXT",
      expiresAt: "INTEGER",
      secret: "TEXT",
      avatar: "TEXT DEFAULT ''",
      photo: "BLOB",
      photoKey: "TEXT",
      admin: "INTEGER DEFAULT 0",
    },
    logs: {
      method: "TEXT",
      reviewOn: "TEXT",
      recordedOn: "TEXT",
      submittedAt: "INTEGER",
      submission: "INTEGER",
      credited: "INTEGER NOT NULL DEFAULT 1",
      verifiedBy: "TEXT",
      attempt: "TEXT",
      category: "TEXT DEFAULT 'Outros'",
      tags: "TEXT DEFAULT '[]'",
      url: "TEXT DEFAULT ''",
      level: "INTEGER",
      source: "TEXT DEFAULT 'Manual'",
    },
  };
  for (const [table, cols] of Object.entries(fields)) {
    const old = sql("PRAGMA table_info(" + table + ")")
      .all()
      .map((c) => c.name);
    for (const [col, type] of Object.entries(cols))
      if (!old.includes(col))
        db.exec("ALTER TABLE " + table + " ADD COLUMN " + col + " " + type);
  }
  db.exec(`CREATE TABLE IF NOT EXISTS practice(id TEXT,title TEXT,category TEXT,url TEXT,last TEXT,tries INTEGER,PRIMARY KEY(id,title));
 UPDATE logs SET recordedOn=date WHERE recordedOn IS NULL;
 CREATE UNIQUE INDEX IF NOT EXISTS confirmed_profiles ON users(verified COLLATE NOCASE);
 CREATE UNIQUE INDEX IF NOT EXISTS confirmed_submissions ON logs(submission) WHERE verifiedBy IS NOT NULL;
 CREATE UNIQUE INDEX IF NOT EXISTS one_submission ON logs(id,submission);
 CREATE UNIQUE INDEX IF NOT EXISTS log_attempts ON logs(id,attempt);
 CREATE UNIQUE INDEX IF NOT EXISTS logins ON users(login);
 CREATE UNIQUE INDEX IF NOT EXISTS owner ON users(admin) WHERE admin=1;
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,id TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS friends(sender TEXT,recipient TEXT,accepted INTEGER DEFAULT 0,PRIMARY KEY(sender,recipient));`);
  const attempts = new Map();
  return async (req, res, path, b) => {
    const key = req.headers.cookie?.match(/(?:^|; )crsid=([a-f0-9]{48})/)?.[1];
    const cookie = (value, ttl) =>
      res.setHeader(
        "Set-Cookie",
        "crsid=" + value + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" + ttl,
      );
    if (path === "logout") {
      if (key) sql("DELETE FROM sessions WHERE hash=?").run(digest(key));
      cookie("", 0);
      return null;
    }
    if (path === "register" || path === "login") {
      const ip = req.socket.remoteAddress,
        now = Date.now();
      const recent = (attempts.get(ip) || []).filter(
        (time) => now - time < 60000,
      );
      check(recent.length < 15, "Muitas tentativas, espere um minuto", 429);
      attempts.set(ip, [...recent, now]);
      const login = String(b.login || "")
          .trim()
          .toLowerCase(),
        pass = b.password;
      check(
        /^[a-z0-9_]{3,24}$/.test(login),
        "Usuário de 3 a 24 caracteres: letras sem acento, números ou _",
      );
      check(
        typeof pass === "string" && pass.length >= 8 && pass.length <= 128,
        "A senha precisa ter de 8 a 128 caracteres",
      );
      const row = sql("SELECT * FROM users WHERE login=?").get(login);
      const salt = row?.secret.split(":")[0] || token();
      const hash = await derive(pass, salt, 64, {
        N: 32768,
        r: 8,
        p: 3,
        maxmem: 64 * 1024 * 1024,
      });
      let id = row?.id;
      if (path === "register") {
        const name = String(b.name || login).trim();
        check(name && name.length <= 24, "Digite um nome de até 24 caracteres");
        checkName(name);
        checkName(login);
        id = token();
        check(
          sql(
            "INSERT OR IGNORE INTO users(id,name,rating,handle,login,secret,joined,tour) VALUES(?,?,800,?,?,?,?,1)",
          ).run(id, name, "", login, salt + ":" + hash.toString("hex"), day())
            .changes,
          "Esse usuário já existe",
        );
      } else
        check(
          row &&
            timingSafeEqual(hash, Buffer.from(row.secret.split(":")[1], "hex")),
          "Usuário ou senha não conferem",
          401,
        );
      const session = token(),
        ttl = 30 * 86400;
      sql("DELETE FROM sessions WHERE expires<=? OR hash=?").run(
        now,
        digest(key || ""),
      );
      sql("INSERT INTO sessions VALUES(?,?,?)").run(
        digest(session),
        id,
        now + ttl * 1000,
      );
      cookie(session, ttl);
      return sql("SELECT * FROM users WHERE id=?").get(id);
    }
    return (
      key &&
      sql(
        "SELECT users.* FROM users JOIN sessions USING(id) WHERE hash=? AND expires>?",
      ).get(digest(key), Date.now())
    );
  };
}
