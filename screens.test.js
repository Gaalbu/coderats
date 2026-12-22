// The built app on a pretend phone, talking to the real server. Each test may
// hold, fail or count what goes through the network.
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { JSDOM } from "jsdom";
import sharp from "sharp";
import { open } from "./db.js";
import { migrate } from "./schema.js";
import { createApp } from "./app.js";
import { shift } from "./dates.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(ready) {
  for (let i = 0; i < 250; i++) {
    if (ready()) return;
    await wait(20);
  }
  assert.fail("A tela não chegou ao estado esperado: " + ready);
}
async function picture(x) {
  const drawing = `<svg width="100" height="80"><rect width="100" height="80" fill="navy"/><path fill="white" d="M${x} 30h40v8H${x}z"/></svg>`;
  const jpeg = await sharp(Buffer.from(drawing)).jpeg().toBuffer();
  return "data:image/jpeg;base64," + jpeg.toString("base64");
}
async function setup(t) {
  const db = await open(":memory:");
  await migrate(db);
  const server = createServer(createApp(db, { port: 0, beeEnv: {} }));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
    db.close();
  });
  const real = globalThis.fetch;
  // The other sites: only the last ACs of AtCoder exist.
  const atcoder = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (!String(url).startsWith("https://")) return real(url, options);
    if (String(url).includes("kenkoooo")) return Response.json(atcoder);
    throw new TypeError("fetch failed");
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  const visitor = () => {
    let cookie = "";
    return async (path, body) => {
      const r = await fetch(origin + "/api/" + path, {
        method: body ? "POST" : "GET",
        headers: { cookie, origin, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      return { status: r.status, data: await r.json() };
    };
  };
  const player = async (login) => {
    const call = visitor();
    await call("register", { login, name: login, password: "Aa-123" });
    await db.sql("UPDATE users SET tour=0").run();
    return call;
  };
  return { db, atcoder, player, visitor };
}
// `network` sees each request first: it may throw, wait or answer by itself.
function phone(
  t,
  call,
  { network, storage = {}, page = "index", search = "" } = {},
) {
  const w = new JSDOM(readFileSync("dist/" + page + ".html", "utf8"), {
    url: "http://127.0.0.1:4173/" + search,
    runScripts: "outside-only",
  }).window;
  t.after(() => w.close());
  w.Date = Date;
  w.scrollTo = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new w.Event("close"));
  };
  // Nothing has a size here, and the guides only point at what is on screen.
  w.Element.prototype.getClientRects = () => [{}];
  w.Element.prototype.scrollIntoView = () => {};
  // Reads any picture as `w.shot`.
  w.createImageBitmap = async () => ({ width: 3, height: 3, close() {} });
  w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
  w.HTMLCanvasElement.prototype.toDataURL = () => w.shot;
  for (const [key, value] of Object.entries(storage))
    w.localStorage.setItem(key, value);
  w.fetch = async (path, options) => {
    const route = path.slice(5),
      body = options?.body && JSON.parse(options.body);
    const early = await network?.(route, body);
    if (early) return early;
    if (/^(catalog|questions|contests|history)/.test(route))
      return Response.json([]);
    const r = await call(route, body);
    return Response.json(r.data, { status: r.status });
  };
  w.eval(
    readFileSync(
      "dist" +
        w.document.querySelector("script[type=module]").getAttribute("src"),
      "utf8",
      // The pages outside the app also ask for a file that only has fonts.
    ).replace(/^import"[^"]+";/, ""),
  );
  const $ = (s) => w.document.querySelector(s);
  return {
    w,
    $,
    tap: (s) => $(s).click(),
    fill(s, value) {
      $(s).value = value;
      $(s).dispatchEvent(new w.Event("input", { bubbles: true }));
    },
    async attach(shot) {
      w.shot = shot;
      Object.defineProperty($("#file"), "files", {
        value: [new w.File(["x"], "a.jpg")],
        configurable: true,
      });
      $("#file").dispatchEvent(new w.Event("change", { bubbles: true }));
      await until(() => $("#log img").src === shot);
    },
  };
}
// A request that only goes on when told.
function gate() {
  let release;
  const opened = new Promise((r) => (release = r));
  return { opened, release };
}

