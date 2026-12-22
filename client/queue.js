// Solutions registered without a network. They wait on this device, each one
// with everything the server needs, and go by themselves once it answers.
import { plural } from "../text.js";
import { doorway, esc } from "../views.js";
import { dialog, modal, toast } from "./dom.js";
import { api } from "./server.js";
import { u, update } from "./state.js";
let list = [],
  owner;
const key = () => "fila:" + owner;
// The photos are big, so they are read from the device only once.
export function waiting() {
  if (owner === u.login) return list;
  owner = u.login;
  try {
    list = JSON.parse(localStorage.getItem(key())) || [];
  } catch {
    list = [];
  }
  return list;
}
// Throws when there is no room left on the device.
function save(next) {
  if (next.length) localStorage.setItem(key(), JSON.stringify(next));
  else localStorage.removeItem(key());
  list = next;
}
// Another tab may have sent or kept something.
window.addEventListener("storage", (e) => {
  if (e.key === key()) owner = null;
});
export function reset() {
  owner = null;
  list = [];
}
// Tells whether it could be kept.
export function hold(title, body) {
  try {
    save([...waiting(), { title, body }]);
    return true;
  } catch {
    return false;
  }
}
export const drop = (attempt) =>
  save(waiting().filter(({ body }) => body.attempt !== attempt));
export const dropAll = () => save([]);

// register.js shows the ones that arrive and gives back what to tell.
let arrived;
export const onArrival = (next) => (arrived = next);
let sending;
// One at a time and in order. Throws when the server still does not answer.
export const send = () =>
  (sending ??= deliver().finally(() => (sending = null)));
async function deliver() {
  const news = [];
  try {
    for (const { body, refused } of u ? waiting() : []) {
      if (refused) continue;
      const { login } = u;
      let updated, reason;
      try {
        updated = await api("log", body);
      } catch (e) {
        // These may still work later. Any other refusal needs the person.
        if (
          !(e.status >= 400 && e.status < 500) ||
          [401, 429].includes(e.status)
        )
          throw e;
        reason = e.message;
      }
      if (u?.login !== login) return;
      if (updated) {
        drop(body.attempt);
        news.push(...arrived(updated, body));
      } else {
        save(
          waiting().map((item) =>
            item.body.attempt === body.attempt
              ? { ...item, refused: reason }
              : item,
          ),
        );
        news.push("Uma solução guardada não entrou, veja em Hoje");
        update(u);
      }
    }
  } finally {
    toast(...news);
  }
}

// On "Hoje", while something waits.
export function card() {
  const all = waiting(),
    refused = all.filter((item) => item.refused).length;
  if (!all.length) return "";
  return refused
    ? doorway(
        "queue",
        "info",
        plural(refused, "solução não entrou", "soluções não entraram"),
        "Toque pra ver o motivo",
      )
    : doorway(
        "queue",
        "cloud-upload",
        plural(all.length, "solução guardada", "soluções guardadas"),
        "Esperando a internet voltar",
      );
}
const row = ({ title, refused }, i) =>
  `<section class="recent held"><b>${esc(title)}</b><button data-do="discard" data-i="${i}">Descartar</button>${refused ? `<p class="wrong">${esc(refused)}</p><button class="external" data-do="mend" data-i="${i}">Corrigir</button>` : ""}</section>`;
function open() {
  const all = waiting();
  modal(
    "Guardadas aqui",
    all.map(row).join("") +
      (all.some((item) => !item.refused)
        ? '<button class="primary" data-do="sendNow">Enviar agora</button>'
        : ""),
    "queue",
  );
}
export const actions = {
  queue: open,
  sendNow() {
    dialog.close();
    toast("Enviando…");
    return send();
  },
  discard(b) {
    // The photo is only here, so it takes a second tap.
    if (!b.dataset.sure) {
      b.dataset.sure = "1";
      b.textContent = "Descartar mesmo?";
      return;
    }
    drop(waiting()[Number(b.dataset.i)].body.attempt);
    update(u);
    if (waiting().length) open();
    else dialog.close();
    toast("Solução descartada");
  },
};
