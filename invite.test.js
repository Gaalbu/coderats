import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  closeInvite,
  inviteIn,
  inviteKey,
  inviteLink,
  keepInvite,
  takeInvite,
} from "./invite.js";
const code = "a1".repeat(24);
const memory = () => {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  };
};
test("convite sobrevive à instalação e só volta a aparecer se o link for tocado de novo", () => {
  globalThis.history = { replaceState() {} };
  const link = inviteLink("https://example.org", code);
  assert.equal(inviteIn(link), code);
  assert.equal(inviteIn("https://example.org/?convite=" + code), code);
  assert.equal(inviteIn("https://example.org/#convite=123"), "");
  // Android: the install page saves it and the app finds it later.
  const android = memory();
  keepInvite(code, android);
  takeInvite({ hash: "", search: "", pathname: "/" }, android);
  assert.equal(inviteKey(android), code);
  // iPhone: the icon always opens with the same address.
  const iphone = memory(),
    icon = { hash: "", search: "?convite=" + code, pathname: "/" };
  takeInvite(icon, iphone);
  assert.equal(inviteKey(iphone), code);
  closeInvite(iphone);
  takeInvite(icon, iphone);
  assert.equal(inviteKey(iphone), "");
  takeInvite({ hash: "#convite=" + code, search: "", pathname: "/" }, iphone);
  assert.equal(inviteKey(iphone), code);
});
test("o Android reconhece o app como dono dos links de convite", () => {
  const [{ target }] = JSON.parse(
    readFileSync("public/.well-known/assetlinks.json", "utf8"),
  );
  assert.equal(target.package_name, "io.github.gaalbu.coderats");
  assert.match(
    target.sha256_cert_fingerprints[0],
    /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/,
  );
});
