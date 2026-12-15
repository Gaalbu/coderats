// Keeps an invitation from the link that was tapped until it is answered, even
// when the app is installed or an account is created in between.
const waiting = "convite",
  answered = "convite-visto";
const key = (text) => text.match(/[#?&]convite=([a-f0-9]{48})(?=&|#|$)/)?.[1];
export const inviteIn = (url) => key(url) || "";
export const inviteLink = (origin, code) =>
  origin + "/instalar#convite=" + code;
export function keepInvite(code, storage = localStorage) {
  try {
    storage.setItem(waiting, code);
  } catch {
    /* Private windows may refuse storage. */
  }
}
// The iPhone icon always opens with the invitation it was installed from, as a
// search parameter, so that one counts only once. A tapped link always counts.
export function takeInvite(place = location, storage = localStorage) {
  const code = inviteIn(place.hash) || inviteIn(place.search);
  if (!code) return;
  try {
    if (!place.hash && storage.getItem(answered) === code) return;
  } catch {
    /* Same as above. */
  }
  keepInvite(code, storage);
  memory = code;
  history.replaceState(null, "", place.pathname);
}
let memory = "";
export function inviteKey(storage = localStorage) {
  try {
    return storage.getItem(waiting) || "";
  } catch {
    return memory;
  }
}
export function closeInvite(storage = localStorage) {
  const code = inviteKey(storage);
  memory = "";
  try {
    if (code) storage.setItem(answered, code);
    storage.removeItem(waiting);
  } catch {
    /* Same as above. */
  }
}
