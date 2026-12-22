import { JSDOM } from "jsdom";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import QRCode from "qrcode";

const url = process.argv[2];
if (!url) throw Error("Passe o endereço do servidor local.");
const qr = await QRCode.toDataURL(url, {
  width: 420,
  margin: 3,
  color: { dark: "#0c2554" },
});
writeFileSync("qr.png", Buffer.from(qr.split(",")[1], "base64"));
const file = (ext) =>
  readFileSync(
    "dist/assets/" +
      readdirSync("dist/assets").find(
        (s) => s.startsWith("index-") && s.endsWith(ext),
      ),
    "utf8",
  );
const w = new JSDOM(readFileSync("dist/index.html", "utf8"), {
  runScripts: "outside-only",
  url,
}).window;
w.fetch = async () =>
  Response.json({ error: "Entre na sua conta" }, { status: 401 });
w.eval(file(".js"));
await new Promise((r) => setTimeout(r, 80));
const css = file(".css")
  .replace(/\d+d?vh/g, "0px")
  .replace(
    /url\(\/(assets\/[^)]+)\)/g,
    (_, f) =>
      "url(data:font/woff2;base64," +
      readFileSync("dist/" + f).toString("base64") +
      ")",
  );
writeFileSync(
  "demo.html",
  `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>${css}
:root,body{background:transparent}body{display:flex;align-items:center;justify-content:center;gap:24px;flex-wrap:wrap}#app{min-height:0;border:1px solid var(--border);border-radius:24px;padding-bottom:0;margin:0;max-width:390px;pointer-events:none;color:var(--ink);font-family:'DM Sans'}nav{position:static;margin-top:16px;border-radius:22px}aside{color:var(--foreground);text-align:center;font:15px var(--font-sans);max-width:230px}aside img{display:block;width:205px;border-radius:16px;margin:15px auto}aside a{display:block;font-size:13px;color:var(--foreground)}
</style><body>${w.document.querySelector("#app").outerHTML}<aside><strong>Teste no Samsung</strong><img alt="QR Code" src="${qr}"><a href="${url}">${url}</a></aside></body></html>`,
);
w.close();
