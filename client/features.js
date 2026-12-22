// Everything the app does, one file for each feature. A new one enters here and
// may export:
//   actions   what each data-do="name" of a button does
//   forms     what each <form id="name"> does when sent
//   reset     what to forget when somebody signs out
import * as account from "./account.js";
import * as calendar from "./calendar.js";
import * as coach from "./coach.js";
import * as daily from "./daily.js";
import * as firsts from "./firsts.js";
import * as memory from "./memory.js";
import * as navigation from "./navigation.js";
import * as people from "./people.js";
import * as profile from "./profile.js";
import * as queue from "./queue.js";
import * as register from "./register.js";
import * as reminders from "./reminders.js";
import * as session from "./session.js";
import * as shortcuts from "./shortcuts.js";
import * as todayScreen from "./today.js";
import * as updates from "./updates.js";
import * as wall from "./wall.js";
export const features = [
  navigation,
  todayScreen,
  daily,
  register,
  queue,
  calendar,
  people,
  wall,
  profile,
  reminders,
  coach,
  firsts,
  shortcuts,
  session,
  account,
  updates,
  memory,
];
// What draws each tab, in the order of `tabs` in state.js. Next to `draw`,
// `ready` runs after the screen is on the page.
export const screens = {
  0: todayScreen,
  1: calendar,
  2: people.ranking,
  3: profile.screen,
  4: people.friends,
  5: register.screen,
  tour: coach.screen,
};
