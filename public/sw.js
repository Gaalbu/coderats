// Only answers when there is no connection. Everything else goes to the server,
// so nobody is ever stuck on an old version.
const page = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ACaí</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:18px;text-align:center;font:16px system-ui;background:#241a33;color:#f7f0ff"><h1 style="margin:0;font:700 22px monospace">Cadê a internet?</h1><a href="/" style="padding:16px 30px;border-radius:13px;background:#ffc93c;color:#2b1b05;font-weight:700;text-decoration:none">Tentar de novo</a></body></html>`;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(
    fetch(e.request).catch(
      () =>
        new Response(page, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
    ),
  );
});
