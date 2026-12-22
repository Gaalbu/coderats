import { retention } from "./retention.js";
import { day, flame, habit, playerDay, shift } from "./dates.js";
import { check, deviceName } from "./accounts.js";
import { fieldsOf } from "./schema.js";
const screens = [
  "Início",
  "Hoje",
  "Turma",
  "Calendário",
  "Ranking",
  "Perfil",
  "Administração",
  "Solução",
  "Equipe",
  "Amigos",
  "Mural",
  "Feedback",
];
const time = () =>
  new Date().toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour12: false,
  });
const unique = (list) => new Set(list).size;
function counts(rows, field) {
  const values = new Map();
  for (const r of rows) values.set(r[field], (values.get(r[field]) || 0) + 1);
  return [...values].sort((a, b) => b[1] - a[1]);
}
export function reports(db) {
  const { sql } = db;
  const record = (id, kind, detail, device = "") =>
    sql("INSERT INTO events VALUES(?,?,?,?,?,?)").run(
      id,
      day(),
      time(),
      kind,
      detail,
      device,
    );
  async function track(id, b, ua = "") {
    const device=deviceName(ua);
    if (b.kind === "form" && /^[a-f0-9]{32}$/.test(b.detail))
      await record(id, "form", b.detail, device);
    else if (b.kind === "view" && screens.includes(b.detail))
      await record(id, "view", b.detail, device);
    else if (
      b.kind === "open" &&
      typeof b.detail === "string" &&
      b.detail.length <= 220 &&
      /^(Codeforces|AtCoder|beecrowd|CSES|ACaí) /.test(b.detail)
    )
      await record(id, "open", b.detail, device);
    else if (
      b.kind === "error" &&
      screens.includes(b.screen) &&
      /^(TypeError|ReferenceError|RangeError|SyntaxError|Error|Promise|Imagem) [0-9]{1,7}:[0-9]{1,7}$/.test(
        b.detail,
      )
    )
      await record(id, "error", b.screen + " · " + b.detail, device);
    else check(false, "Evento inválido");
  }
  async function manage(user, route, b) {
    if (route === "feedback") {
      const text = String(b.message || "").trim();
      check(
        ["Bug", "Ideia", "Outro","Denúncia"].includes(b.kind) &&
          text.length > 0 &&
          text.length <= 1200,
        "Escreva uma mensagem de até 1200 caracteres",
      );
      let target=null;
      if(b.kind==="Denúncia"){
        target=(await sql("SELECT login FROM users WHERE login=? AND id<>?").get(String(b.target),user.id))?.login;
        check(target,"Escolha outra conta para denunciar");
        check(!await sql("SELECT 1 FROM feedback WHERE id=? AND target=? AND done=0").get(user.id,target),"Já existe uma denúncia em análise");
      }
      check((await sql("SELECT count(*) n FROM feedback WHERE id=? AND date=?").get(user.id,day())).n<20,"Limite diário de mensagens atingido",429);
      await sql(
        "INSERT INTO feedback(id,date,time,kind,message,target) VALUES(?,?,?,?,?,?)",
      ).run(user.id, day(), time(), b.kind, text,target);
      return;
    }
    check(user.admin, "Acesso restrito", 403);
    const saved = await sql("UPDATE feedback SET done=? WHERE n=?").run(
      b.done ? 1 : 0,
      Number(b.n),
    );
    check(saved.changes, "Mensagem não encontrada");
  }
  async function dashboard(days = 30, login = "") {
    check([7, 30, 90].includes(days), "Período inválido");
    const today = day(),
      start = shift(today, 1 - days),
      prev = shift(start, -days);
    const beeAccount = (await fieldsOf(db, "users")).includes("beeUser") ? "beeUser IS NOT NULL" : "0";
    const csesAccount = (await fieldsOf(db, "users")).includes("csesUser") ? "csesUser IS NOT NULL" : "0";
    const users = await sql(
      `SELECT login,name,rating,room,handle,joined,suspended,verified,atHandle,atVerified,${beeAccount} AS beeLinked,${csesAccount} AS csesLinked FROM users WHERE login IS NOT NULL`,
    ).all();
    // The panel may run before the app that creates this column is published.
    const fields = await fieldsOf(db, "logs");
    const xp = fields.includes("xp") ? "xp" : "10 AS xp";
    const approved = fields.includes("beeReview") ? " OR beeReview IN ('approved','auto')" : "";
    const logs = await sql(
      `SELECT ${xp},login,date,title,category,source,level,url,(verifiedBy IS NOT NULL${approved}) AS confirmed,method FROM logs JOIN users USING(id) WHERE login IS NOT NULL AND credited=1 ORDER BY logs.rowid DESC`,
    ).all();
    const events = await sql(
      "SELECT login,date,time,kind,detail,device FROM events JOIN users USING(id) WHERE date>=? ORDER BY events.rowid",
    ).all(prev);
    const last = new Map(
      (
        await sql(
          "SELECT login,MAX(date||' '||time) AS at FROM events JOIN users USING(id) WHERE kind='view' GROUP BY login",
        ).all()
      ).map((a) => [a.login, a.at]),
    );
    const match = (a) => !login || a.login === login;
    const current = logs.filter((a) => match(a) && a.date >= start && a.date <= today),
      activity = events.filter((a) => match(a) && a.date >= start);
    const views = activity.filter((a) => a.kind === "view"),
      errors = activity.filter((a) => a.kind === "error");
    const seen = new Set(
      events.filter((e) => e.kind === "view").map((e) => e.login + e.date),
    );
    const fortnight = Array.from({ length: 14 }, (_, i) => shift(today, i - 13));
    const people = users
      .filter(match)
      .map(({ login, name, rating, handle, ...user }) => {
        const solved = logs.filter((l) => l.login === login),
          dates = new Set(solved.map((l) => l.date)),
          // Whoever closed the day already plays the next one after midnight.
          theirs = playerDay((d) => dates.has(d)),
          h = habit(dates, theirs);
        return {
          login,
          name,
          rating,
          handle,
          streak: h.count,
          best: h.best,
          // The panel is still in the day that ends at 4 am, so whoever closed it
          // is not missing anything yet.
          flame: flame(h, dates.has(today) || dates.has(theirs), theirs),
          room: !!user.room,
          suspended: !!user.suspended,
          linked: !!(handle || user.atHandle || user.beeLinked || user.csesLinked),
          // Changing the account undoes the proof.
          proved:
            !!user.beeLinked || !!user.csesLinked || (!!handle && user.verified === handle) ||
            (!!user.atHandle && user.atVerified === user.atHandle),
          confirmed: solved.filter((l) => l.confirmed).length,
          // The last two weeks: trained, held by the shield, only visited.
          days: fortnight.map((date) => ({
            date,
            solved: solved.filter((l) => l.date === date).length,
            kept: h.protectedDays.includes(date),
            seen: seen.has(login + date),
          })),
          total: solved.length,
          xp: solved.reduce((n, l) => n + l.xp, 0),
          period: solved.filter((a) => a.date >= start).length,
          views: views.filter((e) => e.login === login).length,
          last: last.get(login) || "",
          category: counts(solved, "category")[0]?.[0],
        };
      })
      .sort(
        (a, b) =>
          b.period - a.period ||
          b.streak - a.streak ||
          b.last.localeCompare(a.last),
      );
    const totals = (list) => ({
      solved: list.length,
      trained: unique(list.map((l) => l.login)),
      confirmed: list.filter((l) => l.confirmed).length,
    });
    // People per weekday and part of the day, each one counted once a day.
    const heat = Array.from({ length: 7 }, () => Array(6).fill(0));
    const moments = new Set(
      views.map(
        (e) => e.login + " " + e.date + " " + Math.floor(((Number(e.time.slice(0, 2)) + 20) % 24) / 4),
      ),
    );
    for (const moment of moments) {
      const [, date, block] = moment.split(" ");
      heat[(new Date(date + "T12:00Z").getUTCDay() + 6) % 7][block]++;
    }
    const band = (n) =>
      !n
        ? "Sem rating"
        : n < 1000
          ? "Até 999"
          : n < 1600
            ? Math.floor(n / 200) * 200 + " a " + (Math.floor(n / 200) * 200 + 199)
            : "1600 ou mais";
    const map = new Map();
    function problem(title) {
      if (!map.has(title))
        map.set(title, {
          title,
          solvers: new Set(),
          opened: new Set(),
          completed: new Set(),
        });
      return map.get(title);
    }
    for (const l of current) {
      const p = problem(l.title);
      p.solvers.add(l.login);
      p.level = l.level;
      p.category = l.category;
      p.url = l.url;
    }
    for (const e of activity) {
      if (e.kind === "open") problem(e.detail).opened.add(e.login);
      if (e.kind === "solved" && problem(e.detail).opened.has(e.login))
        problem(e.detail).completed.add(e.login);
    }
    const problems = [...map.values()]
      .map(({ solvers, opened, completed, ...p }) => ({
        ...p,
        solvers: solvers.size,
        opens: opened.size,
        completed: completed.size,
        rate: opened.size
          ? Math.round((completed.size * 100) / opened.size)
          : null,
      }))
      .sort((a, b) => b.solvers - a.solvers || b.opens - a.opens);
    const series = Array.from({ length: days }, (_, i) => {
      const date = shift(start, i),
        v = views.filter((e) => e.date === date);
      return {
        date,
        people: unique(v.map((a) => a.login)),
        views: v.length,
        ...totals(current.filter((a) => a.date === date)),
        errors: errors.filter((a) => a.date === date).length,
      };
    });
    const feedback = (
      await sql(
        "SELECT n,login,date,time,kind,message,done,target FROM feedback JOIN users USING(id) ORDER BY done,n DESC",
      ).all()
    ).filter(match);
    const earlier = events.filter((a) => match(a) && a.date < start);
    const oldViews = earlier.filter((e) => e.kind === "view");
    return {
      retention: retention(
        users.filter(match),
        logs.filter(match),
        activity,
        start,
        today,
      ),
      days,
      today,
      start,
      login,
      accounts: users.length,
      teams: unique(users.map((u) => u.room).filter(Boolean)),
      options: users.map((a) => a.login).sort(),
      people,
      problems,
      series,
      feedback,
      visitors: unique(views.map((a) => a.login)),
      views: views.length,
      ...totals(current),
      errors: errors.length,
      // First sign of use, so quiet days before the launch are not judged.
      first: [...logs.map((l) => l.date), ...users.map((a) => a.joined)]
        .filter(Boolean)
        .sort()[0],
      heat,
      previous: {
        people: unique(oldViews.map((a) => a.login)),
        views: oldViews.length,
        ...totals(
          logs.filter((a) => match(a) && a.date >= prev && a.date < start),
        ),
        errors: earlier.filter((a) => a.kind === "error").length,
      },
      levels: ["Até 999", "1000 a 1199", "1200 a 1399", "1400 a 1599", "1600 ou mais", "Sem rating"]
        .map((k) => [k, current.filter((l) => band(l.level) === k).length])
        .filter(([, n]) => n),
      methods: counts(
        current.map((l) => ({ method: l.method || "Não informado" })),
        "method",
      ),
      recent: current.slice(0, 40),
      categories: counts(current, "category"),
      screens: counts(views, "detail"),
      devices: counts(views, "device"),
      sources: counts(current, "source"),
      issues: errors.reverse().slice(0, 80),
      accesses: views.reverse().slice(0, 60),
    };
  }
  return { track, record, manage, dashboard };
}
