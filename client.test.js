// Nothing here draws a screen: it only checks that the pieces fit together.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { icon, icons } from "./icons.js";
import { explain, helps } from "./help.js";

const files = [
  ...["agenda", "bee-form", "extras", "guide", "help", "picker", "study"],
  ...["tour", "trail", "views", "wall", "main", "index.html", "training"],
  "art",
].map((f) => (f.includes(".") ? f : f + ".js"));
const source = [...files, ...readdirSync("client").map((f) => "client/" + f)]
  .map((f) => readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, ""))
  .join("\n");
const found = (pattern) =>
  new Set([...source.matchAll(pattern)].map((m) => m[1]));
const quoted = (name) =>
  ['"', "'", "`"].some((q) => source.includes(q + name + q));

async function parts(t) {
  const { window } = new JSDOM(readFileSync("index.html", "utf8"), {
    url: "http://127.0.0.1:4173/",
  });
  t.after(() => window.close());
  for (const name of [
    "window",
    "document",
    "localStorage",
    "location",
    "history",
    "navigator",
  ])
    Object.defineProperty(globalThis, name, {
      value: name === "window" ? window : window[name],
      configurable: true,
    });
  const { features } = await import("./client/features.js");
  const all = (kind) =>
    new Set(features.flatMap((f) => Object.keys(f[kind] || {})));
  return { actions: all("actions"), forms: all("forms") };
}

test("todo botão tem o que fazer, e toda ação e formulário têm quem use", async (t) => {
  const { actions, forms } = await parts(t);
  const buttons = new Set([
    ...found(/data-do="(\w+)"/g),
    // The ones that write the button for others.
    ...found(/(?:menuItem|doorway|item)\(\s*"(\w+)"/g),
  ]);
  buttons.delete("close");
  assert.ok(buttons.size > 80);
  assert.deepEqual(
    [...buttons].filter((b) => !actions.has(b)),
    [],
  );
  // The tabs are written by number.
  assert.deepEqual(
    [...actions].filter(
      (a) => !/^\d$/.test(a) && !buttons.has(a) && !quoted(a),
    ),
    [],
  );
  const ids = found(/<form id="(\w+?)["$]/g);
  // This one takes care of itself, inside the dialog.
  ids.delete("beeForm");
  // Sign in and sign up share one form, with either name.
  ids.add("login").add("register");
  assert.deepEqual(
    [...ids].filter((f) => !forms.has(f)),
    [],
  );
  assert.deepEqual(
    [...forms].filter((f) => !ids.has(f)),
    [],
  );
});

test("todo ícone pedido existe, e nenhum sobra", () => {
  for (const name of found(/\bicon\("([\w-]+)"\)/g))
    assert.match(icon(name), /^<svg/, name);
  assert.deepEqual(
    icons.filter((name) => !quoted(name)),
    [],
  );
});

test("todo ? tem título e texto", () => {
  const asked = found(/\bask\("(\w+)"\)/g);
  assert.ok(asked.size > 1);
  for (const name of asked) assert.ok(helps.includes(name), name);
  for (const name of helps) {
    assert.ok(quoted(name), name + " não é usado");
    assert.match(explain(name), /^<p>/);
  }
});
