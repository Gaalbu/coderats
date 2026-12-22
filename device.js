// What the app keeps on this device about an account: the last answer of the
// server, and notes and waiting solutions whose keys end with its name.
export const LAST = "last";
// The lists that sw.js keeps to work without a network.
export const forgetLists = () =>
  window.caches?.delete("listas").catch(() => {});
export function forgetAccount(login) {
  try {
    for (const key of Object.keys(localStorage))
      if (key.endsWith(":" + login)) localStorage.removeItem(key);
    if (JSON.parse(localStorage.getItem(LAST))?.user.login === login)
      localStorage.removeItem(LAST);
  } catch {}
  forgetLists();
}
