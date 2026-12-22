// The app on the screen: joins the features of client/ and hears every tap.
import "@fontsource/instrument-sans/latin-400.css";
import "@fontsource/instrument-sans/latin-600.css";
import "@fontsource/instrument-sans/latin-700.css";
import "@fontsource/martian-mono/latin-700.css";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-600.css";
import "@fontsource/source-serif-4/latin-700.css";
import "./retention.css";
import "./extra.css";
import "./style.css";
import "./minimal.css";
import "./theme.css";
import "./client/theme.js";
import * as calendar from "./client/calendar.js";
import * as daily from "./client/daily.js";
import { dialog, toast } from "./client/dom.js";
import { features, screens } from "./client/features.js";
import * as memory from "./client/memory.js";
import * as navigation from "./client/navigation.js";
import * as reminders from "./client/reminders.js";
import { excuse } from "./client/server.js";
import * as session from "./client/session.js";
import { onUpdate, page, u } from "./client/state.js";
import { tapped } from "./guide.js";
import { closeHelp } from "./help.js";
import { onBack } from "./native.js";

const actions = { close: () => dialog.close() },
  forms = {};
for (const feature of features) {
  Object.assign(actions, feature.actions);
  Object.assign(forms, feature.forms);
}
Object.assign(navigation.screens, screens);
// What each answer of the server changes, before drawing the screen again.
onUpdate((turned, fresh) => {
  if (fresh) session.offline(false);
  if (turned) {
    daily.newDay();
    calendar.reset();
  }
  daily.refresh();
  reminders.follow();
  navigation.render();
  memory.keep();
});
session.onSignOut(() => {
  for (const feature of features) feature.reset?.();
});

const act = (name, b) => actions[name]?.(b, act);
// A second tap does not send again what is still on its way.
const busy = new WeakSet();
async function press(b) {
  if (busy.has(b)) return;
  busy.add(b);
  try {
    const work = act(b.dataset.do, b);
    if (work?.then) {
      b.setAttribute("aria-busy", "true");
      await work;
    }
  } catch (err) {
    toast(excuse(err));
  } finally {
    busy.delete(b);
    b.removeAttribute("aria-busy");
  }
}
document.addEventListener("click", (e) => {
  tapped(e.target);
  const b = e.target.closest("[data-do]");
  if (b) press(b);
});
// What went wrong shows inside the form, next to its button.
function complain(f, b, text) {
  if (!f.isConnected) return toast(text);
  let place = f.querySelector(".wrong");
  if (!place && text) {
    b.insertAdjacentHTML("beforebegin", '<p class="wrong" role="alert"></p>');
    place = b.previousElementSibling;
  }
  if (!place) return;
  place.textContent = text;
  if (text) place.scrollIntoView?.({ block: "nearest" });
}
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target,
    b = f.querySelector("button:not([type=button])"),
    data = Object.fromEntries(new FormData(f));
  complain(f, b, "");
  b.disabled = true;
  try {
    // "edit12" is the form "edit" of the solution 12.
    await forms[f.id.replace(/\d+$/, "")](data, f, b);
  } catch (err) {
    complain(f, b, excuse(err));
  } finally {
    b.disabled = false;
  }
});
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.(".avatar img")) e.target.remove();
  },
  true,
);
onBack(() => {
  if (closeHelp()) return true;
  if (dialog.open) dialog.close();
  else if (u && !u.tour && page !== 5)
    navigation.changePage(page === 1 ? 3 : 5);
  else return false;
  return true;
});
session.start();
