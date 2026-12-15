import { titles, weekly } from "./training.js";
import { checkName, picture } from "./moderation.js";
import { check, token } from "./accounts.js";
import { day, habit } from "./dates.js";
// Own photo first, then the Codeforces one. Empty means the rat.
const avatarUrl =
  "CASE WHEN photoKey IS NOT NULL THEN '/api/avatar/'||login||'?v='||photoKey ELSE avatar END";
export function social(db) {
  const sql = (q) => db.prepare(q);
  const users = () =>
    sql(
      `SELECT id,login,name,handle,${avatarUrl} AS avatar,rating,room,titleBadge FROM users WHERE login IS NOT NULL`,
    ).all();
  db.exec(`CREATE TABLE IF NOT EXISTS invites(key TEXT PRIMARY KEY,sender TEXT,room TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS teams(code TEXT PRIMARY KEY,owner TEXT,name TEXT,badge BLOB);
 INSERT OR IGNORE INTO teams(code,owner,name) SELECT room,min(id),'Equipe de '||min(name) FROM users WHERE room IS NOT NULL AND login IS NOT NULL GROUP BY room;`);
  async function team(user, b) {
    let badge;
    if ((b.create || b.edit) && b.badge) badge = await picture(b.badge, 192);
    const { id } = user,
      { room } = sql("SELECT room FROM users WHERE id=?").get(id);
    const name = String(b.name ?? "Equipe de " + user.name).trim();
    check(name && name.length <= 40, "Digite um nome de até 40 caracteres");
    if (b.create || b.edit) checkName(name);
    if (b.kick || b.transfer) {
      check(
        sql("SELECT 1 FROM teams WHERE code=? AND owner=?").get(room, id),
        "Só quem lidera a equipe pode fazer isso",
        403,
      );
      const other = sql(
        "SELECT id FROM users WHERE login=? AND room=? AND id<>?",
      ).get(String(b.kick || b.transfer), room, id);
      check(other, "Essa pessoa não está mais na equipe");
      if (b.transfer) {
        sql("UPDATE teams SET owner=? WHERE code=?").run(other.id, room);
        return;
      }
      // A new code keeps the removed person from walking back in.
      const fresh = token().slice(0, 8).toUpperCase();
      db.exec("BEGIN");
      try {
        sql("UPDATE users SET room=NULL WHERE id=?").run(other.id);
        sql("UPDATE users SET room=? WHERE room=?").run(fresh, room);
        sql("UPDATE teams SET code=? WHERE code=?").run(fresh, room);
        sql("DELETE FROM invites WHERE room=?").run(room);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      return;
    }
    if (b.edit) {
      check(
        sql(
          "UPDATE teams SET name=?,badge=CASE WHEN ? THEN NULL ELSE coalesce(?,badge) END WHERE code=? AND owner=?",
        ).run(name, b.remove ? 1 : 0, badge || null, room, id).changes,
        "Só quem lidera a equipe pode fazer isso",
        403,
      );
      return;
    }
    if (b.leave) {
      sql("UPDATE users SET room=NULL WHERE id=?").run(id);
      sql("DELETE FROM invites WHERE sender=? AND room=?").run(id, room);
      const next = sql(
        "SELECT id FROM users WHERE room=? AND login IS NOT NULL ORDER BY rowid LIMIT 1",
      ).get(room);
      if (next)
        sql("UPDATE teams SET owner=? WHERE code=? AND owner=?").run(
          next.id,
          room,
          id,
        );
      else sql("DELETE FROM teams WHERE code=?").run(room);
      return;
    }
    const code = b.create
      ? token().slice(0, 8).toUpperCase()
      : String(b.code || "")
          .trim()
          .toUpperCase();
    const n = sql(
      "SELECT count(*) AS n FROM users WHERE room=? AND login IS NOT NULL",
    ).get(code).n;
    check(!room, "Saia da equipe atual primeiro");
    check(b.create ? !n : n > 0, "Não achei essa equipe, confira o código");
    check(n < 3, "Essa equipe já tem 3 pessoas");
    if (b.create)
      sql("INSERT INTO teams VALUES(?,?,?,?)").run(
        code,
        id,
        name,
        badge || null,
      );
    sql("UPDATE users SET room=? WHERE id=?").run(code, id);
  }
  function friend(user, b) {
    const other = sql("SELECT id FROM users WHERE login=?").get(
      String(b.login),
    )?.id;
    const id = user.id;
    check(other && id !== other, "Usuário inválido");
    const rel = sql(
      "SELECT * FROM friends WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",
    ).get(id, other, other, id);
    if (b.action === "request") {
      check(!rel, "Esse pedido já foi feito");
      sql("INSERT INTO friends(sender,recipient) VALUES(?,?)").run(id, other);
    } else if (b.action === "accept") {
      check(rel?.recipient === id, "Pedido não encontrado");
      sql("UPDATE friends SET accepted=1 WHERE sender=? AND recipient=?").run(
        other,
        id,
      );
    } else if (b.action === "remove" && rel)
      sql("DELETE FROM friends WHERE sender=? AND recipient=?").run(
        rel.sender,
        rel.recipient,
      );
    else check(false, "Ação inválida");
  }
  function history(id) {
    return sql(
      "SELECT rowid AS n,date,title,category,tags,source,level,url,recordedOn,credited,submittedAt,submission,verifiedBy,photo IS NOT NULL AS hasPhoto,attempt,method,reviewOn FROM logs WHERE id=? ORDER BY rowid DESC",
    )
      .all(id)
      .map((l) => ({ ...l, tags: JSON.parse(l.tags) }));
  }
  function summary(user, local, params) {
    const today = day(),
      month = today.slice(0, 7);
    const from = params?.get("from") || month + "-01",
      to = params?.get("to") || today;
    const teams = new Map(
      sql(
        "SELECT rowid AS num,code,owner,name,badge IS NOT NULL AS image FROM teams",
      )
        .all()
        .map((t) => [t.code, t]),
    );
    const relations = new Map(
      sql("SELECT * FROM friends WHERE sender=? OR recipient=?")
        .all(user.id, user.id)
        .map((r) => [
          r.sender === user.id ? r.recipient : r.sender,
          r.accepted ? "friends" : r.sender === user.id ? "sent" : "received",
        ]),
    );
    const board = users()
      .map(({ id, room, ...info }) => {
        const logs = sql(
          "SELECT date,category FROM logs WHERE id=? AND credited=1",
        ).all(id);
        const monthly = logs.filter((l) => l.date >= from && l.date <= to);
        const counts = new Map();
        for (const l of logs)
          counts.set(l.category, (counts.get(l.category) || 0) + 1);
        const categories = [...counts].sort(
          (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt"),
        );
        return {
          ...info,
          daysActive: new Set(logs.map((l) => l.date)).size,
          team: teams.get(room)?.name,
          teamId: teams.get(room)?.num,
          badge: !!teams.get(room)?.image,
          captain: teams.get(room)?.owner === id,
          me: id === user.id,
          teammate: !!room && room === user.room,
          relation: relations.get(id),
          streak: habit(
            logs.map((l) => l.date),
            today,
          ).count,
          categories,
          all: logs.length,
          days: new Set(monthly.map((l) => l.date)).size,
          total: monthly.length,
        };
      })
      .sort(
        (a, b) =>
          b.days - a.days ||
          b.total - a.total ||
          a.name.localeCompare(b.name, "pt"),
      );
    const { name, rating, handle, room: group, login, admin } = user;
    const logs = history(user.id);
    const me = board.find((a) => a.me);
    const week = weekly(logs, today);
    const weekBoard = sql(
      "SELECT login,COUNT(DISTINCT logs.date) AS d,COUNT(logs.date) AS n FROM users LEFT JOIN logs ON users.id=logs.id AND credited=1 AND date>=? AND date<=? WHERE login IS NOT NULL GROUP BY users.id ORDER BY d DESC,n DESC,name",
    ).all(week.start, today);
    week.rank = weekBoard.findIndex((a) => a.login === user.login) + 1;
    return {
      week,
      titles: titles(me),
      practice: sql(
        "SELECT title,category,url,last,tries FROM practice WHERE id=? ORDER BY rowid DESC",
      ).all(user.id),
      verified: !!user.verified && user.verified === handle,
      habit: habit(
        logs.filter((l) => l.credited).map((l) => l.date),
        today,
      ),
      name,
      rating,
      handle,
      group,
      login,
      avatar: me.avatar,
      cfPhoto: user.avatar,
      picture: user.photoKey ? "own" : user.avatar ? "cf" : "rat",
      admin: !!admin,
      tour: user.tour,
      canClaim: local && !sql("SELECT 1 FROM users WHERE admin=1").get(),
      logs,
      board,
      today,
    };
  }
  async function invite(user, b) {
    const now = Date.now();
    sql("DELETE FROM invites WHERE expires<?").run(now);
    if (b.make) {
      const room = b.make === "team" ? user.room : null;
      check(b.make === "friend" || room, "Entre em uma equipe primeiro");
      if (room)
        check(
          sql(
            "SELECT count(*) AS n FROM users WHERE room=? AND login IS NOT NULL",
          ).get(room).n < 3,
          "O trio já está completo",
        );
      const key = token();
      sql("INSERT INTO invites VALUES(?,?,?,?)").run(
        key,
        user.id,
        room,
        now + 7 * 86400000,
      );
      return { key };
    }
    const invitation = sql(
      "SELECT invites.*,login FROM invites JOIN users ON users.id=sender WHERE key=? AND (invites.room IS NULL OR invites.room=users.room)",
    ).get(String(b.key));
    check(invitation, "Esse convite expirou ou não vale mais");
    const { login, sender, room } = invitation;
    check(sender !== user.id, "Esse convite é seu, mande pra alguém!");
    if (!b.accept) return { login, team: !!room };
    if (room) await team(user, { code: room });
    else {
      const exists = sql(
        "SELECT * FROM friends WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",
      ).get(sender, user.id, user.id, sender);
      if (exists)
        sql("UPDATE friends SET accepted=1 WHERE sender=? AND recipient=?").run(
          exists.sender,
          exists.recipient,
        );
      else sql("INSERT INTO friends VALUES(?,?,1)").run(sender, user.id);
    }
    return { accepted: true };
  }
  return { team, friend, summary, invite };
}
