// One async interface for the SQLite file on this computer and for Turso.
const buffer = (v) =>
  v instanceof ArrayBuffer || (v instanceof Uint8Array && !Buffer.isBuffer(v))
    ? Buffer.from(v)
    : v;
const object = (entries) =>
  Object.fromEntries(entries.map(([k, v]) => [k, buffer(v)]));
const value = (v) => (typeof v === "boolean" ? +v : (v ?? null));

async function local(path) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(path, { timeout: 5000 });
  const execute = ([q, ...args]) => {
    const statement = db.prepare(q);
    if (!statement.columns().length)
      return { rows: [], changes: Number(statement.run(...args).changes) };
    const rows = statement.all(...args).map((r) => object(Object.entries(r)));
    return { rows, changes: 0 };
  };
  return {
    execute,
    batch(list, mode) {
      db.exec(mode === "read" ? "BEGIN" : "BEGIN IMMEDIATE");
      try {
        const results = list.map(execute);
        db.exec("COMMIT");
        return results;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    close: () => db.close(),
  };
}
// The errors of a connection, which may come one inside the other.
const failures = (e) =>
  e ? [e.code, ...[e.cause, ...(e.errors || [])].flatMap(failures)] : [];
// Nobody was found on the other side, so the request never left.
const unsent = [
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
];
// The connection fell in the middle, and the request may have arrived.
const cut = ["ECONNRESET", "ETIMEDOUT", "EPIPE", "UND_ERR_SOCKET"];
// Short drops pass unnoticed. A write is only sent again when it surely did not
// arrive, or it could count twice. What fails in the end is `unreachable`.
const pauses = [300, 1200];
async function insist(read, send) {
  for (let i = 0; ; i++)
    try {
      return await send();
    } catch (e) {
      const codes = failures(e),
        left = codes.some((code) => cut.includes(code));
      if (!left && !codes.some((code) => unsent.includes(code))) throw e;
      if (i === pauses.length || (left && !read))
        throw Object.assign(e, { unreachable: true });
      await new Promise((next) => setTimeout(next, pauses[i]));
    }
}
async function remote(url, authToken) {
  // This client is plain JavaScript over HTTPS, with no native binary.
  const { createClient } = await import("@libsql/client/http");
  const client = createClient({ url, authToken });
  const result = ({ columns, rows, rowsAffected }) => ({
    changes: rowsAffected,
    rows: rows.map((row) => object(columns.map((c, i) => [c, row[i]]))),
  });
  const statement = ([sql, ...args]) => ({ sql, args });
  return {
    execute: async (q) =>
      result(
        await insist(/^\s*SELECT\b/i.test(q[0]), () =>
          client.execute(statement(q)),
        ),
      ),
    batch: async (list, mode) =>
      (
        await insist(mode === "read", () =>
          client.batch(list.map(statement), mode),
        )
      ).map(result),
    close: () => client.close(),
  };
}
export async function open(path, secret) {
  const db = await (secret ? remote(path, secret) : local(path));
  const safe = ([q, ...args]) => [q, ...args.map(value)];
  const execute = async (q, args) => db.execute(safe([q, ...args]));
  return {
    sql: (q) => ({
      get: async (...args) => (await execute(q, args)).rows[0],
      all: async (...args) => (await execute(q, args)).rows,
      run: (...args) => execute(q, args),
    }),
    // All statements succeed together or none does, in a single round trip.
    batch: async (list) => db.batch(list.map(safe), "write"),
    // Several reads of the same moment, also in one round trip.
    read: async (list) => db.batch(list.map(safe), "read"),
    close: () => db.close(),
  };
}
// The cloud database, required by everything that serves real players.
export async function cloud(env = process.env) {
  const url = env.TURSO_DATABASE_URL,
    secret = env.TURSO_AUTH_TOKEN;
  if (!/^(libsql:|https:|http:\/\/127\.0\.0\.1:)/.test(url || "") || !secret)
    throw Error("Defina TURSO_DATABASE_URL e TURSO_AUTH_TOKEN.");
  return open(url, secret);
}
