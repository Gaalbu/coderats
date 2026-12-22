// Creates or updates every table. Safe to run again on an existing database.
const columns = {
  users: {
    titleBadge: "TEXT",
    tour: "INTEGER DEFAULT 0",
    // "cf" follows Codeforces, "own" moves with each solution.
    ratingFrom: "TEXT",
    ratingAt: "INTEGER",
    // Time of the daily reminder, "off", or nothing while never answered.
    reminder: "TEXT",
    login: "TEXT",
    joined: "TEXT",
    verified: "TEXT",
    atHandle: "TEXT",
    atVerified: "TEXT",
    // Bound by the operator only after confirming who owns the account.
    beeUser: "TEXT",
    // Authorized on cses.fi. The token stays out of every answer.
    csesUser: "TEXT",
    csesId: "INTEGER",
    csesToken: "TEXT",
    csesExpires: "INTEGER",
    // Last time the waiting photos were compared with the judges.
    settledAt: "INTEGER",
    atChallenge: "TEXT",
    atExpires: "INTEGER",
    challenge: "TEXT",
    expiresAt: "INTEGER",
    secret: "TEXT",
    avatar: "TEXT DEFAULT ''",
    photo: "BLOB",
    photoKey: "TEXT",
    admin: "INTEGER DEFAULT 0",
    suspended: "INTEGER NOT NULL DEFAULT 0",
  },
  logs: {
    // Full for a confirmed solution, half for a photo. Older ones keep it all.
    xp: "INTEGER NOT NULL DEFAULT 10",
    method: "TEXT",
    // Answer to "Como foi?": 1 easy, 2 right, 3 hard.
    feel: "INTEGER",
    reviewOn: "TEXT",
    recordedOn: "TEXT",
    submittedAt: "INTEGER",
    submission: "INTEGER",
    // Last time CSES was asked about this photo, so all of them get a turn.
    checkedAt: "INTEGER",
    // Keep beecrowd numbers separate from Codeforces and AtCoder.
    beeRun: "INTEGER",
    beeReview: "TEXT",
    beeTicket: "TEXT",
    beeFullXp: "INTEGER",
    credited: "INTEGER NOT NULL DEFAULT 1",
    verifiedBy: "TEXT",
    attempt: "TEXT",
    category: "TEXT DEFAULT 'Outros'",
    tags: "TEXT DEFAULT '[]'",
    url: "TEXT DEFAULT ''",
    level: "INTEGER",
    source: "TEXT DEFAULT 'Manual'",
  },
  sessions: {
    sid: "TEXT",
    device: "TEXT",
    created: "INTEGER",
    seen: "INTEGER",
  },
  feedback: { target: "TEXT" },
};
const tables = `
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT,room TEXT,rating INTEGER,handle TEXT);
CREATE TABLE IF NOT EXISTS logs(id TEXT,date TEXT,title TEXT,photo BLOB,hash TEXT, UNIQUE(id,title), UNIQUE(id,hash));
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,id TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS practice(id TEXT,title TEXT,category TEXT,url TEXT,last TEXT,tries INTEGER,PRIMARY KEY(id,title));
CREATE TABLE IF NOT EXISTS friends(sender TEXT,recipient TEXT,accepted INTEGER DEFAULT 0,PRIMARY KEY(sender,recipient));
CREATE TABLE IF NOT EXISTS invites(key TEXT PRIMARY KEY,sender TEXT,room TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS teams(code TEXT PRIMARY KEY,owner TEXT,name TEXT,badge BLOB);
CREATE TABLE IF NOT EXISTS events(id TEXT,date TEXT,time TEXT,kind TEXT,detail TEXT,device TEXT);
CREATE TABLE IF NOT EXISTS feedback(n INTEGER PRIMARY KEY,id TEXT,date TEXT,time TEXT,kind TEXT,message TEXT,done INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS questions(n INTEGER PRIMARY KEY,name TEXT NOT NULL,url TEXT NOT NULL,level INTEGER,category TEXT,author TEXT,date TEXT,status INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS history(id TEXT PRIMARY KEY,handle TEXT,at INTEGER,codes TEXT);
CREATE TABLE IF NOT EXISTS admin_sessions(sid TEXT PRIMARY KEY,hash TEXT UNIQUE NOT NULL,id TEXT NOT NULL,device TEXT,created INTEGER,seen INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS audit(at INTEGER,event TEXT,actor TEXT,target TEXT,device TEXT);
CREATE TABLE IF NOT EXISTS pulse(minute INTEGER PRIMARY KEY,failures INTEGER DEFAULT 0,loginFailures INTEGER DEFAULT 0,denied INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS attempts(who TEXT,at INTEGER);
CREATE TABLE IF NOT EXISTS bee_requests(at INTEGER);
CREATE TABLE IF NOT EXISTS strikes(ip TEXT,login TEXT,place TEXT,device TEXT,tries INTEGER,blocked INTEGER,streak INTEGER,first INTEGER,last INTEGER,until INTEGER,PRIMARY KEY(ip,login,place))`;
const finish = `
UPDATE logs SET recordedOn=date WHERE recordedOn IS NULL;
UPDATE sessions SET sid=lower(hex(randomblob(16))) WHERE sid IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS confirmed_profiles ON users(verified COLLATE NOCASE);
CREATE UNIQUE INDEX IF NOT EXISTS confirmed_atcoder ON users(atVerified COLLATE NOCASE);
CREATE UNIQUE INDEX IF NOT EXISTS confirmed_cses ON users(csesId);
CREATE UNIQUE INDEX IF NOT EXISTS confirmed_beecrowd ON users(beeUser);
CREATE UNIQUE INDEX IF NOT EXISTS confirmed_submissions ON logs(submission) WHERE verifiedBy IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS one_submission ON logs(id,submission);
CREATE UNIQUE INDEX IF NOT EXISTS bee_runs ON logs(id,beeRun) WHERE beeRun IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS settled_bee_runs ON logs(beeRun) WHERE beeRun IS NOT NULL AND (beeReview IN ('approved','auto') OR verifiedBy IS NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS settled_bee_photos ON logs(hash) WHERE source='beecrowd' AND hash IS NOT NULL AND (beeReview IN ('approved','auto') OR verifiedBy IS NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS log_attempts ON logs(id,attempt);
CREATE INDEX IF NOT EXISTS credited_logs ON logs(id,date,category,xp) WHERE credited=1;
CREATE UNIQUE INDEX IF NOT EXISTS logins ON users(login);
CREATE UNIQUE INDEX IF NOT EXISTS owner ON users(admin) WHERE admin=1;
CREATE UNIQUE INDEX IF NOT EXISTS session_ids ON sessions(sid);
CREATE INDEX IF NOT EXISTS event_dates ON events(date);
CREATE INDEX IF NOT EXISTS audit_time ON audit(at);
CREATE INDEX IF NOT EXISTS attempt_times ON attempts(who,at);
INSERT OR IGNORE INTO teams(code,owner,name) SELECT room,min(id),'Equipe de '||min(name) FROM users WHERE room IS NOT NULL AND login IS NOT NULL GROUP BY room`;
const steps = (text) => text.split(";").map((q) => [q.trim()]);
export const fieldsOf = async (db, table) =>
  (await db.sql("PRAGMA table_info(" + table + ")").all()).map((c) => c.name);