test("reabre com o que ficou salvo, mesmo sem servidor, e esquece ao sair", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  await ana("log", { title: "cses 1068", photo: await picture(10) });
  const first = phone(t, ana);
  await until(() => first.w.localStorage.getItem("last"));
  const storage = { last: first.w.localStorage.getItem("last") };

  let down = true;
  const second = phone(t, ana, {
    storage,
    network() {
      if (down) throw new TypeError("Failed to fetch");
    },
  });
  // On the screen at once, before any answer.
  assert.equal(second.$("main h1").textContent, "Mais um?");
  await until(() => second.$("#offline"));
  second.tap('nav [data-do="0"]');
  assert.match(second.$(".scene h1").textContent, /^1/);
  down = false;
  second.tap("[data-do=connect]");
  await until(() => !second.$("#offline"));
  second.tap("[data-do=settings], nav [data-do='3']");
  second.tap("[data-do=settings]");
  second.tap("[data-do=logout]");
  await until(() => second.$("#login"));
  assert.equal(second.w.localStorage.getItem("last"), null);

  // The session ended somewhere else: what was saved goes away too.
  const third = phone(t, ana, { storage });
  assert.ok(third.$("nav"));
  await until(() => third.$("#login"));
  assert.equal(third.w.localStorage.getItem("last"), null);
});

test("sem nada salvo e sem servidor, dá pra tentar de novo na mesma tela", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  let answer = () => new Response("<html>502</html>", { status: 502 });
  const { $, tap } = phone(t, ana, { network: () => answer?.() });
  await until(() => $(".empty"));
  assert.match($(".empty").textContent, /Cadê o servidor\?/);
  answer = null;
  tap("[data-do=connect]");
  await until(() => $("#log"));
});

test("erro de um formulário aparece nele, e some na tentativa seguinte", async (t) => {
  const { player } = await setup(t);
  await player("ana");
  const visitor = await player("bia");
  await visitor("logout", {});
  const { $, tap, fill } = phone(t, visitor);
  await until(() => $("#register"));
  tap("[data-do=login]");
  fill("[name=login]", "ana");
  fill("[name=password]", "errada");
  tap("#login .primary");
  await until(() => $(".wrong")?.textContent);
  assert.equal($(".wrong").textContent, "Usuário ou senha não conferem");
  assert.equal($(".wrong").nextElementSibling, $("#login .primary"));
  assert.equal($("output").hidden, true);
  assert.equal($("#login [name=login]").value, "ana");
  fill("[name=password]", "Aa-123");
  tap("#login .primary");
  assert.equal($(".wrong").textContent, "");
  await until(() => $("#log"));
});

test("vale a resposta do último pedido, e o período acompanha as linhas", async (t) => {
  const { db, player } = await setup(t);
  const ana = await player("ana");
  const { today } = (await ana("me")).data;
  await db
    .sql(
      "INSERT INTO logs(id,date,recordedOn,title,source,photo,xp) SELECT id,?,?,'1068','CSES',X'42',5 FROM users",
    )
    .run(shift(today, -400), shift(today, -400));
  await ana("log", { title: "cses 1083", photo: await picture(10) });
  // The answers wait here, by the first day of the period each one is about.
  const waiting = {};
  let hold = false;
  const { $, w, tap, fill } = phone(t, ana, {
    async network(route) {
      if (!hold || !route.startsWith("me?")) return;
      const { data } = await ana(route);
      const answer = gate();
      waiting[new URLSearchParams(route.slice(3)).get("from")] = answer;
      if (await answer.opened) throw new TypeError("Failed to fetch");
      return Response.json(data);
    },
  });
  await until(() => $("#log"));
  tap('nav [data-do="2"]');
  await wait(50);
  hold = true;
  const choose = async (period, from) => {
    $("#range").value = period;
    $("#range").dispatchEvent(new w.Event("change", { bubbles: true }));
    await until(() => waiting[from]);
  };
  const solved = () => $(".player .points").textContent;
  const always = "0001-01-01",
    year = today.slice(0, 4) + "-01-01",
    month = today.slice(0, 7) + "-01";
  assert.equal(solved(), "1 dia1 feito");
  await choose("Ano", year);
  await choose("Tudo", always);
  waiting[always].release();
  await until(() => solved() === "2 dias2 feitos");
  waiting[year].release();
  await wait(50);
  assert.equal(solved(), "2 dias2 feitos");
  assert.equal($("#range").value, "Tudo");

  // Without the last answer, everything stays as it was before both.
  delete waiting[year];
  await choose("Ano", year);
  await choose("Mês", month);
  waiting[month].release("sem rede");
  await until(() => /Sem conexão/.test($("output").textContent));
  waiting[year].release();
  await wait(50);
  assert.equal(solved(), "2 dias2 feitos");
  assert.equal($("#range").value, "Tudo");

  // The one before it failing changes nothing.
  delete waiting[year];
  delete waiting[month];
  await choose("Ano", year);
  await choose("Mês", month);
  waiting[year].release("sem rede");
  await wait(50);
  waiting[month].release();
  await until(() => solved() === "1 dia1 feito");
  assert.equal($("#range").value, "Mês");

  // What was saved while an answer was on its way is newer than it.
  delete waiting[month];
  tap("[data-do=refresh]");
  await until(() => waiting[month]);
  hold = false;
  tap('nav [data-do="3"]');
  tap("[data-do=settings]");
  tap("dialog [data-do=editProfile]");
  fill("#profile [name=name]", "Ana Nova");
  tap("#profile .primary");
  await until(() => $(".who h2").textContent === "Ana Nova");
  waiting[month].release();
  await wait(150);
  assert.equal($(".who h2").textContent, "Ana Nova");
});

