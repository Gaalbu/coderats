// public/sw.js on a pretend browser: what it answers with and without network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const origin = "https://acai.test";
const source = readFileSync("public/sw.js", "utf8");
const site = (version) => ({
  "/": `<script src="/tema.js"></script><link rel="icon" href="/assets/icon-192.png"><script type="module" src="/assets/index-${version}.js"></script><link rel="stylesheet" href="/assets/index-${version}.css"><div id="app"></div>`,
  "/tema.js": "tema",
  "/assets/icon-192.png": "icone",
  [`/assets/index-${version}.js`]: "js " + version,
  [`/assets/index-${version}.css`]:
    "@font-face{src:url(/assets/sans-1.woff2)format('woff2'),url(/assets/sans-1.woff)}",
  "/assets/sans-1.woff2": "fonte",
  "/privacidade": "politica",
});
const chrome = "Mozilla/5.0 (Linux; Android 16; K) Chrome/143.0 Safari/537.36",
  inside = "Mozilla/5.0 (Linux; Android 16; K; wv) Chrome/143.0 Safari/537.36";
// `net.answer` is the network: it gives a Response, takes long or throws.
function browser(first = site("a"), agent = chrome) {
  const stores = new Map(),
    handlers = {},
    net = { asked: [], site: first, date: "hoje", covered: false };
  // The browser may ask for the page by itself, before waking the worker up.
  let ahead = false;
  net.answer = (path) =>
    path in net.site
      ? new Response(net.site[path], { headers: { date: net.date } })
      : new Response("nada", { status: 404 });
  const pathOf = (r) => String(r.url || r).replace(origin, "");
  const fetch = async (request) => {
    net.asked.push(pathOf(request));
    return net.answer(pathOf(request));
  };
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      match: async (key) => store.get(key)?.clone(),
      put: async (key, r) => void store.set(key, r),
      async addAll(list) {
        const all = await Promise.all(list.map((f) => fetch(f)));
        if (!all.every((r) => r.ok)) throw new TypeError("addAll");
        list.forEach((f, i) => store.set(f, all[i]));
      },
    };
  };
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    match: async (key) =>
      [...stores.values()]
        .find((s) => s.has(key))
        ?.get(key)
        .clone(),
  };
  let clock = 1000;
  runInNewContext(source, {
    caches,
    fetch,
    Response,
    URL,
    // Its patience in no time, but after everything that is already there.
    setTimeout: (f) => setTimeout(f, 40),
    Date: { now: () => clock++ },
    self: {
      location: { origin },
      addEventListener: (kind, f) => (handlers[kind] = f),
      skipWaiting() {},
      clients: { claim() {} },
      navigator: { userAgent: agent },
      registration: {
        navigationPreload: { enable: async () => void (ahead = true) },
      },
    },
  });
  async function send(kind, more) {
    const work = [];
    let answer;
    handlers[kind]({
      ...more,
      waitUntil: (p) => work.push(p),
      respondWith: (p) => (answer = p),
    });
    const response = await answer;
    return { response, rest: () => Promise.all(work) };
  }
  // What the page gets, or "sem passar" when the worker leaves it alone, and
  // what still happens after it.
  async function begin(path, { mode = "cors", method = "GET" } = {}) {
    const url = path.startsWith("http") ? path : origin + path;
    const preloadResponse =
      ahead && mode === "navigate" ? fetch(url) : Promise.resolve();
    // The Android app hears about this failure, and only about this one.
    preloadResponse.catch(() => (net.covered = agent === inside));
    const { response, rest } = await send("fetch", {
      request: { url, mode, method },
      preloadResponse,
    });
    return { text: response ? await response.text() : "sem passar", rest };
  }
  async function ask(path, options) {
    const { text, rest } = await begin(path, options);
    await rest();
    return text;
  }
  return {
    net,
    stores,
    begin,
    ask,
    visit: (path) => ask(path, { mode: "navigate" }),
    async install() {
      await (await send("install")).rest();
      await (await send("activate")).rest();
    },
    kept: () => [...stores.keys()].filter((n) => n.startsWith("app-")).length,
  };
}
const down = () => {
  throw new TypeError("Failed to fetch");
};

test("depois da primeira visita, o app abre sem internet", async () => {
  const { net, ask, visit, install } = browser();
  await install();
  net.answer = down;
  for (const path of ["/", "/?convite=abc"])
    assert.match(await visit(path), /index-a\.js/);
  assert.equal(await ask("/assets/index-a.js"), "js a");
  assert.match(await ask("/assets/index-a.css"), /font-face/);
  assert.equal(await ask("/assets/sans-1.woff2"), "fonte");
  assert.equal(await ask("/assets/icon-192.png"), "icone");
  assert.equal(await ask("/tema.js"), "tema");
  // The others are not the app, and say that the internet is missing.
  for (const path of ["/privacidade", "/instalar", "/excluir-conta"])
    assert.match(await visit(path), /Cadê a internet/);
});

test("no app Android, a tela de erro dele não cobre o que ficou salvo", async () => {
  const { net, visit, install } = browser(site("a"), inside);
  await install();
  net.asked = [];
  assert.match(await visit("/"), /index-a\.js/);
  assert.deepEqual(net.asked, ["/"]);
  net.answer = down;
  assert.match(await visit("/"), /index-a\.js/);
  assert.equal(net.covered, false);
});

