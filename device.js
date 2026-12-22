// What the app keeps on this device about an account: the last answer of the
// server and small notes, whose keys end with the name of the account.
export const LAST = "last";
export function forgetAccount(login) {
  try {
    for (const key of Object.keys(localStorage))
      if (key.endsWith(":" + login)) localStorage.removeItem(key);
    if (JSON.parse(localStorage.getItem(LAST))?.user.login === login)
      localStorage.removeItem(LAST);
  } catch {}
}