test("dois toques mandam um pedido só, e o ranking mostra o que ele conta", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  const bia = await player("bia");
  await bia("log", { title: "cses 1068", photo: await picture(10) });
  await bia("log", { title: "cses 1083", photo: await picture(50) });
  const slow = gate();
  let sent = 0;
  const { $, tap } = phone(t, ana, {
    async network(route) {
      if (!route.startsWith("friend")) return;
      sent++;
      await slow.opened;
    },
  });
  await until(() => $("#log"));
  tap('nav [data-do="2"]');
  assert.equal($(".player .points").textContent, "1 dia2 feitos");
  // Everybody fits on the screen, so there is nothing to search.
  assert.equal($("#search"), null);
  tap('.player[data-login="bia"]');
  const add = $("dialog [data-do=friend]");
  add.click();
  add.click();
  assert.equal(add.getAttribute("aria-busy"), "true");
  await wait(40);
  assert.equal(sent, 1);
  slow.release();
  await until(() => $("output").textContent === "Pedido enviado!");
});

test("o AC procurado chega mesmo com a pessoa em outra tela", async (t) => {
  const { db, atcoder, player } = await setup(t);
  const ana = await player("ana");
  await db.sql("UPDATE users SET atHandle='ana_at',atVerified='ana_at'").run();
  atcoder.push({
    id: 9,
    problem_id: "dp_c",
    contest_id: "dp",
    user_id: "ana_at",
    result: "AC",
    epoch_second: Math.floor(Date.now() / 1000) - 60,
  });
  const slow = gate();
  let asked, answered;
  const { $, tap, fill } = phone(t, ana, {
    async network(route) {
      if (!route.startsWith("recent")) return;
      asked = true;
      await slow.opened;
      const { data } = await ana(route);
      answered = true;
      return Response.json(data);
    },
  });
  await until(() => $("#log"));
  fill("#problem", "https://atcoder.jp/contests/dp/tasks/dp_c");
  await until(() => asked);
  assert.match($("#matches").textContent, /Procurando/);
  tap('nav [data-do="0"]');
  slow.release();
  await until(() => answered);
  await wait(50);
  tap("nav .register");
  assert.match($("#evidence").textContent, /✓ AC confirmado/);
  assert.equal($("#matches").textContent, "");
});

test("erro do próprio app vira aviso em português e chega ao painel sem dizer o que estava na tela", async (t) => {
  const { db, player } = await setup(t);
  const ana = await player("ana");
  const { $, tap } = phone(t, ana);
  await until(() => $("#log"));
  tap('nav [data-do="2"]');
  $(".player").dataset.login = "ninguem";
  tap(".player");
  assert.equal($("output").textContent, "Algo quebrou aqui, tente de novo");
  const errors = () =>
    db.sql("SELECT detail FROM events WHERE kind='error'").all();
  for (let i = 0; i < 250 && !(await errors()).length; i++) await wait(20);
  const [{ detail }] = await errors();
  assert.match(detail, /^Ranking · TypeError \d+:\d+$/);
});

test("trocar de problema descarta o que era procurado para o anterior", async (t) => {
  const { player } = await setup(t);
  const slow = gate();
  const { $, tap, fill } = phone(t, await player("ana"), {
    async network(route) {
      if (!route.startsWith("submission")) return;
      await slow.opened;
      const found = { site: "AtCoder", code: "dp_c", id: 9, title: "DP C" };
      return Response.json(found);
    },
  });
  await until(() => $("#log"));
  fill("#problem", "https://atcoder.jp/contests/dp/submissions/9");
  await until(() => /Conferindo o AC/.test($("#matches").textContent));
  tap('nav [data-do="0"]');
  tap("[data-do=proof]");
  const { value } = $("#problem");
  assert.doesNotMatch(value, /atcoder\.jp/);
  assert.equal($("#matches").textContent, "");
  slow.release();
  await wait(100);
  assert.equal($("#problem").value, value);
  assert.equal($("#matches").textContent, "");
});

