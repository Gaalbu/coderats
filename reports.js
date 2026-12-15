import { retention } from "./retention.js";
import { day, shift, streak } from "./dates.js";
import { check } from "./accounts.js";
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
  const sql = (q) => db.prepare(q);
  db.exec(`CREATE TABLE IF NOT EXISTS events(id TEXT,date TEXT,time TEXT,kind TEXT,detail TEXT,device TEXT);
 CREATE INDEX IF NOT EXISTS event_dates ON events(date);
 CREATE TABLE IF NOT EXISTS feedback(n INTEGER PRIMARY KEY,id TEXT,date TEXT,time TEXT,kind TEXT,message TEXT,done INTEGER DEFAULT 0);`);
  const record = (id, kind, detail, device = "") =>
    sql("INSERT INTO events VALUES(?,?,?,?,?,?)").run(
      id,
      day(),
      time(),
      kind,
      detail,
      device,
    );
  function track(id, b, ua = "") {
    const device = /android/i.test(ua)
      ? "Android"
      : /iphone|ipad/i.test(ua)
        ? "iOS"
        : "Computador ou outro";
    if (b.kind === "form" && /^[a-f0-9]{32}$/.test(b.detail))
      record(id, "form", b.detail, device);
    else if (b.kind === "view" && screens.includes(b.detail))
      record(id, "view", b.detail, device);
    else if (
      b.kind === "open" &&
      typeof b.detail === "string" &&
      b.detail.length <= 220 &&
      /^(Codeforces|AtCoder|beecrowd) /.test(b.detail)
    )
      record(id, "open", b.detail, device);
    else if (
      b.kind === "error" &&
      screens.includes(b.screen) &&
      /^(TypeError|ReferenceError|RangeError|SyntaxError|Error|Promise|Imagem) [0-9]{1,7}:[0-9]{1,7}$/.test(
        b.detail,
      )
    )
      record(id, "error", b.screen + " · " + b.detail, device);
    else check(false, "Evento inválido");
  }
  function manage(user, route, b) {
    if (route === "feedback") {
      const text = String(b.message || "").trim();
      check(
        ["Bug", "Ideia", "Outro"].includes(b.kind) &&
          text.length > 0 &&
          text.length <= 1200,
        "Escreva uma mensagem de até 1200 caracteres",
      );
      sql(
        "INSERT INTO feedback(id,date,time,kind,message) VALUES(?,?,?,?,?)",
      ).run(user.id, day(), time(), b.kind, text);
      return;
    }
    check(user.admin, "Acesso restrito", 403);
    check(
      sql("UPDATE feedback SET done=? WHERE n=?").run(
        b.done ? 1 : 0,
        Number(b.n),
      ).changes,
      "Mensagem não encontrada",
    );
  }
  function dashboard(days = 30, login = "") {
    check([7, 30, 90].includes(days), "Período inválido");
    const today = day(),
      start = shift(today, 1 - days),
      prev = shift(start, -days);
    const users = sql(
      "SELECT login,name,rating,room,handle,joined FROM users WHERE login IS NOT NULL",
    ).all();
    const logs = sql(
      "SELECT login,date,title,category,source,level,url FROM logs JOIN users USING(id) WHERE login IS NOT NULL AND credited=1 ORDER BY logs.rowid DESC",
    ).all();
    const events = sql(
      "SELECT login,date,time,kind,detail,device FROM events JOIN users USING(id) WHERE date>=? ORDER BY events.rowid",
    ).all(prev);
    const last = new Map(
      sql(
        "SELECT login,MAX(date||' '||time) AS at FROM events JOIN users USING(id) WHERE kind='view' GROUP BY login",
      )
        .all()
        .map((a) => [a.login, a.at]),
    );
    const match = (a) => !login || a.login === login;
    const current = logs.filter((a) => match(a) && a.date >= start),
      activity = events.filter((a) => match(a) && a.date >= start);
    const views = activity.filter((a) => a.kind === "view"),
      errors = activity.filter((a) => a.kind === "error");
    const people = users
      .filter(match)
      .map(({ login, name, rating, handle }) => {
        const solved = logs.filter((l) => l.login === login),
          dates = new Set(solved.map((l) => l.date));
        return {
          login,
          name,
          rating,
          handle,
          streak: streak(dates, today),
          total: solved.length,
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
        solved: current.filter((a) => a.date === date).length,
        errors: errors.filter((a) => a.date === date).length,
      };
    });
    const feedback = sql(
      "SELECT n,login,date,time,kind,message,done FROM feedback JOIN users USING(id) ORDER BY done,n DESC",
    )
      .all()
      .filter(match);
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
      solved: current.length,
      errors: errors.length,
      previous: [
        unique(oldViews.map((a) => a.login)),
        oldViews.length,
        logs.filter((a) => match(a) && a.date >= prev && a.date < start).length,
        earlier.filter((a) => a.kind === "error").length,
      ],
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
