// The app API. The local server and the cloud function both run this handler.
import { readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { methods, nowCalled } from "./training.js";
import { civil, day, dayOf, isOpen, playerDay, shift } from "./dates.js";
import { codeforces, credit } from "./codeforces.js";
import { atcoder, atcoderHandle } from "./atcoder.js";
import { worth, isHard } from "./training.js";
import { cses } from "./cses.js";
import { atcoderTask, submissionOf } from "./links.js";
import { beeProof, beeReviews } from "./bee-reviews.js";
import { beeApi } from "./bee-api.js";
import { beeProblemId, uncataloguedBee } from "./beecrowd.js";
import { gain, trust } from "./rating.js";
import { reports } from "./reports.js";
import { accounts, check, digest, profile } from "./accounts.js";
import { goodbye } from "./schema.js";
import { social } from "./social.js";
import { checkName, picture } from "./moderation.js";
import { reminder, contestEvent } from "./reminder.js";
import { contests } from "./contests.js";
import { questions } from "./questions.js";
import { history } from "./history.js";
import { problemIndex, handleOf, categories, tags } from "./classify.js";
import { httpsOrigin } from "./access.js";
import { mark } from "./operations.js";
const manifest = JSON.parse(
  readFileSync(new URL("./public/assets/app.webmanifest", import.meta.url)),
);
// With an HTTPS origin the app only answers there. Without one it serves the
// private network, on the given port.
export function createApp(db, { origin: appOrigin, port, beeEnv = process.env }) {
  const secure = !!appOrigin;
  const appHost = secure ? httpsOrigin(appOrigin, "APP_ORIGIN").host : null;
  const { sql } = db,
    authenticate = accounts(db, secure, async (user) => {
      // The authorization given on CSES also ends on their side.
      await judges.CSES.leave(user);
      await db.batch(goodbye(user));
    }),
    network = social(db),
    stats = reports(db);
  const judges = { Codeforces: codeforces(db, cf), AtCoder: atcoder(db), CSES: cses(db) };
  const official = beeApi(db, beeEnv);
  // Whose solutions to ask for, and if that account was confirmed.
  const account = (user, site) =>
    site === "beecrowd"
      ? { handle: official && user.beeUser, verified: user.beeUser }
      : site === "CSES"
      ? { handle: user.csesUser, verified: user.csesUser }
      : site === "AtCoder"
      ? { handle: user.atHandle || "", verified: user.atVerified }
      : { handle: user.handle, verified: user.verified };
  let catalog = [],
    expires = 0,
    lookup = problemIndex(),
    loading;
  async function cf(path, limit = 9000) {
    const r = await fetch("https://codeforces.com/api/" + path, {
      signal: AbortSignal.timeout(limit),
    }).catch(() => null);
    // Under maintenance the answer is a page, not data.
    const data = await r?.json().catch(() => null);
    if (data?.status === "OK") return data.result;
    // It refuses a name that does not exist and too many calls the same way.
    const unknown =
      data?.status === "FAILED" && !/limit/i.test(data.comment || "");
    throw Object.assign(
      Error(
        unknown
          ? "Não achei esse perfil no Codeforces, confira e tente de novo"
          : "O Codeforces não respondeu, tente de novo daqui a pouco",
      ),
      { status: 400, unknown },
    );
  }
  const upcoming = contests(cf);
  const extra = questions(db);
  const bee = beeReviews(db);
  const past = history(db, cf);
  let added = [],
    checked = 0;
  // The panel is another program, so its changes are looked up now and then.
  async function refreshAdded() {
    if (Date.now() - checked < 60000) return;
    const next = await extra.approved();
    checked = Date.now();
    if (JSON.stringify(next) === JSON.stringify(added)) return;
    added = next;
    lookup = problemIndex(catalog, added);
  }
  async function refresh() {
    if (Date.now() < expires) return;
    if (!loading)
      loading = cf("problemset.problems")
        .then(({ problems, problemStatistics = [] }) => {
          const solved = new Map(
            problemStatistics.map((p) => [
              p.contestId + p.index,
              p.solvedCount,
            ]),
          );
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
                solved.get(p.contestId + p.index) || 0,
              ];
            });
          lookup = problemIndex(all, added);
          catalog = all;
          expires = Date.now() + 3600000;
        })
        .catch((e) => {
          // An old list is better than none, so it stays and asks again later.
          if (!catalog.length) throw e;
          expires = Date.now() + 300000;
        })
        .finally(() => {
          loading = null;
        });
    return loading;
  }
  const verifying = (b) => (["AtCoder", "CSES"].includes(b.site) ? b.site : "Codeforces");
  // Codeforces ratings change after contests, so one look every few hours is
  // enough. The time is saved first: a slow judge delays one request, not all.
  async function follow(user) {
    const from = user.ratingFrom || (user.handle ? "cf" : "own");
    const now = Date.now();
    if (from !== "cf" || !user.handle || now - user.ratingAt < 3 * 3600000)
      return user;
    const turn = await sql(
      "UPDATE users SET ratingAt=? WHERE id=? AND ratingAt IS ?",
    ).run(now, user.id, user.ratingAt);
    if (!turn.changes) return user;
    const [a] = await cf(
      "user.info?handles=" + encodeURIComponent(user.handle),
      2500,
    ).catch(() => []);
    if (!a) return user;
    // Without a contest there is no rating to follow yet.
    const next = Number.isInteger(a.rating)
      ? { ratingFrom: "cf", rating: Math.max(0, a.rating) }
      : { ratingFrom: "own", rating: user.rating };
    await sql(
      "UPDATE users SET ratingFrom=?,rating=? WHERE id=? AND handle=?",
    ).run(next.ratingFrom, next.rating, user.id, user.handle);
    return { ...user, ...next };
  }
  async function saveProfile(user, b) {
    const { id } = user;
    const name = String(b.name || "").trim();
    check(name && name.length <= 24, "Digite um nome de até 24 caracteres");
    checkName(name);
    let rating = Number(b.rating),
      handle = handleOf(b.handle),
      // An older app does not send this field.
      other =
        b.atHandle === undefined
          ? user.atHandle || ""
          : atcoderHandle(b.atHandle),
      avatar = "",
      from = b.ratingFrom === "own" || !handle ? "own" : "cf";
    if (handle) {
      // Codeforces being down should not block changing a name or photo.
      const same = handle.toLowerCase() === user.handle.toLowerCase();
      const [a] = await cf(
        "user.info?handles=" + encodeURIComponent(handle),
      ).catch((e) => {
        if (!same || b.picture === "cf") throw e;
        return [
          { handle: user.handle, titlePhoto: user.avatar, rating: user.rating },
        ];
      });
      handle = a.handle;
      if (from === "cf") {
        if (Number.isInteger(a.rating)) rating = Math.max(0, a.rating);
        else from = "own";
      }
      if (
        b.picture !== "rat" &&
        /^https:\/\/userpic\.codeforces\.(org|com)\//.test(a.titlePhoto) &&
        !a.titlePhoto.includes("no-title")
      )
        avatar = a.titlePhoto;
    }
    if (other && other.toLowerCase() !== user.atHandle?.toLowerCase())
      other = await judges.AtCoder.find(other);
    else if (other) other = user.atHandle;
    check(
      Number.isInteger(rating) && rating >= 0 && rating <= 5000,
      "O rating vai de 0 a 5000",
    );
    let { photoKey } = user,
      photo = null,
      keep = false;
    if (b.picture !== "own") photoKey = null;
    else if (b.photo) {
      photo = await picture(b.photo, 320);
      photoKey = digest(photo).slice(0, 12);
    } else {
      check(photoKey, "Escolha uma foto");
      keep = true;
    }
    await sql(
      "UPDATE users SET name=?,rating=?,ratingFrom=?,ratingAt=?,handle=?,avatar=?,photo=CASE WHEN ? THEN photo ELSE ? END,photoKey=?, verified=CASE WHEN handle=? THEN verified END, challenge=CASE WHEN handle=? THEN challenge END, atHandle=?,atVerified=CASE WHEN atHandle=? THEN atVerified END,atChallenge=CASE WHEN atHandle=? THEN atChallenge END WHERE id=?",
    ).run(
      name,
      rating,
      from,
      Date.now(),
      handle,
      avatar,
      keep,
      photo,
      photoKey,
      handle,
      handle,
      other,
      other,
      other,
      id,
    );
  }
  // A plain number would be a beecrowd problem.
  const solvedOn = (site, code) =>
    lookup(site === "CSES" ? "CSES " + code : code);
  // The day this person is in. See playerDay.
  async function todayOf(id) {
    const open = day();
    const done = await sql(
      "SELECT 1 FROM logs WHERE id=? AND date=? AND credited=1",
    ).get(id, open);
    return playerDay(() => done);
  }
  const sentOn = (a, today) => dayOf(new Date(a.submittedAt * 1000), today);
  // The AC behind a pasted address, if it belongs to this person.
  async function fromLink(user, link) {
    const { site } = link;
    const { handle } = account(user, site);
    check(
      link.open || handle,
      `O ${site} só mostra a submissão pra quem enviou, então ${site === "CSES" ? "conecte sua conta no perfil ou " : ""}mande a foto`,
    );
    check(handle, `Coloque seu usuário do ${site} no perfil pra usar esse link`);
    const provider = site === "beecrowd" ? official : judges[site];
    const found = await provider.submission(handle, link, user.id).catch((e) => {
      // Codeforces answers the same way for a contest it does not share.
      if (e.unknown) return null;
      throw e;
    });
    check(
      found,
      site === "beecrowd" ? "Não encontrei esse Accepted na sua conta do beecrowd. Confira a submissão." :
      `Esse link não é de um AC de ${handle}` +
        (site === "AtCoder"
          ? " ou ainda não apareceu, o que às vezes leva dias"
          : ""),
    );
    const known = solvedOn(site, found.code);
    return {
      ...found,
      date: sentOn(found, await todayOf(user.id)),
      site,
      name: found.name || known?.name || "",
      title: known?.title || "",
    };
  }
  async function saveLog(user, b) {
    const { id } = user;
    const input = String(b.title || "")
      .trim()
      .replace(/\s+/g, " ");
    check(input && input.length <= 220, "Faltou dizer qual problema");
    const attempt = /^[a-f0-9]{32}$/.test(b.attempt) ? b.attempt : null;
    const repeated = async () =>
      attempt &&
      (await sql("SELECT 1 FROM logs WHERE id=? AND attempt=?").get(
        id,
        attempt,
      ));
    if (await repeated()) return;
    const photo = b.photo ? await picture(b.photo) : null;
    // The address of the AC may come alone or next to the problem it solves.
    const pasted = submissionOf(input),
      link = pasted || submissionOf(b.link) ||
        (b.site === "beecrowd" && b.submission ? { site: "beecrowd", id: b.submission } : null);
    const beeLink = link?.site === "beecrowd";
    const open = link?.open || (link?.site === "CSES" && !!user.csesUser);
    check(photo || user.verified || user.atVerified || user.csesUser || (beeLink && official && user.beeUser), "Faltou a foto");
    check(!pasted || open || beeLink, "Diga qual problema, porque esse link é privado");
    check(!b.bee || (photo && !b.submission && !link), "Use a captura e os dados da submissão do beecrowd");
    check(!beeLink || !b.submission || b.submission === link.id, "O número da submissão não confere com o link");
    await refreshAdded();
    if (!pasted && !beeLink && !b.bee && !lookup(input) && Date.now() > expires)
      await refresh().catch(() => {});
    let q = pasted ? undefined : lookup(input),
      accepted = open || beeLink ? await fromLink(user, link) : undefined;
    if (!q && b.bee) q = uncataloguedBee(beeProblemId(input));
    if (!q && !pasted) q = atcoderTask(input) || undefined;
    if (beeLink && !pasted)
      check((q?.s === "beecrowd" ? q.id : beeProblemId(input)) === accepted.code,
        "O problema não confere com o AC do beecrowd");
    if (accepted) b.submission = accepted.id;
    const site = accepted
      ? accepted.site
      : b.submission
        ? verifying(b)
        : q?.s;
    const { handle } = judges[site] ? account(user, site) : {};
    if (b.submission || handle) {
      const recent = accepted
        ? [accepted]
        : await judges[site].recent(handle, q?.id, id).catch((e) => {
            // With a photo the day still counts while the site is down.
            if (photo && !b.submission) return [];
            throw e;
          });
      accepted = b.submission
        ? recent.find((a) => a.id === Number(b.submission))
        : recent.find((a) => a.code === q.id);
      if (b.submission) {
        check(
          accepted && (!q || (q.s === site && q.id === accepted.code)),
          "Não achei esse AC, escolha de novo",
        );
        const [, contest, index] =
          accepted.code.match(/^(\d+)([A-Za-z].*)$/) || [];
        check(contest || accepted.url, "Problema inválido");
        q = solvedOn(site, accepted.code) || {
          title:
            site +
            " " +
            accepted.code +
            (accepted.name ? " · " + accepted.name : ""),
          s: site,
          r: accepted.rating,
          url:
            accepted.url ||
            "https://codeforces.com/problemset/problem/" +
              contest +
              "/" +
              index,
        };
      }
    }
    const current = await sql(
      "SELECT handle,verified,atHandle,atVerified,beeUser,csesUser FROM users WHERE id=?",
    ).get(id);
    check(
      current.handle === user.handle && current.atHandle === user.atHandle &&
        (site !== "CSES" || !accepted || current.csesUser === user.csesUser) &&
        (!beeLink || current.beeUser === user.beeUser),
      "Seu perfil mudou, abra o registro de novo",
    );
    const proof = b.bee ? beeProof(b.bee, q?.s === "beecrowd" && q.id) : null;
    const auto = proof && (await bee.automatic(photo, b.bee));
    const now = await todayOf(id),
      sent = proof || accepted,
      date = sent ? sentOn(sent, now) : now,
      { verifiedBy } = credit(
        account(current, site),
        accepted && { ...accepted, date },
        now,
        photo,
      ),
      credited = Number(isOpen(date, now)),
      // Counts among the solutions of its own day.
      recordedOn = credited ? date : now;
    const earlier = await sql(
      "SELECT count(*) n FROM logs WHERE id=? AND recordedOn=? AND credited=1",
    ).get(id, recordedOn);
    const category = b.category || q?.tag;
    check(categories.includes(category), "Escolha a categoria do problema");
    const title = q?.title || input;
    const method = methods.includes(b.method) ? b.method : methods[0];
    const review =
      method === methods[0] ? null : shift(now, method === methods[1] ? 7 : 3);
    const saved = await sql(
      // Once a question enters the catalog or changes name, it keeps its URL.
      "INSERT OR IGNORE INTO logs(id,date,title,photo,hash,category,tags,url,level,source,recordedOn,submittedAt,submission,credited,verifiedBy,attempt,method,reviewOn,xp,beeRun,beeReview,beeTicket,beeFullXp) " +
      "SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? " +
      "WHERE NOT EXISTS (SELECT 1 FROM logs WHERE id=? AND source='beecrowd' AND url=?) " +
      "AND (? IS NULL OR EXISTS (SELECT 1 FROM users WHERE id=? AND beeUser=?))",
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
      recordedOn,
      accepted?.submittedAt || proof?.submittedAt || null,
      beeLink ? null : accepted?.id || null,
      credited,
      verifiedBy,
      attempt,
      method,
      review,
      credited ? worth(earlier.n, verifiedBy || auto, isHard(q?.r, user.rating)) : 0,
      beeLink ? accepted.id : proof?.run,
      auto ? "auto" : proof?.review,
      auto ? null : proof?.ticket,
      q?.s === "beecrowd" && credited ? worth(earlier.n, true, isHard(q.r, user.rating)) : null,
      id, q?.s === "beecrowd" ? q.url : null,
      beeLink ? user.beeUser : null, id, user.beeUser,
    );
    // The first try may have been saved even though its answer got lost.
    if (!saved.changes && (await repeated())) return;
    check(saved.changes, proof || beeLink ? "Problema, submissão ou foto já registrados" : "Você já registrou esse problema ou essa foto");
    const practice = await sql(
      "SELECT tries FROM practice WHERE id=? AND title=?",
    ).get(id, title);
    await sql("DELETE FROM practice WHERE id=? AND title=?").run(id, title);
    if (credited && (user.ratingFrom || (user.handle ? "cf" : "own")) === "own") {
      const points = gain(
        user.rating,
        q?.r,
        methods.indexOf(method),
        practice?.tries,
        trust({ source: q?.s, verifiedBy, beeReview: auto && "auto" }),
      );
      if (points)
        await sql("UPDATE users SET rating=min(5000,rating+?) WHERE id=?").run(
          points,
          id,
        );
    }
    if (credited) {
      await stats.record(id, "solved", title);
      await sql("UPDATE users SET tour=0 WHERE id=?").run(id);
    }
    if (attempt) await stats.record(id, "submitted", attempt);
  }
  // A photo sent before the site listed the solution can be confirmed later.
  // AtCoder Problems can be days late, so waiting photos are compared again
  // when the person opens the app, at most once an hour. Says if it did.
  async function settle(user) {
    const sites = Object.keys(judges).filter((s) => {
      const { handle, verified } = account(user, s);
      return handle && verified === handle;
    });
    if (!sites.length) return;
    const photos = await sql(
      `SELECT rowid AS n,source FROM logs WHERE id=? AND credited=1 AND verifiedBy IS NULL AND photo IS NOT NULL
        AND date>=? AND source IN (${sites.map(() => "?")}) ORDER BY coalesce(checkedAt,0),rowid DESC`,
    ).all(user.id, shift(day(), -30), ...sites);
    if (!photos.length) return;
    // The others answer everything at once, but CSES needs a request for each
    // problem. The ones that waited longest go first.
    const asked = photos.filter((l) => l.source === "CSES").slice(0, 5);
    const waiting = photos.filter((l) => l.source !== "CSES").concat(asked);
    const now = Date.now();
    const turn = await sql(
      "UPDATE users SET settledAt=? WHERE id=? AND (settledAt IS NULL OR settledAt<?)",
    ).run(now, user.id, now - 3600000);
    if (!turn.changes) return;
    if (asked.length)
      await sql(
        `UPDATE logs SET checkedAt=? WHERE rowid IN (${asked.map(() => "?")})`,
      ).run(now, ...asked.map((l) => l.n));
    const lists = new Map();
    const work = Promise.all(
      waiting.map(({ n }) => confirmLog(user, n, lists).catch(() => {})),
    );
    // Opening the app does not wait long for a slow site.
    let timer;
    await Promise.race([work, new Promise((r) => (timer = setTimeout(r, 4000)))]);
    clearTimeout(timer);
    return true;
  }
  async function confirmLog(user, n, lists = new Map()) {
    const log = await sql(
      "SELECT title,source,date,level,xp,url,beeRun,beeFullXp,beeReview,(SELECT count(*) FROM logs AS o WHERE o.id=logs.id AND o.credited=1 AND o.recordedOn=logs.recordedOn AND o.rowid<logs.rowid) AS earlier FROM logs WHERE id=? AND rowid=? AND credited=1 AND verifiedBy IS NULL",
    ).get(user.id, n);
    if (log?.source === "beecrowd") {
      check(log.beeRun && !["approved", "auto"].includes(log.beeReview), "Esse treino não dá pra confirmar");
      const ac = await fromLink(user, { site: log.source, id: log.beeRun });
      const sent = new Date(ac.submittedAt * 1000);
      check(ac.code === beeProblemId(log.url) && [day(sent),civil(sent)].includes(log.date),
        "A questão ou a data da submissão não confere com o treino");
      const full = log.beeFullXp ?? worth(log.earlier, true, isHard(log.level, user.rating));
      const result = await sql(
        `UPDATE OR IGNORE logs SET verifiedBy=?,submittedAt=?,xp=?,beeReview=NULL,beeTicket=NULL
         WHERE id=? AND rowid=? AND beeRun=? AND verifiedBy IS NULL AND coalesce(beeReview,'') NOT IN ('approved','auto')
         AND EXISTS (SELECT 1 FROM users WHERE id=logs.id AND beeUser=?)`,
      ).run(user.beeUser, ac.submittedAt, Math.max(log.xp, full), user.id, n, ac.id, user.beeUser);
      check(result.changes, "Esse AC já foi usado ou o registro mudou");
      return;
    }
    check(log && judges[log.source], "Esse treino não dá pra confirmar");
    const { handle, verified } = account(user, log.source);
    check(
      handle && verified === handle,
      "Confirme sua conta do " + log.source + " primeiro",
    );
    const code = log.source === "CSES" ? log.url.split("/").pop() : "";
    const key = log.source + code;
    if (!lists.has(key)) lists.set(key, judges[log.source].recent(handle, code, user.id));
    const accepted = (await lists.get(key)).find(
      (a) =>
        [a.date, civil(new Date(a.submittedAt * 1000))].includes(log.date) &&
        (log.title + " ").startsWith(log.source + " " + a.code + " "),
    );
    check(
      accepted,
      "O AC desse dia ainda não apareceu no " +
        log.source +
        (log.source === "AtCoder"
          ? ", e às vezes isso leva dias. Tente de novo depois"
          : ", tente de novo daqui a pouco"),
    );
    const saved = await sql(
      "UPDATE OR IGNORE logs SET verifiedBy=?,submission=?,submittedAt=?,xp=? WHERE id=? AND rowid=? AND verifiedBy IS NULL",
    ).run(
      handle,
      accepted.id,
      accepted.submittedAt,
      Math.max(log.xp, worth(log.earlier, true, isHard(log.level, user.rating))),
      user.id,
      n,
    );
    check(saved.changes, "Esse AC já foi usado em outro registro");
  }
  // Confirmed accounts first. One site down does not hide the other.
  async function recentOf(user, includeBee, task) {
    // CSES has no list of everything, only of one task.
    const sites = Object.keys(judges).filter(
      (s) => account(user, s).handle && (s === "CSES") === !!task,
    );
    // Only ask for private submissions on the player's explicit action.
    if (includeBee && official && user.beeUser) sites.push("beecrowd");
    check(sites.length, task ? "Conecte sua conta do CSES no perfil" : "Coloque seu Codeforces ou AtCoder no perfil");
    const today = await todayOf(user.id);
    const lists = await Promise.allSettled(
      sites.map(async (site) =>
        (await (site === "beecrowd" ? official : judges[site]).recent(account(user, site).handle, task, user.id))
          .slice(0, 20)
          .map((a) => ({
            ...a,
            date: sentOn(a, today),
            site,
            name: a.name || solvedOn(site, a.code)?.name || "",
          })),
      ),
    );
    if (lists.every((r) => r.status === "rejected")) throw lists[0].reason;
    return lists
      .flatMap((r) => r.value || [])
      .sort((a, b) => b.submittedAt - a.submittedAt);
  }
  return async (req, res) => {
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
      if (secure) {
        check(req.headers.host === appHost, "Host inválido", 403);
        res.setHeader("Strict-Transport-Security", "max-age=31536000");
      }
      const path = req.url.split("?")[0];
      if (path === "/healthz" && req.method === "GET") {
        await sql("SELECT 1 FROM users LIMIT 1").get();
        return json({ ok: true });
      }
      check(path.startsWith("/api/"), "Não encontrado", 404);
      route = path.slice(5);
      if (route === "manifest") {
        // The iPhone icon remembers the invitation it was installed from.
        const code = params.get("convite");
        check(/^[a-f0-9]{48}$/.test(code), "Convite inválido");
        return json({ ...manifest, start_url: "/?convite=" + code });
      }
      check(
        !["admin", "claim", "resolve"].includes(route),
        "Não encontrado",
        404,
      );
      const local =
        !secure &&
        ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
          req.socket.remoteAddress,
        ) &&
        ["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host);
      let b = {};
      if (
        !["me", "catalog", "recent", "reminder", "contests", "questions", "history"].includes(route) &&
        !route.startsWith("avatar/") &&
        !route.startsWith("photo/") &&
        !route.startsWith("badge/")
      ) {
        check(
          req.method === "POST" &&
            req.headers["content-type"] === "application/json" &&
            (secure
              ? req.headers.origin === appOrigin
              : !req.headers.origin ||
                req.headers.origin === "http://" + req.headers.host),
          "Requisição inválida",
        );
        const parts = [];
        let size = 0;
        for await (const p of req) {
          size += p.length;
          check(
            size <
              (["log", "room", "profile"].includes(route) ? 4400000 : 8192),
            "Arquivo grande demais",
          );
          parts.push(p);
        }
        try {
          b = JSON.parse(Buffer.concat(parts).toString());
        } catch {
          b = null;
        }
        check(b && typeof b === "object", "Requisição inválida");
      }
      let user = await authenticate(req, res, route, b);
      if (["logout", "erase"].includes(route)) return json({});
      check(user, "Entre na sua conta", 401);
      const { id } = user;
      actor = id;
      if (route === "rescue") return json({ code: user.code });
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
        await stats.track(id, b, req.headers["user-agent"]);
        return json({});
      }
      if (route === "feedback") {
        await stats.manage(user, route, b);
        return json({});
      }
      if (route.startsWith("badge/")) {
        const row = await sql("SELECT badge FROM teams WHERE rowid=?").get(
          Number(route.split("/")[1]),
        );
        check(row?.badge, "Imagem não encontrada", 404);
        res.setHeader("Content-Type", "image/jpeg");
        res.setHeader("Cache-Control", "private, max-age=86400");
        res.end(row.badge);
        return;
      }
      if (route.startsWith("avatar/")) {
        const row = await sql("SELECT photo FROM users WHERE login=?").get(
          route.split("/")[1],
        );
        check(row?.photo, "Imagem não encontrada", 404);
        res.setHeader("Content-Type", "image/jpeg");
        // The address changes with the photo, so the phone can keep it.
        res.setHeader("Cache-Control", "private, max-age=604800");
        res.end(row.photo);
        return;
      }
      if (route === "questions") {
        await refreshAdded();
        return json(added);
      }
      if (route === "history") return json(await past(user));
      if (route === "suggest") {
        const found = lookup(String(b.url || ""));
        check(
          !found,
          "Essa já tá no app! Procure por " + (found?.name || ""),
        );
        await extra.suggest(user, b);
        return json({});
      }
      if (route === "contests") {
        res.setHeader("Cache-Control", "private, max-age=900");
        return json(await upcoming());
      }
      if (route === "reminder") {
        const wanted = params.get("contest");
        const file = wanted
          ? contestEvent(
              (await upcoming()).list.find((c) => c.id === wanted),
              Number(params.get("lead")),
            )
          : reminder(
              user.login,
              params.get("time"),
              appOrigin || "http://" + req.headers.host,
            );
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
        // It is large and rarely changes, so the phone keeps it for a while.
        res.setHeader("Cache-Control", "private, max-age=3600");
        return json(catalog);
      }
      if (route === "recent")
        return json(await recentOf(user, params.get("bee") === "1", params.get("cses")));
      if (route === "submission") {
        const link = submissionOf(b.link);
        check(link, "Esse não é o link de uma submissão");
        if (link.site === "Codeforces") await refresh().catch(() => {});
        return json(await fromLink(user, link));
      }
      if (route === "verify" && b.start)
        return json(await judges[verifying(b)].verify(user, true));
      if (route.startsWith("photo/")) {
        const row = await sql(
          "SELECT photo FROM logs WHERE id=? AND rowid=?",
        ).get(id, Number(route.split("/").pop()));
        check(row?.photo, "Registro não encontrado", 404);
        res.setHeader("Content-Type", "image/jpeg");
        res.end(row.photo);
        return;
      }
      if (route === "practice") {
        const title = String(b.title || "").trim(),
          q = lookup(title);
        check(title && title.length <= 220, "Faltou dizer qual problema");
        const canonical = q?.title || title;
        check(
          !(await sql("SELECT 1 FROM logs WHERE id=? AND title=?").get(
            id,
            canonical,
          )),
          "Esse você já resolveu, use a revisão",
        );
        const category = categories.includes(b.category)
          ? b.category
          : q?.tag || "Outros";
        await sql(
          "INSERT INTO practice VALUES(?,?,?,?,?,1) ON CONFLICT(id,title) DO UPDATE SET tries=tries+1,last=excluded.last,category=excluded.category",
        ).run(id, canonical, category, q?.url || "", day());
      } else if (route === "tour") {
        // 1 level, 2 solve, 3 register, 0 finished or skipped.
        check([0, 2, 3].includes(b.step), "Passo inválido");
        if (b.level !== undefined) {
          check(
            user.tour === 1 && [0, 1, 2].includes(b.level),
            "Nível inválido",
          );
          const rating = [800, 1200, 1600][b.level];
          await sql("UPDATE users SET rating=?,ratingFrom='own' WHERE id=?").run(rating, id);
        }
        await sql("UPDATE users SET tour=? WHERE id=?").run(b.step, id);
      } else if (route === "remind") {
        check(
          b.time === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time),
          "Escolha um horário",
        );
        await sql("UPDATE users SET reminder=? WHERE id=?").run(
          b.time || "off",
          id,
        );
      } else if (route === "rating") {
        check(
          Number.isInteger(b.rating) && b.rating >= 0 && b.rating <= 5000,
          "O rating vai de 0 a 5000",
        );
        await sql(
          "UPDATE users SET rating=?,ratingFrom='own' WHERE id=?",
        ).run(b.rating, id);
      } else if (route === "feel") {
        check([1, 2, 3].includes(b.feel), "Resposta inválida");
        const saved = await sql(
          "UPDATE logs SET feel=? WHERE id=? AND rowid=?",
        ).run(b.feel, id, Number(b.n));
        check(saved.changes, "Treino não encontrado");
      } else if (route === "review") {
        const saved = await sql(
          "UPDATE logs SET reviewOn=? WHERE id=? AND rowid=?",
        ).run(b.done ? null : shift(await todayOf(id), 3), id, Number(b.n));
        check(saved.changes, "Treino não encontrado");
      } else if (route === "title") {
        b.title = nowCalled(b.title);
        check(
          !b.title ||
            (await network.summary(user, params)).titles.includes(b.title),
          "Esse título ainda está bloqueado",
        );
        await sql("UPDATE users SET titleBadge=? WHERE id=?").run(
          b.title || null,
          id,
        );
      } else if (route === "verify")
        await (b.leave && b.site === "CSES" ? judges.CSES.leave(user) : judges[verifying(b)].verify(user, false));
      else if (route === "confirm") await confirmLog(user, Number(b.n));
      else if (route === "beeReview") await bee.request(user, b);
      else if (route === "profile") await saveProfile(user, b);
      else if (route === "room") await network.team(user, b);
      else if (route === "friend") await network.friend(user, b);
      else if (route === "cheer") await network.cheer(user, b);
      else if (route === "log") await saveLog(user, b);
      else if (route === "category") {
        check(categories.includes(b.category), "Categoria inválida");
        const saved = await sql(
          "UPDATE logs SET category=? WHERE rowid=? AND id=?",
        ).run(b.category, Number(b.n), id);
        check(saved.changes, "Registro não encontrado");
      } else
        check(
          ["me", "register", "login", "recover", "password"].includes(route),
          "Opção inválida",
        );
      const reload = () => sql(`SELECT ${profile} FROM users WHERE id=?`).get(id);
      // Settling may find out that the CSES account is no longer connected.
      if (route === "me" && (await settle(user))) user = await reload();
      const fresh = ["me", "register", "login", "recover"].includes(route)
        ? await follow(user)
        : await reload();
      const summary = await network.summary(fresh, params);
      if (official && fresh.beeUser)
        summary.bee = { id: fresh.beeUser, authorize: official.authorize };
      json(summary);
    } catch (e) {
      res.statusCode = e.status || 500;
      // There is nowhere to write it down, and trying would only take longer.
      if (e.unreachable) {
        console.error(route, "sem conexão com o banco:", e.message);
        res.statusCode = 503;
        return json({ error: "Deu ruim aqui no servidor, tente de novo" });
      }
      const note = (task) =>
        task.catch((e) => console.error("Falha ao anotar erro:", e.message));
      if (res.statusCode >= 500) {
        console.error(route, e);
        await note(mark(db, "failures"));
      }
      if (
        ["login", "recover", "erase"].includes(route) &&
        [401, 403, 429].includes(res.statusCode)
      )
        await note(mark(db, "loginFailures"));
      if (
        actor &&
        [
          "catalog",
          "recent",
          "profile",
          "log",
          "category",
          "me",
          "room",
          "friend",
          "cheer",
          "feedback",
        ].includes(route)
      ) {
        const message = e.status
          ? e.message.slice(0, 110)
          : e.name + " " + (e.code || "");
        await note(
          stats.record(
            actor,
            "error",
            route + " · " + res.statusCode + " · " + message,
          ),
        );
      }
      json({
        error: e.status
          ? e.message
          : "Deu ruim aqui no servidor, tente de novo",
      });
    }
  };
}