test("o código de recuperação aparece uma vez só e devolve a conta", async (t) => {
  const { player, visitor } = await setup(t);
  const { $, w, tap, fill } = phone(t, await player("ana"));
  await until(() => $("#log"));
  tap('nav [data-do="3"]');
  tap("[data-do=settings]");
  tap("[data-do=rescue]");
  fill("#rescue [name=password]", "errada");
  tap("#rescue .primary");
  await until(() => $(".wrong")?.textContent);
  // Missing the password here does not take the person out of the account.
  assert.equal($(".wrong").textContent, "A senha não confere");
  assert.ok($("nav"));
  fill("#rescue [name=password]", "Aa-123");
  tap("#rescue .primary");
  await until(() => $("#rescueCode"));
  const code = $("#rescueCode").value;
  assert.match(code, /^(\w{4}-){3}\w{4}$/);
  await until(() => /"rescue":true/.test(w.localStorage.getItem("last")));
  assert.ok(!JSON.stringify({ ...w.localStorage }).includes(code));
  tap("dialog [data-do=close]");
  tap("[data-do=settings]");
  tap("[data-do=rescue]");
  assert.match($("#rescue").textContent, /código que você já tem/);

  const lost = phone(t, visitor());
  await until(() => lost.$("#register"));
  lost.tap("[data-do=login]");
  lost.fill("#login [name=login]", "ana");
  lost.tap("[data-do=forgot]");
  assert.equal(lost.$("#recover [name=login]").value, "ana");
  lost.fill("#recover [name=code]", "ABCD-ABCD-ABCD-ABCD");
  lost.fill("#recover [name=password]", "Bb-456");
  lost.tap("#recover .primary");
  await until(() => lost.$(".wrong")?.textContent);
  assert.equal(lost.$(".wrong").textContent, "Usuário ou código não conferem");
  lost.fill("#recover [name=code]", code);
  lost.tap("#recover .primary");
  await until(() => lost.$("nav"));
  assert.equal(lost.$("dialog").open, false);
  assert.match(lost.$("output").textContent, /^Senha nova valendo!/);
});

test("excluir a conta pede a senha, limpa o celular e volta pra entrada", async (t) => {
  const { db, player } = await setup(t);
  const ana = await player("ana");
  await ana("room", { create: true, name: "Solo" });
  const { $, w, tap, fill } = phone(t, ana, {
    storage: {
      "tips:ana": "perfil",
      "tips:bia": "perfil",
      theme: "papel",
    },
  });
  await until(() => $("#log") && w.localStorage.getItem("last"));
  tap('nav [data-do="3"]');
  tap("[data-do=settings]");
  tap("[data-do=erase]");
  // Alone in the team, there is nobody for it to stay with.
  assert.doesNotMatch($("dialog").textContent, /equipe/);
  fill("#erase [name=password]", "errada");
  tap("#erase .danger");
  await until(() => $(".wrong")?.textContent);
  assert.equal($(".wrong").textContent, "A senha não confere");
  assert.ok($("nav"));
  fill("#erase [name=password]", "Aa-123");
  tap("#erase .danger");
  await until(() => $("#register"));
  assert.equal($("dialog").open, false);
  assert.match($("output").textContent, /^Conta excluída/);
  assert.equal(await db.sql("SELECT 1 FROM users").get(), undefined);
  // The next one to use this phone finds nothing, and the theme stays.
  await wait(550);
  assert.deepEqual(Object.keys({ ...w.localStorage }).sort(), [
    "theme",
    "tips:bia",
  ]);
});

test("a conta também sai pela página de fora do app", async (t) => {
  const { db, player, visitor } = await setup(t);
  await player("ana");
  let answer;
  const { $, w, tap, fill } = phone(t, visitor(), {
    page: "excluir-conta",
    network: () => answer?.(),
    storage: {
      last: JSON.stringify({ user: { login: "ana" } }),
      "tips:ana": "perfil",
    },
  });
  const send = async (password, text) => {
    fill("[name=login]", " Ana ");
    fill("[name=password]", password);
    tap(".danger");
    await until(() => !$(".danger")?.disabled);
    if (text) assert.equal($(".wrong").textContent, text);
  };
  await send("errada", "Usuário ou senha não conferem");
  // A page in the way answers "200", but nothing was deleted.
  answer = () => new Response("<html>Entre no wi-fi</html>");
  await send("Aa-123", "O servidor não respondeu direito, tente de novo");
  answer = () => {
    throw new TypeError("Failed to fetch");
  };
  await send("Aa-123", "Sem conexão com o servidor");
  assert.ok(await db.sql("SELECT 1 FROM users").get());
  answer = null;
  await send("Aa-123");
  assert.equal($("form"), null);
  assert.match($("[role=status]").textContent, /^Conta excluída/);
  assert.equal(await db.sql("SELECT 1 FROM users").get(), undefined);
  assert.equal(w.localStorage.length, 0);
});

