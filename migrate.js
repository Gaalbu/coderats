// Prepares the cloud tables. Runs on each production deploy and by hand.
import { cloud } from "./db.js";
import { migrate } from "./schema.js";
if (process.env.VERCEL && process.env.VERCEL_ENV !== "production")
  console.log("Prévia: o banco de produção não foi alterado.");
else {
  const db = await cloud();
  await migrate(db);
  db.close();
  console.log("Banco na nuvem pronto.");
}
