import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
// Avoid inheriting the operator's production database, proxy or backup directory.
export function testEnv(port, adminPort, path = ":memory:") {
  const env = {
    ...process.env,
    NODE_ENV: "test",
    DB: path,
    HOST: "127.0.0.1",
    PORT: port,
    ADMIN_PORT: adminPort,
    NODE_OPTIONS: "--import " + new URL("test-clock.js", import.meta.url),
  };
  for (const key of [
    "ADMIN_MODE",
    "ADMIN_ORIGIN",
    "ADMIN_IDENTITY",
    "APP_ORIGIN",
    "CF_ACCESS_TEAM",
    "CF_ACCESS_AUD",
    "BACKUP_DIR",
    "TURSO_DATABASE_URL",
    "TURSO_AUTH_TOKEN",
  ])
    delete env[key];
  return env;
}
// Speaks enough of the Turso protocol to test the cloud client offline.
export function fakeTurso(path, secret) {
  const db = new DatabaseSync(path),
    stored = new Map();
  const encode = (v) =>
    v === null
      ? { type: "null" }
      : typeof v === "number"
        ? Number.isInteger(v)
          ? { type: "integer", value: String(v) }
          : { type: "float", value: v }
        : typeof v === "string"
          ? { type: "text", value: v }
          : { type: "blob", base64: Buffer.from(v).toString("base64") };
  const decode = (v) =>
    v.type === "null"
      ? null
      : v.type === "integer"
        ? BigInt(v.value)
        : v.type === "blob"
          ? Buffer.from(v.base64, "base64")
          : v.value;
  function execute({ sql, sql_id, args = [] }) {
    sql ??= stored.get(sql_id);
    const s = db.prepare(sql);
    const cols = s.columns().map(({ name }) => ({ name }));
    const values = args.map(decode);
    const rows = cols.length ? s.all(...values) : [];
    const done = cols.length ? null : s.run(...values);
    return {
      cols,
      rows: rows.map((r) => Object.values(r).map(encode)),
      affected_row_count: Number(done?.changes || 0),
      last_insert_rowid: null,
    };
  }
  function batch({ steps }) {
    const step_results = [],
      step_errors = [];
    const holds = (c) =>
      !c ||
      (c.type === "ok"
        ? !!step_results[c.step]
        : c.type === "error"
          ? !!step_errors[c.step]
          : c.type === "not"
            ? !holds(c.cond)
            : c.type === "and"
              ? c.conds.every(holds)
              : c.type === "or"
                ? c.conds.some(holds)
                : !db.isTransaction);
    for (const { condition, stmt } of steps) {
      let result = null,
        error = null;
      if (holds(condition))
        try {
          result = execute(stmt);
        } catch (e) {
          error = { message: e.message, code: "SQLITE_ERROR" };
        }
      step_results.push(result);
      step_errors.push(error);
    }
    return { step_results, step_errors };
  }
  return createServer(async (req, res) => {
    if (req.headers.authorization !== "Bearer " + secret)
      return res.writeHead(401).end("{}");
    if (req.method === "GET") return res.end();
    const parts = [];
    for await (const p of req) parts.push(p);
    const { requests } = JSON.parse(Buffer.concat(parts));
    const results = requests.map((r) => {
      try {
        if (r.type === "store_sql") stored.set(r.sql_id, r.sql);
        const result =
          r.type === "execute"
            ? execute(r.stmt)
            : r.type === "batch"
              ? batch(r.batch)
              : undefined;
        return { type: "ok", response: { type: r.type, result } };
      } catch (e) {
        return {
          type: "error",
          error: { message: e.message, code: "SQLITE_ERROR" },
        };
      }
    });
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ baton: null, base_url: null, results }));
  }).on("close", () => db.close());
}