const offline = () => {
  throw new TypeError("Failed to fetch");
};
test("registro sem internet fica no celular e vai sozinho quando ela volta", async (t) => {
  const { db, player } = await setup(t);
  const ana = await player("ana");
  let network;
  const first = phone(t, ana, { network: (route) => network?.(route) });
  const saved = () => first.w.localStorage;
  await until(() => first.$("#log") && saved().getItem("last"));
  network = offline;
  first.tap('nav [data-do="0"]');
  const challenge = () => first.$(".challenge h3").textContent,
    name = challenge();
  first.tap("[data-do=proof]");
  await first.attach(await picture(10));
  first.tap("#log .primary");
  await until(() => first.$("[data-do=queue]"));
  assert.match(first.$("output").textContent, /tá guardado/);
  assert.equal(first.$("[data-do=queue] b").textContent, "1 solução guardada");
  assert.notEqual(challenge(), name);
  // The form is ready for the next one.
  first.tap("nav .register");
  assert.equal(first.$("#problem").value, "");

  // Closed and opened again, still without a network.
  const second = phone(t, ana, {
    network: (route) => network?.(route),
    storage: { ...saved() },
  });
  await until(() => second.$("#offline"));
  second.tap('nav [data-do="0"]');
  assert.ok(second.$("[data-do=queue]"));
  second.tap("[data-do=queue]");
  assert.ok(second.$("dialog").textContent.includes(name));
  second.tap("[data-do=sendNow]");
  await until(() => /Sem conexão/.test(second.$("output").textContent));
  assert.ok(second.$("[data-do=queue]"));

  network = null;
  second.w.dispatchEvent(new second.w.Event("online"));
  await until(() => second.$(".party"));
  assert.equal(second.$("[data-do=queue]"), null);
  assert.equal(second.$("#offline"), null);
  assert.equal(second.w.localStorage.getItem("fila:ana"), null);
  const { n } = await db.sql("SELECT count(*) AS n FROM logs").get();
  assert.equal(n, 1);
});

test("resposta perdida no caminho não registra duas vezes", async (t) => {
  const { db, player } = await setup(t);
  const ana = await player("ana");
  let lost = true;
  const { $, w, tap, fill, attach } = phone(t, ana, {
    async network(route, body) {
      if (!route.startsWith("log") || !lost) return;
      lost = false;
      await ana(route, body);
      offline();
    },
  });
  await until(() => $("#log"));
  fill("#problem", "cses 1068");
  await attach(await picture(10));
  tap("#log .primary");
  await until(() => $("[data-do=queue]"));
  assert.ok(await db.sql("SELECT 1 FROM logs").get());
  w.dispatchEvent(new w.Event("online"));
  await until(() => !$("[data-do=queue]"));
  const { n } = await db.sql("SELECT count(*) AS n FROM logs").get();
  assert.equal(n, 1);
});

test("a solução recusada diz o motivo e volta pro formulário inteira", async (t) => {
  const { db, player } = await setup(t);
  const ana = await player("ana");
  await ana("log", { title: "cses 1068", photo: await picture(10) });
  let network = offline,
    sent = 0;
  const { $, w, tap, fill, attach } = phone(t, ana, {
    network(route) {
      if (!route.startsWith("log")) return;
      sent++;
      network?.();
    },
  });
  await until(() => $("#log"));
  const shot = await picture(50);
  fill("#problem", "cses 1068");
  await attach(shot);
  $("#log [name=method]").selectedIndex = 1;
  const method = $("#log [name=method]").value;
  tap("#log .primary");
  await until(() => $("[data-do=queue]"));
  network = null;
  w.dispatchEvent(new w.Event("online"));
  await until(() => /não entrou/.test($("[data-do=queue]")?.textContent));
  assert.match($("output").textContent, /não entrou, veja em Hoje/);
  // It is not sent again by itself.
  assert.equal(sent, 2);
  w.dispatchEvent(new w.Event("online"));
  await wait(40);
  assert.equal(sent, 2);
  tap("[data-do=queue]");
  assert.match($("dialog .wrong").textContent, /já/);
  assert.equal($("[data-do=sendNow]"), null);
  tap("[data-do=mend]");
  assert.equal($("dialog").open, false);
  assert.equal($("#problem").value, "cses 1068");
  assert.equal($("#log img").src, shot);
  assert.equal($("#log [name=method]").value, method);
  assert.equal(w.localStorage.getItem("fila:ana"), null);
  fill("#problem", "cses 1083");
  tap("#log .primary");
  await until(() => /Mais um balão/.test($("output").textContent));
  const { n } = await db.sql("SELECT count(*) AS n FROM logs").get();
  assert.equal(n, 2);
});

