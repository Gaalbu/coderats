import { check, digest, token } from "./accounts.js";
import { beeProblemId, beeReceiptError } from "./beecrowd.js";
import { readsReceipt } from "./bee-ocr.js";
import { civil, day } from "./dates.js";
import { isHard, worth } from "./training.js";

// A player can ask for a review, never set its result. A ticket belongs to
// one opt-in only. Cancelling invalidates an already open panel as well.
export function beeProof(receipt, code) {
  const error = beeReceiptError(receipt, code);
  check(!error, error);
  const { run, submittedAt } = receipt;
  const share = receipt.share === true;
  return {
    run,
    submittedAt,
    date: day(new Date(submittedAt * 1000)),
    review: share ? "pending" : null,
    ticket: share ? token() : null,
  };
}

const pending =
  "source='beecrowd' AND beeReview='pending' AND logs.photo IS NOT NULL AND verifiedBy IS NULL";
const settled = "(beeReview IN ('approved','auto') OR verifiedBy IS NOT NULL)";
const changed = "O pedido mudou ou já foi conferido. Atualize a lista";

const earlier = `(SELECT count(*) FROM logs AS o WHERE o.id=logs.id AND o.credited=1
  AND o.recordedOn=logs.recordedOn AND o.rowid<logs.rowid) AS earlier`;
// Older photos have no saved award. Use the same rule as confirmLog.
const fullXp = (log) =>
  log.beeFullXp ?? worth(log.earlier, true, isHard(log.level, log.rating));

export function beeReviews(db) {
  const { sql } = db;
  // The local panel can be updated before the public app migrates its DB.
  const ready = async () =>
    !!(await sql(
      "SELECT 1 FROM pragma_table_info('logs') WHERE name='beeReview'",
    ).get());
  // Does what the admin would do: read the row in the screenshot. Run numbers
  // only grow, so one that disagrees with settled runs goes to a person.
  async function automatic(photo, { run, code, submittedAt }) {
    const conflict = await sql(
      `SELECT 1 FROM logs WHERE source='beecrowd' AND ${settled} AND (beeRun=? OR hash=?
         OR (beeRun<? AND submittedAt>?) OR (beeRun>? AND submittedAt<?)) LIMIT 1`,
    ).get(
      run,
      digest(photo),
      run,
      submittedAt + 86400,
      run,
      submittedAt - 86400,
    );
    return !conflict && readsReceipt(photo, { run, code, submittedAt });
  }
  return {
    automatic,
    async request(user, { n, receipt, cancel }) {
      check(Number.isSafeInteger(n), "Registro inválido");
      if (cancel === true) {
        const result = await sql(
          `UPDATE logs SET beeReview=NULL,beeTicket=NULL WHERE id=? AND rowid=? AND ${pending}`,
        ).run(user.id, n);
        check(result.changes, changed, 409);
        return;
      }
      check(receipt?.share === true, "Autorize o acesso do admin à captura");
      const log = await sql(
        "SELECT url,date,logs.photo,level,rating,xp,credited,beeFullXp," +
          earlier +
          " FROM logs JOIN users USING(id) WHERE id=? AND logs.rowid=? AND source='beecrowd' AND logs.photo IS NOT NULL AND verifiedBy IS NULL",
      ).get(user.id, n);
      check(log, "Não encontrei esse registro com foto");
      const proof = beeProof(receipt, beeProblemId(log.url));
      check(
        [proof.date, civil(new Date(proof.submittedAt * 1000))].includes(
          log.date,
        ),
        "A submissão precisa ser do dia desse treino",
      );
      const auto = await automatic(log.photo, receipt);
      const saved = await sql(
        "UPDATE OR IGNORE logs SET beeRun=?,submittedAt=?,beeReview=?,beeTicket=?,xp=? WHERE id=? AND rowid=? AND (beeReview IS NULL OR beeReview='declined') AND verifiedBy IS NULL",
      ).run(
        proof.run,
        proof.submittedAt,
        auto ? "auto" : "pending",
        auto ? null : proof.ticket,
        auto && log.credited ? Math.max(log.xp, fullXp(log)) : log.xp,
        user.id,
        n,
      );
      check(
        saved.changes,
        "Você já usou essa submissão ou já pediu a conferência",
        409,
      );
    },
    async waiting() {
      if (!(await ready())) return 0;
      return (
        await sql(`SELECT count(*) AS n FROM logs WHERE ${pending}`).get()
      ).n;
    },
    async list() {
      if (!(await ready())) return { ready: false, list: [] };
      const list = await sql(
        `SELECT logs.rowid AS n,login,title,date,submittedAt,beeTicket AS ticket
           FROM logs JOIN users USING(id) WHERE ${pending} ORDER BY logs.rowid`,
      ).all();
      return { ready: true, list };
    },
    async photo({ n, ticket }) {
      check(
        Number.isSafeInteger(n) && typeof ticket === "string",
        "Pedido inválido",
      );
      const log = await sql(
        `SELECT photo FROM logs WHERE rowid=? AND beeTicket=? AND ${pending}`,
      ).get(n, ticket);
      check(log, changed, 404);
      return {
        photo: "data:image/jpeg;base64," + log.photo.toString("base64"),
      };
    },
    async decide(session, { n, ticket, approve, run }) {
      check(
        Number.isSafeInteger(n) &&
          typeof ticket === "string" &&
          typeof approve === "boolean",
        "Pedido inválido",
      );
      const log = await sql(
        `SELECT login,beeRun,level,rating,xp,beeFullXp,credited,
          ${earlier}
         FROM logs JOIN users USING(id) WHERE logs.rowid=? AND beeTicket=? AND ${pending}`,
      ).get(n, ticket);
      check(log, changed, 409);
      check(
        !approve || run === log.beeRun,
        "O número da captura não confere com o informado",
      );
      const full = fullXp(log);
      const [saved] = await db.batch([
        [
          `UPDATE OR IGNORE logs SET beeReview=?,beeTicket=NULL,xp=? WHERE rowid=? AND beeTicket=? AND ${pending}`,
          approve ? "approved" : "declined",
          approve && log.credited ? Math.max(log.xp, full) : log.xp,
          n,
          ticket,
        ],
        [
          "INSERT INTO audit SELECT ?,?,?,?,'' WHERE changes()=1",
          Date.now(),
          approve
            ? "AC do beecrowd conferido"
            : "Comprovante do beecrowd recusado",
          session.login,
          log.login + " · registro " + n,
        ],
      ]);
      check(
        saved.changes,
        "Pedido encerrado ou submissão ou foto já conferida em outro registro",
        409,
      );
    },
  };
}
