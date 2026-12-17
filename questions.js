// Problems from outside the three sites. Players suggest, the administrator
// decides. Only approved ones reach the app.
import { check } from "./accounts.js";
import { decent } from "./moderation.js";
import { categories } from "./classify.js";
import { day } from "./dates.js";
const WAITING = 0,
  APPROVED = 1,
  REFUSED = 2;
function fields(b, complete) {
  const name = String(b.name || "").trim().replace(/\s+/g, " ");
  check(name && name.length <= 80, "Digite um nome de até 80 caracteres");
  check(decent(name), "Esse nome não rola por aqui, escolha outro");
  let url;
  try {
    url = new URL(String(b.url || "").trim());
  } catch {}
  check(
    url?.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.href.length <= 300,
    "Cole o link completo, começando com https://",
  );
  const level = b.level ? Number(b.level) : null;
  check(
    level === null
      ? !complete
      : Number.isInteger(level / 100) && level >= 800 && level <= 3500,
    "Escolha o rating, de 800 a 3500",
  );
  check(categories.includes(b.category), "Escolha o assunto");
  return [name, url.href, level, b.category];
}
export function questions(db) {
  const { sql } = db;
  // The panel may open before the app that creates this table is published.
  const ready = async () =>
    !!(await sql(
      "SELECT 1 FROM sqlite_master WHERE type='table' AND name='questions'",
    ).get());
  const repeated = async (url, except = 0) =>
    check(
      !(await sql(
        "SELECT 1 FROM questions WHERE url=? AND n<>? AND status<>?",
      ).get(url, except, REFUSED)),
      "Essa questão já foi enviada",
    );
  return {
    approved: async () =>
      sql(
        "SELECT n,name,url,level,category FROM questions WHERE status=? ORDER BY n",
      ).all(APPROVED),
    async suggest(user, b) {
      const data = fields(b, false);
      const { n } = await sql(
        "SELECT count(*) AS n FROM questions WHERE author=? AND date=?",
      ).get(user.id, day());
      check(n < 10, "Por hoje chega de sugestões, volte amanhã!", 429);
      await repeated(data[1]);
      await sql(
        "INSERT INTO questions(name,url,level,category,author,date,status) VALUES(?,?,?,?,?,?,?)",
      ).run(...data, user.id, day(), WAITING);
    },
    async all() {
      if (!(await ready())) return { ready: false, list: [] };
      return {
        ready: true,
        list: await sql(
          "SELECT n,questions.name,url,level,category,date,status,login FROM questions LEFT JOIN users ON users.id=author WHERE status<>? ORDER BY status,n DESC",
        ).all(REFUSED),
      };
    },
    waiting: async () =>
      (await ready())
        ? (
            await sql("SELECT count(*) AS n FROM questions WHERE status=?").get(
              WAITING,
            )
          ).n
        : 0,
    // Saving is approving, both for new ones and for suggestions.
    async save(b, author) {
      check(await ready(), "Publique a versão nova do app primeiro");
      const data = fields(b, true),
        n = Number(b.n) || 0;
      await repeated(data[1], n);
      const saved = n
        ? await sql(
            "UPDATE questions SET name=?,url=?,level=?,category=?,status=? WHERE n=?",
          ).run(...data, APPROVED, n)
        : await sql(
            "INSERT INTO questions(name,url,level,category,author,date,status) VALUES(?,?,?,?,?,?,?)",
          ).run(...data, author, day(), APPROVED);
      check(saved.changes, "Questão não encontrada", 404);
      return data[0];
    },
    async remove(n) {
      check(await ready(), "Publique a versão nova do app primeiro");
      const saved = await sql("UPDATE questions SET status=? WHERE n=?").run(
        REFUSED,
        Number(n),
      );
      check(saved.changes, "Questão não encontrada", 404);
    },
  };
}