test("descartar pede confirmação, e sair da conta avisa o que se perde", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  const { $, w, tap, fill, attach } = phone(t, ana, {
    // The server answers everything, but this kind of request.
    network: (route) => route.startsWith("log?") && offline(),
  });
  await until(() => $("#log"));
  const register = async (title, x) => {
    tap("nav .register");
    fill("#problem", title);
    await attach(await picture(x));
    tap("#log .primary");
    await until(() => /tá guardado/.test($("output").textContent));
    $("output").textContent = "";
  };
  await register("cses 1068", 10);
  await register("cses 1083", 50);
  assert.equal($("[data-do=queue] b").textContent, "2 soluções guardadas");
  tap("[data-do=queue]");
  tap("[data-do=discard]");
  assert.equal(JSON.parse(w.localStorage.getItem("fila:ana")).length, 2);
  tap("[data-do=discard]");
  const left = JSON.parse(w.localStorage.getItem("fila:ana"));
  assert.deepEqual(
    left.map((i) => i.title),
    ["CSES 1083 · Missing Number"],
  );
  tap("dialog [data-do=close]");
  tap('nav [data-do="3"]');
  tap("[data-do=settings]");
  tap("[data-do=logout]");
  await until(() => $("[data-sure]"));
  assert.match($("dialog").textContent, /1 solução guardada aqui não foi/);
  assert.ok($("nav"));
  tap("[data-do=logout]");
  await until(() => $("#login"));
  assert.equal(w.localStorage.getItem("fila:ana"), null);
});

test("sem internet, abre até com o que é de outra versão ou do mês passado", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  const bia = await player("bia");
  await bia("log", { title: "cses 1068", photo: await picture(10) });
  const first = phone(t, ana);
  await until(() => first.w.localStorage.getItem("last"));
  const last = JSON.parse(first.w.localStorage.getItem("last"));
  last.version = "http://127.0.0.1:4173/assets/index-antiga.js";
  last.user.today = shift(last.user.today.slice(0, 7) + "-01", -1);
  const storage = { last: JSON.stringify(last) };
  const { $, tap } = phone(t, ana, { storage, network: offline });
  // The server may still answer, so it does not open with that at once.
  assert.equal($("nav"), null);
  await until(() => $("#offline"));
  tap('nav [data-do="2"]');
  // Nobody has anything yet in the month that has just begun.
  const points = $('.player[data-login="bia"] .points').textContent;
  assert.equal(points, "0 dias0 feitos");
});

test("lista guardada não esconde que falta a conexão", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  // No problem has this level, so the list always changes the suggestion.
  await ana("rating", { rating: 1234 });
  const first = phone(t, ana);
  await until(() => first.w.localStorage.getItem("last"));
  const slow = gate();
  const { $, tap, fill } = phone(t, ana, {
    storage: { last: first.w.localStorage.getItem("last") },
    // What sw.js does: the lists come from the device.
    async network(route) {
      if (!route.startsWith("catalog")) offline();
      await slow.opened;
      return Response.json([
        ["Sob medida", 800, 9999, "Z", "Grafos", ["Grafos"]],
      ]);
    },
  });
  tap('nav [data-do="0"]');
  await until(() => $("#offline"));
  slow.release();
  await wait(100);
  tap("[data-do=swap]");
  fill("#pickText", "sob medida");
  assert.match($("#picks").textContent, /Sob medida/);
  assert.ok($("#offline"));
});