export async function migrate(db) {
  await db.batch(steps(tables));
  const missing = [];
  for (const [table, fields] of Object.entries(columns)) {
    const old = await fieldsOf(db, table);
    for (const [name, type] of Object.entries(fields))
      if (!old.includes(name))
        missing.push([`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`]);
  }
  await db.batch([...missing, ...steps(finish)]);
}

// Sessions, invites and counters are left out of copies: nobody should be able
// to sign in with something taken from a backup.
const copied = {
  users: 8,
  logs: 8,
  teams: 8,
  practice: 400,
  friends: 400,
  events: 400,
  feedback: 400,
  questions: 400,
  audit: 400,
};
// Keeps row numbers, since the app uses them to point at entries and teams.
export async function copy(from, to) {
  await migrate(to);
  const totals = {};
  for (const [table, size] of Object.entries(copied)) {
    const fields = await fieldsOf(from, table);
    const known = await fieldsOf(to, table);
    // Older files may not have every table yet.
    if (!fields.length) continue;
    const unknown = fields.filter((f) => !known.includes(f));
    if (unknown.length)
      throw Error("Coluna desconhecida em " + table + ": " + unknown);
    const insert = `INSERT INTO ${table}(rowid,${fields}) VALUES(${"?,".repeat(fields.length)}?)`;
    let last = 0;
    totals[table] = 0;
    for (;;) {
      const rows = await from
        .sql(
          `SELECT rowid AS row_number,${fields} FROM ${table} WHERE rowid>? ORDER BY rowid LIMIT ${size}`,
        )
        .all(last);
      if (!rows.length) break;
      await to.batch(
        rows.map((r) => [insert, r.row_number, ...fields.map((f) => r[f])]),
      );
      last = rows.at(-1).row_number;
      totals[table] += rows.length;
    }
  }
  await to
    .sql(
      "UPDATE users SET challenge=NULL,expiresAt=NULL,atChallenge=NULL,atExpires=NULL WHERE challenge IS NOT NULL OR atChallenge IS NOT NULL",
    )
    .run();
  return totals;
}
