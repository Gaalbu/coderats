// Serve a página corrigida; o resto vem do ACaí que já está no ar.
import http from "node:http";
import fs from "node:fs";
const csp = "default-src 'self'; img-src 'self' data: https://userpic.codeforces.org https://userpic.codeforces.com; frame-ancestors 'none'; base-uri 'none'";
http.createServer(async (q, r) => {
  const path = q.url.split("?")[0];
  const file = "pagina" + (path === "/instalar" ? "/instalar.html" : path);
  if (path.startsWith("/instalar") || path.startsWith("/assets/instalar-"))
    if (fs.existsSync(file)) {
      console.log(path, q.headers["user-agent"]);
      r.setHeader("Content-Security-Policy", csp);
      r.setHeader("Content-Type", { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css" }[file.split(".").pop()]);
      return r.end(fs.readFileSync(file));
    }
  try {
    const a = await fetch("https://acai-maratona.vercel.app" + q.url);
    r.statusCode = a.status;
    for (const h of ["content-type", "content-security-policy"]) if (a.headers.get(h)) r.setHeader(h, a.headers.get(h));
    r.end(Buffer.from(await a.arrayBuffer()));
  } catch { r.statusCode = 502; r.end(); }
}).listen(4599);