test("o queijo aparece na hora, volta atrás sem rede e avisa quem recebeu", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana"),
    bia = await player("bia");
  await ana("room", { create: true, name: "Dupla" });
  await bia("room", { code: (await ana("me")).data.group });
  await bia("log", { title: "cses 1068", photo: await picture(10) });
  let network = offline;
  const one = phone(t, ana, {
    network: (route) => route.startsWith("cheer") && network(),
  });
  await until(() => one.$("#log"));
  one.tap('nav [data-do="0"]');
  // The news of the wall leads there, and only once.
  assert.match(one.$(".tip").textContent, /Já viu o mural/);
  one.tap(".tip");
  await until(() => one.$(".post"));
  one.tap('nav [data-do="0"]');
  assert.doesNotMatch(one.$("main").textContent, /Já viu o mural/);
  one.tap('nav [data-do="4"]');
  const button = () => {
    const b = one.$('[data-do=cheer][data-login="bia"]');
    return [b.textContent, b.getAttribute("aria-pressed")];
  };
  assert.deepEqual(button(), ["Boa!", "false"]);
  one.tap("[data-do=cheer]");
  assert.deepEqual(button(), ["1", "true"]);
  await until(() => /Sem conexão/.test(one.$("output").textContent));
  assert.deepEqual(button(), ["Boa!", "false"]);
  network = () => {};
  one.tap("[data-do=cheer]");
  await until(() => !one.$("[data-do=cheer].pop"));
  assert.deepEqual(button(), ["1", "true"]);

  const two = phone(t, bia);
  await until(() => two.$("#log"));
  two.tap('nav [data-do="0"]');
  assert.equal(two.$(".tip").textContent, "ana mandou queijo!");
  two.tap(".tip");
  await until(() => two.$(".post"));
  const own = [...two.w.document.querySelectorAll(".post")].find((p) =>
    p.querySelector('[data-login="bia"]'),
  );
  assert.match(own.textContent, /Weird Algorithm.*ana$/);
  assert.equal(own.querySelector("[data-do=cheer]"), null);
  two.tap('nav [data-do="0"]');
  assert.doesNotMatch(two.$("main").textContent, /queijo|Já viu o mural/);
  // Whoever is starting has the first steps instead of loose advice.
  assert.equal(two.$(".tip"), null);
  two.tap("[data-do=firsts]");
  two.tap("[data-do=firstsOff]");
  // Then comes the next thing he has to say, also once.
  assert.match(two.$(".tip").textContent, /São 2 escudos/i);
  two.tap(".tip");
  two.tap('nav [data-do="3"]');
  two.tap('nav [data-do="0"]');
  assert.doesNotMatch(two.$("main").textContent, /São 2 escudos/i);
});

test("a Turma abre no mural, a não ser que alguém espere resposta ou falte gente", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana"),
    bia = await player("bia"),
    caio = await player("caio");
  const opened = async (call) => {
    const { $, tap } = phone(t, call);
    await until(() => $("#log"));
    tap('nav [data-do="4"]');
    return { $, tap, tab: $(".switch .active").textContent };
  };
  const alone = await opened(ana);
  assert.equal(alone.tab, "Amigos");
  // With nobody, the wall also shows the way out.
  alone.tap('[data-do=section][data-i="3"]');
  assert.ok(alone.$("main [data-do=shareFriend]"));
  await ana("friend", { action: "request", login: "bia" });
  await bia("friend", { action: "accept", login: "ana" });
  const quiet = await opened(ana);
  assert.equal(quiet.tab, "Mural");
  assert.match(quiet.$(".empty").textContent, /Tudo quieto/);
  await caio("friend", { action: "request", login: "ana" });
  assert.equal((await opened(ana)).tab, "Amigos (1)");
});

test("a conquista nova aparece na hora e vira título com um toque", async (t) => {
  const { db, player } = await setup(t);
  const ana = await player("ana");
  const { today } = (await ana("me")).data;
  await ana("log", { title: "cses 1068", photo: await picture(10) });
  // Eight older ones, far apart, so that the tenth comes with the second here.
  await db
    .sql("UPDATE logs SET date=?,recordedOn=?")
    .run(shift(today, -300), shift(today, -300));
  for (let i = 1; i < 8; i++)
    await db
      .sql(
        "INSERT INTO logs(id,date,recordedOn,title,source,xp,credited) SELECT id,?,?,?,'CSES',5,1 FROM users",
      )
      .run(shift(today, -300 + i * 9), shift(today, -300 + i * 9), "P" + i);
  const { $, tap, fill, attach } = phone(t, ana);
  const send = async (title, x) => {
    fill("#problem", title);
    await attach(await picture(x));
    tap("#log .primary");
    await until(() => $("dialog.party .reward"));
  };
  await until(() => $("#log"));
  await send("cses 1083", 50);
  assert.equal($(".unlocked"), null);
  tap("dialog [data-do=close]");
  tap('nav [data-do="quick"]');
  await send("cses 1069", 30);
  assert.equal($(".reward h2").textContent, "Conquista nova!");
  assert.equal($(".medal .honor").textContent, "Dez na Conta");
  const title = () => db.sql("SELECT titleBadge AS t FROM users").get();
  tap("[data-do=wear]");
  await until(() => !$("[data-do=wear]"));
  assert.equal((await title()).t, "Dez na Conta");
  tap("dialog .primary");
  tap('nav [data-do="2"]');
  assert.equal($(".player .honor.t0").textContent, "Dez na Conta");
  // On the shelf, a second tap takes it off.
  tap('nav [data-do="3"]');
  tap("[data-do=titles]");
  const worn = '#shelf [aria-pressed="true"]';
  assert.equal($(worn).dataset.title, "Dez na Conta");
  tap(worn);
  await until(() => !$(worn));
  assert.equal((await title()).t, null);
});

