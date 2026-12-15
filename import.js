// Copies a local database into an empty cloud one. The local file is only read.
import { existsSync } from "node:fs";
import { open, cloud } from "./db.js";
import { copy, migrate } from "./schema.js";
const path = process.argv[2] || "treino.sqlite";
if (!existsSync(path)) throw Error("Não achei o banco " + path);
const to = await cloud();
await migrate(to);
if (await to.sql("SELECT 1 FROM users LIMIT 1").get())
  throw Error("O banco na nuvem já tem contas. Nada foi copiado.");
const from = await open(path);
console.log("Copiado:", await copy(from, to));
from.close();
to.close();
