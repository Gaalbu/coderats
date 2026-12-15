// Finds out whether something newer than what is running was published.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { native } from "./native.js";
const installer = registerPlugin("AppUpdate");
const PAUSE = 600000;
let last = 0;
const fresh = (path) => fetch(path, { cache: "no-store" });
// The screens come from the site, so for them updating is just opening again.
async function screens() {
  const running = document.querySelector('script[src*="/assets/"]')?.src;
  if (!running) return null;
  const page = await (await fresh("/")).text();
  const current = page.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  if (!current || running.endsWith(current)) return null;
  return { name: current, install: async () => location.reload() };
}
// The installed package only changes when a release goes out on GitHub.
async function packaged() {
  const { build } = await App.getInfo();
  if (Capacitor.isPluginAvailable("AppUpdate")) {
    const { code, name, notes } = await installer.check();
    if (!(code > Number(build))) return null;
    return {
      name,
      notes,
      async install(progress) {
        const watch = await installer.addListener("progress", ({ percent }) =>
          progress(percent),
        );
        try {
          await installer.install();
        } finally {
          watch.remove();
        }
      },
    };
  }
  // Packages up to 1.1 cannot install by themselves: the browser downloads it.
  const { code, name, notes } = await (await fresh("/versao.json")).json();
  if (!(code > Number(build))) return null;
  return {
    name,
    notes,
    install: async () =>
      window.open(
        "https://github.com/Gaalbu/coderats/releases/latest/download/ACai.apk",
        "_blank",
      ),
  };
}
export async function newVersion() {
  if (Date.now() - last < PAUSE) return null;
  last = Date.now();
  const app = native ? await packaged().catch(() => null) : null;
  return app || screens();
}