test("a primeira do dia mostra a conquista junto da festa", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  const { $, tap, fill, attach } = phone(t, ana);
  await until(() => $("#log"));
  fill("#problem", "cses 1068");
  await attach(await picture(10));
  tap("#log .primary");
  await until(() => $(".unlocked"));
  assert.match($(".unlocked").textContent, /Conquista nova!\s*Primeiro passo/);
});

test("a conta nova entende o app, e os primeiros passos dizem o que falta", async (t) => {
  const { db, player } = await setup(t);
  const ana = await player("ana");
  await db.sql("UPDATE users SET tour=1").run();
  const { $, w, tap, fill, attach } = phone(t, ana);
  await until(() => $(".idea"));
  // Nothing is asked before Pingo says how it works.
  assert.equal($("dialog").open, false);
  tap("[data-do=tourMeet]");
  assert.equal(w.document.querySelectorAll(".level").length, 3);
  tap('.level[data-i="0"]');
  await until(() => $("[data-do=tourReady]"));
  tap("[data-do=tourReady]");
  await until(() => $("#log"));
  fill("#problem", "cses 1068");
  await attach(await picture(10));
  tap("#log .primary");
  await until(() => $("dialog.party"));
  tap("dialog .primary");
  await until(() => $("#alarm"));
  tap("dialog [data-do=close]");
  assert.match($("[data-do=firsts]").textContent, /1 de 6.*volta pelo app/);
  tap("[data-do=firsts]");
  assert.equal(w.document.querySelectorAll("dialog .done").length, 1);
  tap("dialog [data-next=guideApp]");
  assert.equal($("dialog").open, false);
  assert.match($("#guide").textContent, /Sua sequência/);
  tap("[data-do=guideEnd]");
  tap('nav [data-do="0"]');
  assert.match(
    $("[data-do=firsts]").textContent,
    /2 de 6.*confirmar uma conta/,
  );
  tap("[data-do=firsts]");
  tap("[data-do=firstsOff]");
  assert.equal($("[data-do=firsts]"), null);
});

test("toda linha de “O que dá pra fazer” leva a algum lugar", async (t) => {
  const { player } = await setup(t);
  const { $, w, tap } = phone(t, await player("ana"));
  await until(() => $("#log"));
  tap('nav [data-do="3"]');
  tap("[data-do=everything]");
  const rows = [...w.document.querySelectorAll("dialog [data-do=jump]")].map(
    (b) => b.dataset.next,
  );
  assert.ok(rows.length > 15);
  for (const next of rows) {
    if ($("dialog").open) tap("dialog [data-do=close]");
    tap('nav [data-do="3"]');
    tap("[data-do=everything]");
    const before = $("main").innerHTML;
    tap(`dialog [data-next="${next}"]`);
    await until(
      () =>
        ($("dialog").open && !$("dialog [data-do=jump]")) ||
        $("#guide") ||
        $("main").innerHTML !== before,
    );
    if ($("#guide")) tap("[data-do=guideEnd]");
  }
});

test("atalhos: teclas, link colado em qualquer tela e link que veio de fora", async (t) => {
  const { player } = await setup(t);
  const ana = await player("ana");
  const { $, w, tap } = phone(t, ana);
  await until(() => $("#log"));
  const press = (key, from = w.document.body) =>
    from.dispatchEvent(new w.KeyboardEvent("keydown", { key, bubbles: true }));
  press("2");
  assert.equal($("h1").textContent, "Ranking");
  press("/");
  assert.ok($("#picker"));
  assert.equal(w.document.activeElement.id, "pickText");
  // While something is open or being typed, a letter is only a letter.
  press("n", $("#pickText"));
  press("n");
  assert.ok($("#picker"));
  tap("dialog [data-do=close]");
  press("n");
  assert.ok($("#log"));
  press("4", $("#problem"));
  assert.ok($("#log"));

  press("4");
  const paste = (text) => {
    const e = new w.Event("paste", { bubbles: true });
    e.clipboardData = { getData: () => text };
    w.document.body.dispatchEvent(e);
  };
  paste("um texto qualquer");
  assert.equal($("#log"), null);
  paste("https://cses.fi/problemset/task/1068");
  assert.equal($("#problem").value, "https://cses.fi/problemset/task/1068");
  assert.match($("#found").textContent, /Weird Algorithm/);

  const from = async (search) => {
    const other = phone(t, ana, { search });
    await until(() => other.$("nav"));
    return other;
  };
  const shared = await from(
    "?texto=" + encodeURIComponent("Olha https://cses.fi/problemset/task/1083"),
  );
  await until(() => /1083/.test(shared.$("#problem")?.value));
  assert.equal(shared.w.location.search, "");
  const ranking = await from("?ir=ranking");
  await until(() => ranking.$("h1").textContent === "Ranking");
});
