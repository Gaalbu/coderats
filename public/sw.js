// Opens the app without a network, with the last version and the last lists
// this device saw. The network comes first, so nobody is ever stuck on an old
// version: what was saved only answers while it is away, broken or too slow.
const PATIENCE = 3000;
// The Android app covers the page with an error of its own (shell/index.html)
// when a request that the browser made by itself fails.
const inApp = /; wv\)/.test(self.navigator.userAgent);
const LISTS = "listas";
const lists = [
  "/api/catalog",
  "/api/questions",
  "/api/contests",
  "/api/history",
];
const page = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ACaí</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:18px;text-align:center;font:16px system-ui;background:#241a33;color:#f7f0ff"><h1 style="margin:0;font:700 22px monospace">Cadê a internet?</h1><a href="/" style="padding:16px 30px;border-radius:13px;background:#ffc93c;color:#2b1b05;font-weight:700;text-decoration:none">Tentar de novo</a></body></html>`;
const nothing = () =>
  new Response(page, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });

// Each version of the app has its own cache, the newest first. The page enters
// last, so a cache that has it has everything the page asks for.
const versions = async () =>
  (await caches.keys())
    .filter((name) => name.startsWith("app-"))
    .sort()
    .reverse();
async function saved(path) {
  for (const name of await versions()) {
    const found = await (await caches.open(name)).match(path);
    if (found) return found;
  }
}
const savedPage = () => saved("/");
async function savePage(response) {
  const html = await response.clone().text();
  const files = [
    ...html.matchAll(/(?:src|href)="(\/(?:assets\/|tema\.js)[^"]*)"/g),
  ].map((m) => m[1]);
  // The page of a wi-fi that asks to sign in, for example, is not the app.
  if (!files.some((f) => /^\/assets\/index-.+\.js$/.test(f))) return;
  const last = await savedPage();
  if (last && (await last.text()) === html) return;
  const old = await versions();
  const name = "app-" + Date.now();
  const cache = await caches.open(name);
  try {
    await cache.addAll(files);
    for (const file of files.filter((f) => f.endsWith(".css"))) {
      const css = await (await cache.match(file)).text();
      const fonts = css.match(/\/assets\/[\w.-]+\.woff2/g);
      await cache.addAll([...new Set(fonts)]);
    }
    await cache.put("/", response);
  } catch (e) {
    await caches.delete(name);
    throw e;
  }
  // The version before this one may still be on a screen.
  await Promise.all(old.slice(1).map((n) => caches.delete(n)));
}
async function saveTheme(response) {
  const [name] = await versions();
  if (name) await (await caches.open(name)).put("/tema.js", response);
}
async function saveList(key, response) {
  const cache = await caches.open(LISTS);
  const date = response.headers.get("date"),
    old = await cache.match(key);
  // The browser gave the same answer again, without asking the server.
  if (date && old?.headers.get("date") === date) return;
  await cache.put(key, response);
}
// Without anything saved, the network has all the time it needs.
async function latest(network, old) {
  const good = network.then((r) => (r.status < 500 ? r : Promise.reject(r)));
  const late = new Promise((_, reject) => setTimeout(reject, PATIENCE));
  try {
    return await Promise.race([good, late]);
  } catch {
    return (await old()) || network;
  }
}
// What arrives is kept for the next time, even when it came too late for this.
const keep = (e, network, save) =>
  e.waitUntil(network.then((r) => r.ok && save(r.clone())).catch(() => {}));

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    fetch("/", { cache: "no-store" })
      .then((r) => r.ok && savePage(r))
      .catch(() => {}),
  );
});
self.addEventListener("activate", (e) =>
  e.waitUntil(
    Promise.all([
      self.clients.claim(),
      // The page is asked for while this file is still waking up.
      !inApp && self.registration.navigationPreload?.enable(),
    ]),
  ),
);
self.addEventListener("fetch", (e) => {
  const { request } = e,
    url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const { pathname } = url;
  if (request.mode === "navigate") {
    const network = Promise.resolve(e.preloadResponse).then(
      (r) => r || fetch(request),
    );
    // The other pages need the server anyway.
    if (pathname !== "/") return e.respondWith(network.catch(nothing));
    keep(e, network, savePage);
    e.respondWith(latest(network, savedPage).catch(nothing));
  } else if (/^\/assets\/.+\.(js|css|woff2)$/.test(pathname))
    // The name of these changes with what is inside.
    e.respondWith(caches.match(pathname).then((r) => r || fetch(request)));
  else if (pathname === "/tema.js") {
    // Nothing is painted before it, so it does not wait for the network.
    const network = fetch(request);
    keep(e, network, saveTheme);
    e.respondWith(saved(pathname).then((r) => r || network));
  } else if (pathname.startsWith("/assets/"))
    e.respondWith(
      fetch(request).catch(
        async (error) => (await saved(pathname)) || Promise.reject(error),
      ),
    );
  else if (lists.includes(pathname)) {
    // The period of the ranking goes in every address and changes nothing here.
    url.searchParams.delete("from");
    url.searchParams.delete("to");
    const key = pathname + url.search,
      network = fetch(request);
    keep(e, network, (r) => saveList(key, r));
    e.respondWith(latest(network, () => caches.match(key)));
  }
});
