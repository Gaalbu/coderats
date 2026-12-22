// The complete app on this computer, with its own database file. Used for
// development and for playing on a private network.
import { once } from "node:events";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { createApp } from "./app.js";
import { operations } from "./operations.js";
import { adminServer } from "./admin-server.js";
import { reports } from "./reports.js";
import { privateAccess } from "./access.js";

const origin = process.env.APP_ORIGIN;
if (!origin && process.env.NODE_ENV === "production")
  throw Error("Defina APP_ORIGIN para usar HTTPS.");
const port = Number(process.env.PORT || 4173);
const path = process.env.DB || "treino.sqlite";
const access = privateAccess(process.env);
const db = await open(path);
await migrate(db);
const app = createApp(db, { origin, port });
const ops = operations(db, {
  backupDir:
    process.env.BACKUP_DIR ||
    (path === ":memory:"
      ? ""
      : join(dirname(resolve(path)), ".private", basename(path) + "-backups")),
});
const mime = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  json: "application/json",
  css: "text/css",
  woff2: "font/woff2",
  woff: "font/woff",
  svg: "image/svg+xml",
  png: "image/png",
  webmanifest: "application/manifest+json",
};
// The same headers Vercel sends with these files, set in vercel.json.
const { headers } = JSON.parse(await readFile("vercel.json", "utf8"));
async function files(path, res) {
  // Pages are asked for without ".html", as cleanUrls does on Vercel.
  const file =
    path === "/"
      ? "index.html"
      : path.slice(1) + (/^\/[\w-]+$/.test(path) ? ".html" : "");
  const content =
    /^([\w-]+\.(html|js|json)|assets\/[\w.-]+)$/.test(file) &&
    (await readFile("dist/" + file).catch(() => null));
  if (!content) return res.writeHead(404).end();
  for (const { key, value } of headers[0].headers) res.setHeader(key, value);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Type",
    mime[file.split(".").pop()] || "application/octet-stream",
  );
  res.end(content);
}
const panel = adminServer(db, access, ops, reports(db)).listen(
  access.port,
  "127.0.0.1",
);
ops.start();
const server = createServer((req, res) => {
  const path = req.url.split("?")[0];
  return path.startsWith("/api/") || path === "/healthz"
    ? app(req, res)
    : files(path, res);
}).listen(port, origin ? "127.0.0.1" : process.env.HOST || "0.0.0.0");
// Whoever imports this file may call both as soon as it is done.
await Promise.all([panel, server].map((s) => once(s, "listening")));
