import { mkdir, rename, chmod, rm, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { day, shift } from "./dates.js";
import { token, check, newRescue } from "./accounts.js";
import { open } from "./db.js";
import { copy, fieldsOf } from "./schema.js";

const minute = 60000;
const tick = () => Math.floor(Date.now() / minute);
// Failure counters, shared by the app and the panel through the database.
export async function mark(db, kind) {
  if (!["failures", "loginFailures", "denied"].includes(kind))
    throw Error("Métrica inválida");
  await db
    .sql(
      `INSERT INTO pulse(minute,${kind}) VALUES(?,1) ON CONFLICT(minute) DO UPDATE SET ${kind}=${kind}+1`,
    )
    .run(tick());
}
// Everything the private panel does. backupDir is a folder on this computer and
// appUrl is the public address to watch, when there is one.
export function operations(db, { backupDir, appUrl } = {}) {
  const { sql } = db;
  const entry = (event, actor = "", target = "", device = "") => [
    "INSERT INTO audit VALUES(?,?,?,?,?)",
    Date.now(),
    event,
    actor,
    target,
    device,
  ];
  // Without internet the same error would come every few seconds, so only the
  // moment it falls and the moment it is back are told.
  let away = false;
  function reached(yes) {
    if (away === !yes) return;
    away = !yes;
    console.log(
      new Date().toLocaleTimeString("pt-BR") +
        (yes
          ? " · O banco voltou a responder"
          : " · Sem conexão com o banco. Confira a internet, o painel volta sozinho"),
    );
  }
  const audit = (...details) => db.batch([entry(...details)]);
  async function denied(device) {
    await mark(db, "denied");
    // Bound rejected-access logs even during a burst.
    const now = await sql("SELECT denied FROM pulse WHERE minute=?").get(
      tick(),
    );
    if (now?.denied <= 5) await audit("Acesso recusado", "", "", device);
  }
  const clean = () =>
    db.batch([
      ["DELETE FROM pulse WHERE minute<=?", tick() - 1440],
      ["DELETE FROM admin_sessions WHERE expires<=?", Date.now()],
      ["DELETE FROM audit WHERE at<?", Date.now() - 90 * 86400000],
      ["DELETE FROM strikes WHERE last<?", Date.now() - 30 * 86400000],
    ]);
  const copies = {
    enabled: !!backupDir,
    busy: false,
    last: null,
    failed: false,
  };
  async function snapshot(manual = false, actor = "") {
    check(backupDir, "Backup indisponível neste ambiente");
    check(!copies.busy, "Backup em andamento", 409);
    const date = day(),
      dest = join(backupDir, "acai-" + date + ".sqlite"),
      temp = join(backupDir, "." + token() + ".sqlite");
    copies.busy = true;
    try {
      await mkdir(backupDir, { recursive: true, mode: 0o700 });
      if (!manual) {
        const existing = await stat(dest).catch(() => null);
        if (existing?.isFile() && existing.size > 0) {
          copies.last = existing.mtimeMs;
          copies.failed = false;
          return;
        }
      }
      const file = await open(temp);
      try {
        await copy(db, file);
        const { quick_check } = await file.sql("PRAGMA quick_check").get();
        if (quick_check !== "ok") throw Error("Backup inválido");
      } finally {
        file.close();
      }
      await chmod(temp, 0o600);
      await rename(temp, dest);
      copies.last = Date.now();
      const oldest = shift(date, -6);
      for (const name of await readdir(backupDir)) {
        const found = /^acai-(\d{4}-\d\d-\d\d)\.sqlite$/.exec(name);
        if (found && found[1] < oldest) await rm(join(backupDir, name));
      }
      copies.failed = false;
      await audit("Backup verificado", actor || "sistema");
    } catch (e) {
      copies.failed = true;
      if (e.unreachable) reached(false);
      else {
        console.error("Falha no backup do ACaí:", e.message);
        await audit("Falha no backup", actor || "sistema").catch(() => {});
      }
      throw Object.assign(
        Error(
          "Falha no backup. Confira a conexão, o espaço e as permissões da pasta.",
        ),
        { status: 503 },
      );
    } finally {
      copies.busy = false;
      await rm(temp, { force: true }).catch(() => {});
    }
  }
  async function maintain() {
    try {
      await clean();
      reached(true);
    } catch (e) {
      // The next round, in ten minutes, takes care of the backup as well.
      if (e.unreachable) return reached(false);
      console.error("Falha na limpeza:", e.message);
    }
    if (
      backupDir &&
      !copies.busy &&
      (!copies.last || day(new Date(copies.last)) !== day() || copies.failed)
    )
      await snapshot().catch(() => {});
  }
  let timer;
  function start() {
    maintain();
    timer = setInterval(maintain, 10 * minute);
    timer.unref();
  }
  const reachable = () =>
    appUrl
      ? fetch(appUrl + "/healthz", { signal: AbortSignal.timeout(8000) }).then(
          (r) => r.ok,
          () => false,
        )
      : null;
  async function status() {
    const [online, [day1, recent, waiting]] = await Promise.all([
      reachable(),
      db.read([
        [
          "SELECT SUM(failures) AS errors FROM pulse WHERE minute>?",
          tick() - 1440,
        ],
        [
          "SELECT sum(denied) AS denied,sum(loginFailures) AS attempts,sum(failures) AS faults FROM pulse WHERE minute>?",
          tick() - 10,
        ],
        [
          "SELECT count(*) AS n,coalesce(sum(kind='Denúncia'),0) AS reports FROM feedback WHERE done=0",
        ],
      ]),
    ]);
    const { denied, attempts, faults } = recent.rows[0];
    const alerts = [];
    if (online === false) alerts.push("O app não respondeu em " + appUrl);
    if (denied)
      alerts.push(denied + " acesso(s) recusado(s) ao painel em 10 min");
    if (attempts >= 5)
      alerts.push(attempts + " logins recusados no app em 10 min");
    if (faults) alerts.push(faults + " erro(s) do servidor em 10 min");
    if (copies.failed)
      alerts.push("Falha no backup. Verifique o armazenamento.");
    return {
      online,
      appUrl,
      errors: day1.rows[0].errors || 0,
      alerts,
      backup: { ...copies },
      pending: waiting.rows[0].n,
      reports: waiting.rows[0].reports,
    };
  }
  async function overview(session) {
    const active = (table) => [
      `SELECT sid,login,device,created,seen,expires FROM ${table} JOIN users USING(id) WHERE expires>? ORDER BY seen DESC`,
      Date.now(),
    ];
    const [info, [users, panel, app, history, strikes]] = await Promise.all([
      status(),
      db.read([
        [
          "SELECT login,name,suspended,admin FROM users WHERE login IS NOT NULL ORDER BY login",
        ],
        active("admin_sessions"),
        active("sessions"),
        ["SELECT * FROM audit ORDER BY rowid DESC LIMIT 120"],
        [
          "SELECT ip,login,place,device,tries,blocked,first,last,until,EXISTS(SELECT 1 FROM users WHERE users.login=strikes.login) AS known FROM strikes ORDER BY last DESC,login DESC LIMIT 200",
        ],
      ]),
    ]);
    return {
      users: users.rows,
      sessions: [
        ...panel.rows.map((s) => ({
          ...s,
          panel: true,
          current: s.sid === session.sid,
        })),
        ...app.rows,
      ],
      audit: history.rows,
      strikes: strikes.rows,
      ...info,
    };
  }
  // Each change is saved together with its line in the history.
  async function moderate(session, action, b) {
    if (action === "release") {
      await db.batch([
        ["UPDATE strikes SET streak=0,until=0 WHERE ip=?", String(b.ip)],
        entry("Espera liberada", session.login, String(b.ip).slice(0, 60)),
      ]);
      return;
    }
    if (action === "revoke") {
      const table = b.panel === true ? "admin_sessions" : "sessions";
      const s = await sql(
        `SELECT login FROM ${table} JOIN users USING(id) WHERE sid=?`,
      ).get(String(b.sid));
      check(s, "Sessão encerrada", 404);
      check(
        table !== "admin_sessions" || session.sid !== b.sid,
        "Use Sair para fechar esta sessão",
      );
      await db.batch([
        [`DELETE FROM ${table} WHERE sid=?`, String(b.sid)],
        entry(
          b.panel ? "Sessão do painel encerrada" : "Sessão do app encerrada",
          session.login,
          s.login,
        ),
      ]);
      return;
    }
    const target = await sql(
      "SELECT id,admin,login FROM users WHERE login=?",
    ).get(String(b.login));
    check(target, "Usuário não encontrado", 404);
    if (action === "revokeAll") {
      await db.batch([
        ["DELETE FROM sessions WHERE id=?", target.id],
        entry("Sessões do app encerradas", session.login, target.login),
      ]);
      return;
    }
    check(
      !target.admin && typeof b.suspended === "boolean",
      "Alteração não permitida",
      403,
    );
    await db.batch([
      [
        "UPDATE users SET suspended=? WHERE id=? AND admin=0",
        b.suspended,
        target.id,
      ],
      ...(b.suspended
        ? [
            ["DELETE FROM sessions WHERE id=?", target.id],
            ["DELETE FROM invites WHERE sender=?", target.id],
          ]
        : []),
      entry(
        b.suspended ? "Conta suspensa" : "Conta reativada",
        session.login,
        target.login,
      ),
    ]);
  }
  // For whoever lost the password and has no code of their own. It shows only
  // now, and it is up to the administrator to know who is asking.
  async function rescue(session, { login }) {
    check(
      (await fieldsOf(db, "rescue")).length,
      "Publique a versão nova do app primeiro",
    );
    const target = await sql(
      "SELECT id,admin,suspended,login FROM users WHERE login=?",
    ).get(String(login));
    check(target, "Usuário não encontrado", 404);
    check(
      !target.admin && !target.suspended,
      "Essa conta não pode receber um código",
    );
    const { code, save } = newRescue(target.id, "admin");
    await db.batch([
      save,
      entry("Código de senha criado", session.login, target.login),
    ]);
    return { code };
  }
  return {
    start,
    reached,
    snapshot,
    overview,
    audit,
    denied,
    moderate,
    rescue,
    status,
    stop: () => clearInterval(timer),
  };
}
