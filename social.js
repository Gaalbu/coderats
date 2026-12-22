import { titles, feats, places, weekly } from "./training.js";
import { checkName, picture } from "./moderation.js";
import { check, token } from "./accounts.js";
import { flame, habit, playerDay } from "./dates.js";
// Own photo first, then the Codeforces one. Empty means the rat.
const avatarUrl =
  "CASE WHEN photoKey IS NOT NULL THEN '/api/avatar/'||login||'?v='||photoKey ELSE avatar END";
// The ranking reads everyone's solutions on every request. The photos sit in the
// middle of each row, so this only runs on the columns and the order of the
// index credited_logs, which has no photos.
export const everyone =
  "SELECT id,date,category,xp FROM logs WHERE credited=1 ORDER BY id,date";
export function social(db) {
  const { sql } = db;
  async function team(user, b) {
    let badge;
    if ((b.create || b.edit) && b.badge) badge = await picture(b.badge, 192);
    const { id } = user,
      { room } = await sql("SELECT room FROM users WHERE id=?").get(id);
    const name = String(b.name ?? "Equipe de " + user.name).trim();
    check(name && name.length <= 40, "Digite um nome de até 40 caracteres");
    if (b.create || b.edit) checkName(name);
    if (b.kick || b.transfer) {
      check(
        await sql("SELECT 1 FROM teams WHERE code=? AND owner=?").get(room, id),
        "Só quem lidera a equipe pode fazer isso",
        403,
      );
      const other = await sql(
        "SELECT id FROM users WHERE login=? AND room=? AND id<>?",
      ).get(String(b.kick || b.transfer), room, id);
      check(other, "Essa pessoa não está mais na equipe");
      if (b.transfer) {
        await sql("UPDATE teams SET owner=? WHERE code=? AND owner=?").run(
          other.id,
          room,
          id,
        );
        return;
      }
      // A new code keeps the removed person from walking back in.
      const fresh = token().slice(0, 8).toUpperCase();
      await db.batch([
        ["UPDATE users SET room=NULL WHERE id=? AND room=?", other.id, room],
        ["UPDATE users SET room=? WHERE room=?", fresh, room],
        ["UPDATE teams SET code=? WHERE code=?", fresh, room],
        ["DELETE FROM invites WHERE room=?", room],
      ]);
      return;
    }
    if (b.edit) {
      const saved = await sql(
        "UPDATE teams SET name=?,badge=CASE WHEN ? THEN NULL ELSE coalesce(?,badge) END WHERE code=? AND owner=?",
      ).run(name, b.remove ? 1 : 0, badge || null, room, id);
      check(saved.changes, "Só quem lidera a equipe pode fazer isso", 403);
      return;
    }
    if (b.leave) {
      await db.batch([
        ["UPDATE users SET room=NULL WHERE id=?", id],
        ["DELETE FROM invites WHERE sender=? AND room=?", id, room],
        [
          "DELETE FROM teams WHERE code=? AND NOT EXISTS(SELECT 1 FROM users WHERE room=teams.code AND login IS NOT NULL)",
          room,
        ],
        [
          "UPDATE teams SET owner=(SELECT id FROM users WHERE room=teams.code AND login IS NOT NULL ORDER BY rowid LIMIT 1) WHERE code=? AND owner=?",
          room,
          id,
        ],
      ]);
      return;
    }
    check(!room, "Saia da equipe atual primeiro");
    if (b.create) {
      const code = token().slice(0, 8).toUpperCase();
      await db.batch([
        ["INSERT INTO teams VALUES(?,?,?,?)", code, id, name, badge || null],
        ["UPDATE users SET room=? WHERE id=?", code, id],
      ]);
      return;
    }
    const code = String(b.code || "")
      .trim()
      .toUpperCase();
    const { n } = await sql(
      "SELECT count(*) AS n FROM users WHERE room=? AND login IS NOT NULL",
    ).get(code);
    check(n > 0, "Não achei essa equipe, confira o código");
    // Counted again while saving, in case two people take the last seat.
    const joined = await sql(
      "UPDATE users SET room=?1 WHERE id=?2 AND room IS NULL AND (SELECT count(*) FROM users WHERE room=?1 AND login IS NOT NULL) BETWEEN 1 AND 2",
    ).run(code, id);
    check(joined.changes, "Essa equipe já tem 3 pessoas");
  }
  const relation =
    "SELECT * FROM friends WHERE (sender=?1 AND recipient=?2) OR (sender=?2 AND recipient=?1)";
  async function friend(user, b) {
    const other = (
      await sql("SELECT id FROM users WHERE login=?").get(String(b.login))
    )?.id;
    const id = user.id;
    check(other && id !== other, "Usuário inválido");
    const rel = await sql(relation).get(id, other);
    if (b.action === "request") {
      const sent = await sql(
        `INSERT INTO friends(sender,recipient) SELECT ?1,?2 WHERE NOT EXISTS(${relation})`,
      ).run(id, other);
      check(sent.changes, "Esse pedido já foi feito");
    } else if (b.action === "accept") {
      check(rel?.recipient === id, "Pedido não encontrado");
      await sql(
        "UPDATE friends SET accepted=1 WHERE sender=? AND recipient=?",
      ).run(other, id);
    } else if (b.action === "remove" && rel)
      await sql("DELETE FROM friends WHERE sender=? AND recipient=?").run(
        rel.sender,
        rel.recipient,
      );
    else check(false, "Ação inválida");
  }
  async function summary(user, params) {
    const [people, squads, links, entries, solved, practice] = (
      await db.read([
        [
          `SELECT id,login,name,handle,atHandle,${avatarUrl} AS avatar,rating,room,titleBadge FROM users WHERE login IS NOT NULL`,
        ],
        [
          "SELECT rowid AS num,code,owner,name,length(badge) AS image FROM teams",
        ],
        ["SELECT * FROM friends WHERE sender=?1 OR recipient=?1", user.id],
        [
          "SELECT rowid AS n,xp,date,title,category,tags,source,level,url,recordedOn,credited,submittedAt,submission,verifiedBy,beeRun,beeReview,photo IS NOT NULL AS hasPhoto,attempt,method,reviewOn,feel FROM logs WHERE id=? ORDER BY rowid DESC",
          user.id,
        ],
        [everyone],
        [
          "SELECT title,category,url,last,tries FROM practice WHERE id=? ORDER BY rowid DESC",
          user.id,
        ],
      ])
    ).map((r) => r.rows);
    const teams = new Map(squads.map((t) => [t.code, t]));
    const relations = new Map(
      links.map((r) => [
        r.sender === user.id ? r.recipient : r.sender,
        r.accepted ? "friends" : r.sender === user.id ? "sent" : "received",
      ]),
    );
    const byUser = Map.groupBy(solved, (l) => l.id);
    // Between midnight and 4 am each person may be in a different day.
    const dayFor = (id) => {
      const dates = new Set((byUser.get(id) || []).map((l) => l.date));
      return playerDay((d) => dates.has(d));
    };
    const today = dayFor(user.id);
    const from = params?.get("from") || today.slice(0, 7) + "-01",
      to = params?.get("to") || today;
    const board = people
      .map(({ id, room, ...info }) => {
        const logs = byUser.get(id) || [];
        const monthly = logs.filter((l) => l.date >= from && l.date <= to);
        const counts = new Map();
        for (const l of logs)
          counts.set(l.category, (counts.get(l.category) || 0) + 1);
        const categories = [...counts].sort(
          (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt"),
        );
        const theirs = dayFor(id),
          h = habit(
            logs.map((l) => l.date),
            theirs,
          );
        return {
          ...info,
          flame: flame(
            h,
            logs.some((l) => l.date === theirs),
            theirs,
          ),
          daysActive: new Set(logs.map((l) => l.date)).size,
          team: teams.get(room)?.name,
          teamId: teams.get(room)?.num,
          // Goes in the address of the picture, which changes with it.
          badge: teams.get(room)?.image || 0,
          captain: teams.get(room)?.owner === id,
          me: id === user.id,
          teammate: !!room && room === user.room,
          relation: relations.get(id),
          streak: h.count,
          categories,
          all: logs.length,
          xp: logs.reduce((n, l) => n + l.xp, 0),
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
    const { name, rating, handle, room: group, login } = user;
    const logs = entries.map((l) => ({ ...l, tags: JSON.parse(l.tags) }));
    const me = board.find((a) => a.me);
    const week = weekly(logs, today);
    const mine = habit(
      logs.filter((l) => l.credited).map((l) => l.date),
      today,
    );
    const weekBoard = people
      .map(({ id, login, name }) => {
        const done = (byUser.get(id) || []).filter(
          (l) => l.date >= week.start && l.date <= today,
        );
        return {
          login,
          name,
          days: new Set(done.map((l) => l.date)).size,
          total: done.length,
        };
      })
      .sort(
        (a, b) =>
          b.days - a.days ||
          b.total - a.total ||
          a.name.localeCompare(b.name, "pt"),
      );
    week.rank =
      places(weekBoard)[weekBoard.findIndex((a) => a.login === user.login)];
    return {
      week,
      titles: titles({ ...me, ...feats(logs, mine.best) }),
      practice,
      verified: !!user.verified && user.verified === handle,
      atHandle: user.atHandle || "",
      atVerified: !!user.atVerified && user.atVerified === user.atHandle,
      csesUser: user.csesUser || "",
      habit: mine,
      name,
      rating,
      ratingFrom: user.ratingFrom || (handle ? "cf" : "own"),
      handle,
      group,
      login,
      avatar: me.avatar,
      cfPhoto: user.avatar,
      picture: user.photoKey ? "own" : user.avatar ? "cf" : "rat",
      tour: user.tour,
      reminder: user.reminder || "",
      logs,
      board,
      today,
    };
  }
  async function invite(user, b) {
    const now = Date.now();
    await sql("DELETE FROM invites WHERE expires<?").run(now);
    if (b.make) {
      const room = b.make === "team" ? user.room : null;
      check(b.make === "friend" || room, "Entre em uma equipe primeiro");
      if (room)
        check(
          (
            await sql(
              "SELECT count(*) AS n FROM users WHERE room=? AND login IS NOT NULL",
            ).get(room)
          ).n < 3,
          "O trio já está completo",
        );
      const key = token();
      await sql("INSERT INTO invites VALUES(?,?,?,?)").run(
        key,
        user.id,
        room,
        now + 7 * 86400000,
      );
      return { key };
    }
    const invitation = await sql(
      "SELECT invites.*,login FROM invites JOIN users ON users.id=sender WHERE key=? AND (invites.room IS NULL OR invites.room=users.room)",
    ).get(String(b.key));
    check(invitation, "Esse convite expirou ou não vale mais");
    const { login, sender, room } = invitation;
    check(sender !== user.id, "Esse convite é seu, mande pra alguém!");
    if (!b.accept) return { login, team: !!room };
    if (room) await team(user, { code: room });
    else {
      const exists = await sql(relation).get(sender, user.id);
      if (exists)
        await sql(
          "UPDATE friends SET accepted=1 WHERE sender=? AND recipient=?",
        ).run(exists.sender, exists.recipient);
      else
        await sql("INSERT OR IGNORE INTO friends VALUES(?,?,1)").run(
          sender,
          user.id,
        );
    }
    return { accepted: true };
  }
  return { team, friend, summary, invite };
}