test("sem nada salvo, avisa que falta a internet", async () => {
  const { net, visit, install, kept } = browser();
  net.answer = down;
  await install();
  assert.equal(kept(), 0);
  assert.match(await visit("/"), /Cadê a internet/);
});

test("deixa passar o que não é dele", async () => {
  const { net, ask, install } = browser();
  await install();
  net.answer = down;
  // The app looks for a new version this way, and has to see the real one.
  assert.equal(await ask("/"), "sem passar");
  assert.equal(await ask("/versao.json"), "sem passar");
  assert.equal(await ask("/api/me?from=1&to=2"), "sem passar");
  assert.equal(await ask("/api/photo/3"), "sem passar");
  assert.equal(await ask("/api/log", { method: "POST" }), "sem passar");
  assert.equal(
    await ask("https://userpic.codeforces.org/1/a.jpg"),
    "sem passar",
  );
});

test("a versão nova abre na hora e a anterior ainda tem os arquivos dela", async () => {
  const { net, ask, visit, install, kept } = browser();
  const { answer } = net;
  await install();
  net.site = site("b");
  assert.match(await visit("/"), /index-b\.js/);
  assert.equal(kept(), 2);
  net.answer = down;
  assert.match(await visit("/"), /index-b\.js/);
  assert.equal(await ask("/assets/index-a.js"), "js a");
  assert.equal(await ask("/assets/index-b.js"), "js b");
  // The same page again saves nothing.
  net.answer = answer;
  net.asked = [];
  await visit("/");
  assert.deepEqual(net.asked, ["/"]);
  net.site = site("c");
  await visit("/");
  assert.equal(kept(), 2);
  net.answer = down;
  await assert.rejects(ask("/assets/index-a.js"));
  assert.equal(await ask("/assets/index-c.js"), "js c");
});

test("versão que não veio inteira não toma o lugar da que funciona", async () => {
  const { net, visit, install, kept } = browser();
  await install();
  const half = site("b");
  delete half["/assets/sans-1.woff2"];
  net.site = half;
  assert.match(await visit("/"), /index-b\.js/);
  assert.equal(kept(), 1);
  net.answer = down;
  assert.match(await visit("/"), /index-a\.js/);
});

test("rede lenta ou servidor quebrado abrem com o que ficou salvo", async () => {
  const { net, visit, install } = browser();
  await install();
  const { answer } = net;
  net.site = site("b");
  let arrive;
  const slow = new Promise((r) => (arrive = r));
  net.answer = async (path) => {
    if (path === "/") await slow;
    return answer(path);
  };
  setTimeout(arrive, 120);
  assert.match(await visit("/"), /index-a\.js/);
  // It arrived late, and is there for the next time.
  net.answer = down;
  assert.match(await visit("/"), /index-b\.js/);
  net.answer = () => new Response("quebrou", { status: 502 });
  assert.match(await visit("/"), /index-b\.js/);
  // A wi-fi asking to sign in goes to the screen and is not kept.
  net.answer = () => new Response("Entre no wi-fi");
  assert.equal(await visit("/"), "Entre no wi-fi");
  net.answer = down;
  assert.match(await visit("/"), /index-b\.js/);
});

test("o tema não espera a rede, e o novo entra na abertura seguinte", async () => {
  const { net, begin, ask, visit, install } = browser();
  // Nothing saved yet: the network gives it.
  assert.equal(await ask("/tema.js"), "tema");
  await install();
  net.site = site("b");
  await visit("/");
  net.site["/tema.js"] = "tema novo";
  const { answer } = net;
  let arrive;
  const slow = new Promise((r) => (arrive = r));
  net.answer = async (path) => {
    await slow;
    return answer(path);
  };
  const { text, rest } = await begin("/tema.js");
  assert.equal(text, "tema");
  arrive();
  await rest();
  assert.equal(await ask("/tema.js"), "tema novo");
  net.answer = down;
  assert.equal(await ask("/tema.js"), "tema novo");
});

test("as listas valem para qualquer período, e o histórico é de cada conta", async () => {
  const { net, stores, ask } = browser({
    "/api/catalog?from=1&to=2": "catalogo",
    "/api/history?of=ana": "historico",
  });
  assert.equal(await ask("/api/catalog?from=1&to=2"), "catalogo");
  assert.equal(await ask("/api/history?of=ana"), "historico");
  const { answer } = net;
  net.answer = down;
  assert.equal(await ask("/api/catalog?from=8&to=9"), "catalogo");
  assert.equal(await ask("/api/history?of=ana"), "historico");
  await assert.rejects(ask("/api/history?of=bia"));
  await assert.rejects(ask("/api/questions"));
  // Whoever is out has to know it.
  net.answer = () => new Response("entre", { status: 401 });
  assert.equal(await ask("/api/catalog"), "entre");
  net.answer = () => new Response("fora do ar", { status: 503 });
  assert.equal(await ask("/api/catalog"), "catalogo");
  // The browser repeats an answer for a while: nothing to write again.
  net.answer = answer;
  const saved = stores.get("listas").get("/api/catalog");
  await ask("/api/catalog?from=1&to=2");
  assert.equal(stores.get("listas").get("/api/catalog"), saved);
  net.date = "amanhã";
  net.site["/api/catalog?from=1&to=2"] = "catalogo novo";
  await ask("/api/catalog?from=1&to=2");
  net.answer = down;
  assert.equal(await ask("/api/catalog"), "catalogo novo");
});
