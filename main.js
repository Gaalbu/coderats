// The app on the screen. Each feature is a file in client/ with its own state,
// and what it exports is joined here:
//   screen, ranking…  { draw, ready }: the HTML and what runs after it shows
//   actions           what each data-do="name" of a button does
//   forms             what each <form id="name"> does when sent
//   reset             what to forget when somebody signs out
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
import * as coach from "./client/coach.js";
import * as daily from "./client/daily.js";
import { $, dialog, toast } from "./client/dom.js";
import * as navigation from "./client/navigation.js";
import * as people from "./client/people.js";
import * as profile from "./client/profile.js";
import * as register from "./client/register.js";
import * as reminders from "./client/reminders.js";
import * as session from "./client/session.js";
import { onUpdate, page, u } from "./client/state.js";
import * as todayScreen from "./client/today.js";
import * as updates from "./client/updates.js";
import { tapped } from "./guide.js";
import { closeHelp } from "./help.js";
import { onBack } from "./native.js";

const features = [
  navigation,
  todayScreen,
  daily,
  register,
  calendar,
  people,
  profile,
  reminders,
  coach,
  session,
  updates,
];
const actions = { close: () => dialog.close() },
  forms = {};
for (const feature of features) {
  Object.assign(actions, feature.actions);
  Object.assign(forms, feature.forms);
}
// In the order of `tabs`, in client/state.js.
Object.assign(navigation.screens, {
  0: todayScreen,
  1: calendar,
  2: people.ranking,
  3: profile.screen,
  4: people.friends,
  5: register.screen,
  tour: coach.screen,
});
// What each answer of the server changes, before drawing the screen again.
onUpdate((turned) => {
  if (turned) {
    daily.newDay();
    calendar.reset();
  }
  daily.refresh();
  reminders.follow();
  navigation.render();
});
session.onSignOut(() => {
  for (const feature of features) feature.reset?.();
});

const act = async (name, b) => actions[name]?.(b, act);
document.addEventListener("click", (e) => {
  tapped(e.target);
  const b = e.target.closest("[data-do]");
  if (b) act(b.dataset.do, b).catch((err) => toast(err.message));
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target,
    b = f.querySelector("button:not([type=button])"),
    data = Object.fromEntries(new FormData(f));
  b.disabled = true;
  try {
    // "edit12" is the form "edit" of the solution 12.
    await forms[f.id.replace(/\d+$/, "")](data, f, b);
  } catch (err) {
    if (f.id === "log" && f.isConnected) {
      $("#logError").textContent = err.message;
      b.textContent = "Tentar de novo";
    } else toast(err.message);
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
