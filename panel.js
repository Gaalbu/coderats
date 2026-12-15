// The private panel alone, on this computer, over the cloud database. The app
// keeps running without it.
import { cloud } from "./db.js";
import { operations } from "./operations.js";
import { adminServer } from "./admin-server.js";
import { reports } from "./reports.js";
import { privateAccess } from "./access.js";
const access = privateAccess(process.env);
const db = await cloud();
const ops = operations(db, {
  backupDir: process.env.BACKUP_DIR || ".private/nuvem-backups",
  appUrl: process.env.APP_URL,
});
adminServer(db, access, ops, reports(db)).listen(
  access.port,
  "127.0.0.1",
  () => {
    ops.start();
    console.log("Painel aberto em " + access.origin);
  },
);
