// Only after the operator has checked ownership. Never trust ?user= on a redirect.
import { existsSync } from "node:fs";
import { open, cloud } from "../db.js";
import { linkBee } from "../bee-api.js";

const [login, id, target, extra] = process.argv.slice(2);
const path = process.env.DB || "treino.sqlite";
if (!login || !id || extra || !["--local", "--cloud"].includes(target))
  throw Error(
    "Use node scripts/link-beecrowd.js login ID-ou-off --local ou --cloud",
  );
if (target === "--local" && !existsSync(path))
  throw Error("Banco local não encontrado");
const db = target === "--cloud" ? await cloud() : await open(path);
try {
  await linkBee(db, login.toLowerCase(), id);
  console.log("Vínculo do beecrowd atualizado para @" + login + " " + target);
} finally {
  db.close();
}
