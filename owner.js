// Gives the panel to an existing account. Uses the cloud when it is configured.
import { existsSync } from "node:fs";
import { open, cloud } from "./db.js";
const path = process.env.DB || "treino.sqlite",
  remote = !!process.env.TURSO_DATABASE_URL;
const login = process.argv[2]?.toLowerCase();
if (!login || (!remote && !existsSync(path)))
  throw Error("Use npm run admin:owner -- usuario, após criar a conta.");
const db = remote ? await cloud() : await open(path);
try {
  const current = await db.sql("SELECT login FROM users WHERE admin=1").get();
  if (current && current.login !== login)
    throw Error("Já existe um administrador. Nenhuma conta foi alterada.");
  if (!current) {
    // The database itself refuses a second administrator.
    const [update] = await db.batch([
      [
        "UPDATE users SET admin=1 WHERE login=? AND suspended=0 AND secret IS NOT NULL",
        login,
      ],
      [
        "INSERT INTO audit SELECT ?,?,?,login,'' FROM users WHERE admin=1",
        Date.now(),
        "Administrador definido",
        "servidor",
      ],
    ]);
    if (!update.changes)
      throw Error("Confira o usuário. É preciso uma conta ativa já cadastrada.");
  }
  console.log(
    "Acesso administrativo confirmado para @" +
      login +
      (remote ? " na nuvem" : " em " + path),
  );
} finally {
  db.close();
}
