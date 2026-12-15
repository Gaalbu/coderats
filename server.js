import { methods } from "./training.js";
import { shift } from "./dates.js";
import { codeforces, credit } from "./codeforces.js";
import { networkInterfaces } from "node:os";
import { reports } from "./reports.js";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { day } from "./dates.js";
import { accounts, check, digest } from "./accounts.js";
import { social } from "./social.js";
import { checkName, picture } from "./moderation.js";
import { reminder } from "./reminder.js";
import { problemIndex, handleOf, categories, tags } from "./classify.js";
const db = new DatabaseSync(process.env.DB || "treino.sqlite");
db.exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT,room TEXT,rating INTEGER,handle TEXT);
CREATE TABLE IF NOT EXISTS logs(id TEXT,date TEXT,title TEXT,photo BLOB,hash TEXT, UNIQUE(id,title), UNIQUE(id,hash));`);
const sql = (q) => db.prepare(q),
  authenticate = accounts(db),
  network = social(db),
  stats = reports(db);
const judge = codeforces(db, cf);
const port = Number(process.env.PORT || 4173);
let catalog = [],
  expires = 0,
  lookup = problemIndex(),
  loading;
async function cf(path) {
  const r = await fetch("https://codeforces.com/api/" + path, {
    signal: AbortSignal.timeout(9000),
  });
  check(
    r.ok || r.status === 400,
    "O Codeforces caiu, tente de novo daqui a pouco",
  );
  const data = await r.json();
  check(
    data.status === "OK",
    "Não achei esse perfil no Codeforces, confira e tente de novo",
  );
  return data.result;
}
async function refresh() {
  if (Date.now() < expires) return;
  if (!loading)
    loading = cf("problemset.problems")
      .then(({ problems }) => {
        const all = problems
          .filter((p) => p.contestId)
          .map((p) => {
            const labels = tags(p.tags);
            return [
              p.name,
              p.rating || 0,
              p.contestId,
              p.index,
              labels[0] || "Outros",
              labels,
            ];
          });
        lookup = problemIndex(all);
        catalog = all;
        expires = Date.now() + 3600000;
      })
      .finally(() => {
        loading = null;
      });
  return loading;
}
async function saveProfile(user, b) {
  const { id } = user;
  const name = String(b.name || "").trim();
  check(name && name.length <= 24, "Digite um nome de até 24 caracteres");
  checkName(name);
  let rating = Number(b.rating),
    handle = handleOf(b.handle),
    avatar = "";
  if (handle) {
    // Codeforces being down should not block changing a name or photo.
    const same = handle.toLowerCase() === user.handle.toLowerCase();
    const [a] = await cf(
      "user.info?handles=" + encodeURIComponent(handle),
    ).catch((e) => {
      if (!same || b.picture === "cf") throw e;
      return [{ handle: user.handle, titlePhoto: user.avatar }];
    });
    handle = a.handle;
    rating = a.rating ?? rating;
    if (
      b.picture !== "rat" &&
      /^https:\/\/userpic\.codeforces\.(org|com)\//.test(a.titlePhoto) &&
      !a.titlePhoto.includes("no-title")
    )
      avatar = a.titlePhoto;
  }
  check(
    Number.isInteger(rating) && rating >= 0 && rating <= 5000,
    "O rating vai de 0 a 5000",
  );
  let { photo, photoKey } = user;
  if (b.picture !== "own") photo = photoKey = null;
  else if (b.photo) {
    photo = await picture(b.photo, 320);
    photoKey = digest(photo).slice(0, 12);
  } else check(photoKey, "Escolha uma foto");
  sql(
    "UPDATE users SET name=?,rating=?,handle=?,avatar=?,photo=?,photoKey=?, verified=CASE WHEN handle=? THEN verified END, challenge=CASE WHEN handle=? THEN challenge END WHERE id=?",
  ).run(name, rating, handle, avatar, photo, photoKey, handle, handle, id);
}
async function saveLog(user, b) {
  const { id } = user;
  const input = String(b.title || "")
    .trim()
    .replace(/\s+/g, " ");
  check(input && input.length <= 220, "Faltou dizer qual problema");
  const attempt = /^[a-f0-9]{32}$/.test(b.attempt) ? b.attempt : null;
  if (
    attempt &&
    sql("SELECT 1 FROM logs WHERE id=? AND attempt=?").get(id, attempt)
  )
    return;
  const photo = b.photo ? await picture(b.photo) : null;
  check(photo || user.verified, "Faltou a foto");
  if (!lookup(input) && Date.now() > expires) await refresh().catch(() => {});
  let q = lookup(input),
    accepted;
  if (b.submission || (q?.s === "Codeforces" && user.handle)) {
    const recent = await judge.recent(user.handle);
    accepted = b.submission
      ? recent.find((a) => a.id === Number(b.submission))
      : recent.find((a) => a.code === q.id);
    if (b.submission) {
      check(
        accepted && (!q || (q.s === "Codeforces" && q.id === accepted.code)),
        "Não achei esse AC, escolha de novo",
      );
      const [, contest, index] =
        accepted.code.match(/^(\d+)([A-Za-z].*)$/) || [];
      check(contest, "Problema inválido");
      q = lookup(accepted.code) || {
        title: "Codeforces " + accepted.code + " · " + accepted.name,
        s: "Codeforces",
        r: accepted.rating,
        url:
          "https://codeforces.com/problemset/problem/" + contest + "/" + index,
      };
    }
  }
  const current = sql("SELECT handle,verified FROM users WHERE id=?").get(id);
  check(
    current.handle === user.handle,
    "Seu perfil mudou, abra o registro de novo",
  );
  const now = day(),
    { date, credited, verifiedBy } = credit(current, accepted, now, photo);
  const category = b.category || q?.tag;
  check(categories.includes(category), "Escolha a categoria do problema");
  const title = q?.title || input;
  const method = methods.includes(b.method) ? b.method : methods[0];
  const review =
    method === methods[0] ? null : shift(now, method === methods[1] ? 7 : 3);
  const saved = sql(
    "INSERT OR IGNORE INTO logs(id,date,title,photo,hash,category,tags,url,level,source,recordedOn,submittedAt,submission,credited,verifiedBy,attempt,method,reviewOn) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  ).run(
    id,
    date,
    title,
    photo,
    photo ? digest(photo) : null,
    category,
    JSON.stringify(q?.tags || []),
    q?.url || "",
    q?.r || null,
    q?.s || "Manual",
    now,
    accepted?.submittedAt || null,
    accepted?.id || null,
    credited,
    verifiedBy,
    attempt,
    method,
    review,
  );
  check(saved.changes, "Você já registrou esse problema ou essa foto");
  sql("DELETE FROM practice WHERE id=? AND title=?").run(id, title);
  if (credited) {
    stats.record(id, "solved", title);
    sql("UPDATE users SET tour=0 WHERE id=?").run(id);
  }
  if (attempt) stats.record(id, "submitted", attempt);
}
const mime = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  woff2: "font/woff2",
  woff: "font/woff",
  svg: "image/svg+xml",
  png: "image/png",
  webmanifest: "application/manifest+json",
};
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data: https://userpic.codeforces.org https://userpic.codeforces.com; frame-ancestors 'none'; base-uri 'none'",
  );
  const json = (obj) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(obj));
  };
  let actor, route;
  const params = new URLSearchParams(req.url.split("?")[1]);
  try {
    const path = req.url.split("?")[0];
    if (!path.startsWith("/api/")) {
      const file = path === "/" ? "index.html" : path.slice(1);
      if (!/^(index.html|assets\/[\w.-]+)$/.test(file)) {
        res.writeHead(404).end();
        return;
      }
      res.setHeader(
        "Content-Type",
        mime[file.split(".").pop()] || "application/octet-stream",
      );
      res.end(readFileSync("dist/" + file));
      return;
    }
    route = path.slice(5);
    const local =
      ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress,
      ) &&
      ["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host);
    let b = {};
    if (
      !["me", "catalog", "admin", "recent", "reminder"].includes(route) &&
      !route.startsWith("avatar/") &&
      !route.startsWith("photo/") &&
      !route.startsWith("badge/")
    ) {
      check(
        req.method === "POST" &&
          req.headers["content-type"] === "application/json" &&
          (!req.headers.origin ||
            req.headers.origin === "http://" + req.headers.host),
        "Requisição inválida",
      );
      const parts = [];
      let size = 0;
      for await (const p of req) {
        size += p.length;
        check(
          size < (["log", "room", "profile"].includes(route) ? 5000000 : 8192),
          "Arquivo grande demais",
        );
        parts.push(p);
      }
      b = JSON.parse(Buffer.concat(parts).toString());
    }
    const user = await authenticate(req, res, route, b);
    if (route === "logout") return json({});
    check(user, "Entre na sua conta", 401);
    const { id } = user;
    actor = id;
    if (route === "invite") {
      const result = await network.invite(user, b);
      if (result.key && local) {
        const lan = Object.values(networkInterfaces())
          .flat()
          .find(
            (ip) =>
              ip.family === "IPv4" &&
              !ip.internal &&
              /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.address),
          );
        if (lan) result.origin = "http://" + lan.address + ":" + port;
      }
      return json(result);
    }
    if (route === "track") {
      stats.track(id, b, req.headers["user-agent"]);
      return json({});
    }
    if (route === "feedback" || route === "resolve") {
      stats.manage(user, route, b);
      return json({});
    }
    if (route.startsWith("badge/")) {
      const row = sql("SELECT badge FROM teams WHERE rowid=?").get(
        Number(route.split("/")[1]),
      );
      check(row?.badge, "Imagem não encontrada", 404);
      res.setHeader("Content-Type", "image/jpeg");
      res.end(row.badge);
      return;
    }
    if (route.startsWith("avatar/")) {
      const row = sql("SELECT photo FROM users WHERE login=?").get(
        route.split("/")[1],
      );
      check(row?.photo, "Imagem não encontrada", 404);
      res.setHeader("Content-Type", "image/jpeg");
      // The address changes with the photo, so the phone can keep it.
      res.setHeader("Cache-Control", "private, max-age=604800");
      res.end(row.photo);
      return;
    }
    if (route === "reminder") {
      const file = reminder(user.login, params.get("time"), req.headers.host);
      res.setHeader("Content-Type", "text/calendar; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        "inline; filename=\"ACai.ics\"; filename*=UTF-8''ACa%C3%AD.ics",
      );
      res.end(file);
      return;
    }
    if (route === "catalog") {
      await refresh();
      return json(catalog);
    }
    if (route === "recent")
      return json((await judge.recent(user.handle)).slice(0, 20));
    if (route === "verify" && b.start)
      return json(await judge.verify(user, true));
    if (route.startsWith("photo/")) {
      const row = sql("SELECT photo FROM logs WHERE id=? AND rowid=?").get(
        id,
        Number(route.split("/").pop()),
      );
      check(row?.photo, "Registro não encontrado", 404);
      res.setHeader("Content-Type", "image/jpeg");
      res.end(row.photo);
      return;
    }
    if (route === "admin") {
      check(user.admin, "Acesso restrito", 403);
      return json(
        stats.dashboard(
          Number(params.get("days") || 30),
          params.get("login") || "",
        ),
      );
    }
    if (route === "practice") {
      const title = String(b.title || "").trim(),
        q = lookup(title);
      check(title && title.length <= 220, "Faltou dizer qual problema");
      const canonical = q?.title || title;
      check(
        !sql("SELECT 1 FROM logs WHERE id=? AND title=?").get(id, canonical),
        "Esse você já resolveu, use a revisão",
      );
      const category = categories.includes(b.category)
        ? b.category
        : q?.tag || "Outros";
      sql(
        "INSERT INTO practice VALUES(?,?,?,?,?,1) ON CONFLICT(id,title) DO UPDATE SET tries=tries+1,last=excluded.last,category=excluded.category",
      ).run(id, canonical, category, q?.url || "", day());
    } else if (route === "tour") {
      // 1 level, 2 solve, 3 register, 0 finished or skipped.
      check([0, 2, 3].includes(b.step), "Passo inválido");
      if (b.level !== undefined) {
        check(user.tour === 1 && [0, 1, 2].includes(b.level), "Nível inválido");
        const rating = [800, 1200, 1600][b.level];
        sql("UPDATE users SET rating=? WHERE id=?").run(rating, id);
      }
      sql("UPDATE users SET tour=? WHERE id=?").run(b.step, id);
    } else if (route === "review") {
      check(
        sql("UPDATE logs SET reviewOn=? WHERE id=? AND rowid=?").run(
          b.done ? null : shift(day(), 3),
          id,
          Number(b.n),
        ).changes,
        "Treino não encontrado",
      );
    } else if (route === "title") {
      check(
        !b.title ||
          network.summary(user, local, params).titles.includes(b.title),
        "Esse título ainda está bloqueado",
      );
      sql("UPDATE users SET titleBadge=? WHERE id=?").run(b.title || null, id);
    } else if (route === "verify") await judge.verify(user, false);
    else if (route === "claim") {
      check(
        local && req.headers.origin === "http://" + req.headers.host,
        "Ative no computador do servidor",
        403,
      );
      check(
        sql(
          "UPDATE users SET admin=1 WHERE id=? AND NOT EXISTS(SELECT 1 FROM users WHERE admin=1)",
        ).run(id).changes,
        "Já existe um administrador",
        403,
      );
    } else if (route === "profile") await saveProfile(user, b);
    else if (route === "room") await network.team(user, b);
    else if (route === "friend") network.friend(user, b);
    else if (route === "log") await saveLog(user, b);
    else if (route === "category") {
      check(categories.includes(b.category), "Categoria inválida");
      check(
        sql("UPDATE logs SET category=? WHERE rowid=? AND id=?").run(
          b.category,
          Number(b.n),
          id,
        ).changes,
        "Registro não encontrado",
      );
    } else check(["me", "register", "login"].includes(route), "Opção inválida");
    json(
      network.summary(
        sql("SELECT * FROM users WHERE id=?").get(id),
        local,
        params,
      ),
    );
  } catch (e) {
    res.statusCode = e.status || 400;
    if (
      actor &&
      [
        "catalog",
        "recent",
        "profile",
        "log",
        "category",
        "me",
        "admin",
        "room",
        "friend",
        "feedback",
        "resolve",
      ].includes(route)
    ) {
      const message = e.status
        ? e.message.slice(0, 110)
        : e.name + " " + (e.code || "");
      stats.record(
        actor,
        "error",
        route + " · " + res.statusCode + " · " + message,
      );
    }
    json({
      error:
        e.status || e.message.startsWith("Use um nome")
          ? e.message
          : "Deu ruim aqui no servidor, tente de novo",
    });
  }
}).listen(port, process.env.HOST || "0.0.0.0");
