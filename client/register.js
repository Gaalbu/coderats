// Registering a solution: the form, what it finds out by itself, the photo and
// the celebration.
import { rat, balloon } from "../art.js";
import { beeDate, beeDetails, beeForm } from "../bee-form.js";
import { beeClipboard, beeProblemId, beeRunLink } from "../beecrowd.js";
import { family } from "../classify.js";
import { flame, isOpen } from "../dates.js";
import { party } from "../extras.js";
import { icon } from "../icons.js";
import { atcoderTask, submissionOf } from "../links.js";
import { br } from "../study.js";
import { say } from "../tour.js";
import { climbed } from "../trail.js";
import { burning, esc, proofForm } from "../views.js";
import {
  lookup,
  noMore,
  onCatalog,
  opened,
  p,
  remember,
  steps,
} from "./daily.js";
import { $, dialog, modal, toast } from "./dom.js";
import { changePage, roam } from "./navigation.js";
import { readPicture } from "./photos.js";
import { api, track } from "./server.js";
import {
  canConfirmAC,
  confirmed,
  connector,
  count,
  days,
  goTo,
  linked,
  nextXp,
  noAccounts,
  page,
  today,
  u,
  update,
} from "./state.js";
import { feelRow, plural } from "./today.js";

// The form survives the other screens, with everything already typed.
let draft = null,
  attempt,
  accepted,
  photo = "",
  beeReceipt;

function draw() {
  if (u.tour)
    return `${say("Cole o problema e mande a foto!")}<div id="formSlot"></div>`;
  return `<div class="entry"><div><h1>${days.has(today) ? "Mais um?" : "Resolveu?"}</h1><button data-do="1" class="fire ${flame(u.habit, days.has(today), today)}">${burning(flame(u.habit, days.has(today), today))}${count} ${plural(count)}</button></div>${rat}</div>
 <div id="formSlot"></div>
 <button class="suggestLink" data-do="0">Ainda não fiz, me sugere um ${icon("chevron-right")}</button>`;
}
function ready() {
  const slot = $("#formSlot");
  if (draft) {
    slot.append(draft);
    const recentButton = draft.querySelector('[data-do="recent"]');
    if (recentButton) recentButton.hidden = noAccounts();
    infer();
    evidence();
    // Connecting an account empties the answers, so the title is read again.
    if (
      !accepted &&
      !beeReceipt &&
      !draft.querySelector("#matches").hasChildNodes()
    )
      readTitle(draft);
    return;
  }
  // Only the tutorial fills the problem in. Anyone else may have another one.
  const q = u.tour ? opened : null;
  slot.innerHTML = proofForm(q);
  slot.querySelector('[data-do="recent"]').hidden = noAccounts();
  draft = $("#log");
  attempt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  accepted = null;
  photo = "";
  infer();
  evidence();
  if (linked(q?.s)) loadAccepts(draft, q.id);
}
export const screen = { draw, ready };

// Also knows the AtCoder problems that are not in the catalog.
const problem = (text) => lookup(text) || atcoderTask(text);
function infer() {
  const f = $("#log");
  if (!f) return;
  const value = f.elements.title.value.trim();
  const q = problem(value);
  const beeCode = q?.s === "beecrowd" ? q.id : !q && beeProblemId(value);
  if (beeReceipt && beeReceipt.code !== beeCode) clearBee();
  const bee = $("#beeBox");
  bee.hidden = !!value && !beeCode && submissionOf(value)?.site !== "beecrowd";
  bee.querySelector("button").textContent = beeReceipt
    ? "Editar submissão do beecrowd"
    : accepted?.site === "beecrowd"
      ? "Usar captura do beecrowd"
      : "Importar do beecrowd";
  // The suggestion taken today is one tap away, never in the way.
  const taken = !value && opened;
  $("#taken").hidden = !taken;
  if (taken) $("#taken").textContent = "Fiz o " + opened.name;
  const select = f.elements.category;
  if (!select.dataset.manual) select.value = q?.tag || "";
  // The category list only shows up when the problem is unknown.
  select.hidden = q?.tag
    ? !select.dataset.manual
    : !q && (!value || !select.dataset.settled);
  const tag = select.value || q?.tag;
  $("#found").hidden = !q;
  $("#found").innerHTML = q
    ? `${balloon(family(tag))}<div><b>${esc(q.name)}</b><em>${esc([tag || q.s, q.r].filter(Boolean).join(" · "))}</em></div>${select.hidden ? '<button type="button" data-do="recat">Trocar</button>' : ""}`
    : "";
}
// What proves the solution so far, and what the button does with it.
function evidence() {
  const f = $("#log");
  if (!f) return;
  const canSkip = accepted && confirmed(accepted.site);
  const title = f.elements.title.value.trim(),
    known = problem(title),
    level = known?.r || accepted?.level;
  const beeTime =
    beeReceipt?.submittedAt ||
    (accepted?.site === "beecrowd" && accepted.submittedAt);
  const date = beeTime ? beeDate(beeTime, today) : accepted?.date;
  const old = date && !isOpen(date, today);
  const canProve =
    beeReceipt ||
    (canConfirmAC(known?.s) && (known.s !== "beecrowd" || u.bee));
  if (beeReceipt) $("#beeDay").textContent = "Dia de treino · " + br(date);
  $("#evidence").textContent = old
    ? "Aceite de " + br(date) + " · Só histórico"
    : canSkip
      ? "✓ AC confirmado"
      : title &&
          !known &&
          !accepted &&
          !submissionOf(title) &&
          !beeProblemId(title) &&
          f.elements.category.dataset.settled
        ? "Não achei, tente o link do problema"
        : "";
  // Offered right when it is worth something.
  const connect = $("#connect");
  connect.hidden =
    old ||
    beeReceipt ||
    known?.s === "beecrowd" ||
    !canProve ||
    confirmed(known.s);
  if (!connect.hidden) {
    connect.dataset.do = connector(known.s);
    connect.textContent =
      (linked(known.s) ? "Confirmar " : "Conectar ") + known.s;
  }
  if (canSkip && beeTime)
    $("#evidence").textContent += " · Treino de " + br(date);
  const btn = f.querySelector(".primary");
  btn.disabled =
    (!canSkip && !photo) || submissionOf(title)?.site === "beecrowd";
  btn.textContent = old
    ? "Guardar no histórico"
    : "Registrar · +" + nextXp(canSkip, level, date) + " XP";
}
onCatalog(() => {
  infer();
  evidence();
});

let reading,
  // The form is the first screen, so it only counts as open once it is used.
  started;
function touch() {
  if (!attempt || started === attempt) return;
  started = attempt;
  track("form", attempt);
}
function resetDraft() {
  clearTimeout(reading);
  clearBee();
  draft = null;
  accepted = null;
  photo = "";
  attempt = null;
}
export const reset = resetDraft;
// An account that changed may confirm what it could not before.
export function readAgain(forget) {
  if (forget) accepted = null;
  draft?.querySelector("#matches")?.replaceChildren();
}
function proof(other, custom) {
  const q = custom || (other ? null : p);
  if (dialog.open) dialog.close();
  if (
    q &&
    draft &&
    draft.elements.title.value !== q.title &&
    draft.elements.title.value.trim() &&
    photo
  ) {
    changePage(5);
    toast("Termine este registro primeiro");
    return;
  }
  changePage(5);
  if (!q) return;
  const f = $("#log");
  f.elements.title.value = q.title;
  touch();
  accepted = null;
  delete f.elements.category.dataset.manual;
  f.elements.category.dataset.settled = "1";
  infer();
  evidence();
  if (!f.elements.category.value && q.category)
    f.elements.category.value = q.category;
  const known = lookup(q.title);
  if (linked(known?.s)) loadAccepts(f, known.id);
}
async function loadAccepts(form, code, includeBee = false) {
  const target = $("#matches");
  if (!target) return;
  target.textContent = "Procurando seus aceites…";
  try {
    const task = code && lookup(form.elements.title.value)?.s === "CSES";
    const list = await api(
      includeBee ? "recent?bee=1" : task ? "recent?cses=" + code : "recent",
    );
    if (
      !form.isConnected ||
      form !== draft ||
      (code && problem(form.elements.title.value)?.id !== code)
    )
      return;
    const matches = code ? list.filter((a) => a.code === code) : list;
    target.innerHTML =
      matches
        .map(
          (a) =>
            `<button class="line" type="button" data-do="pick" data-code="${esc(a.code)}" data-site="${a.site}" data-date="${a.date}" data-id="${a.id}" data-at="${Number(a.submittedAt)}">${esc((["beecrowd", "CSES"].includes(a.site) ? a.site + " " : "") + a.code + (a.name ? " · " + a.name : ""))} · ${br(a.date)}</button>`,
        )
        .join("") ||
      `<p class="hint">Nenhum AC recente${code ? ", mande a foto" : ""}</p>`;
    if (code && matches.length) target.querySelector("button").click();
  } catch (e) {
    if (form.isConnected)
      target.textContent = includeBee
        ? e.message
        : "Não deu pra ver seus aceites, tente de novo";
  }
}
// Looks for the AC behind a link or a CSES problem, once the typing stops.
function readTitle(form) {
  clearTimeout(reading);
  const address = form.elements.title.value;
  if (submissionOf(address))
    reading = setTimeout(() => openLink(form, address), 400);
  else {
    const q = problem(address);
    if (linked(q?.s))
      reading = setTimeout(() => {
        if (form === draft && form.elements.title.value === address)
          loadAccepts(form, q.id);
      }, 500);
  }
}
// A pasted address of an AC fills in the problem and dispenses with the photo.
async function openLink(form, address) {
  const current = () =>
    form.isConnected && form === draft && form.elements.title.value === address;
  if (!current()) return;
  const target = $("#matches");
  const link = submissionOf(address);
  if (link.site === "beecrowd" && !u.bee) {
    target.textContent = "Essa submissão é privada, use Importar do beecrowd";
    return;
  }
  if (link.site === "CSES" && !u.csesUser) {
    target.innerHTML = `<p class="hint">Conecte o CSES pra usar esse link</p><button type="button" class="external" data-do="verifyCses">Conectar CSES</button>`;
    return;
  }
  target.innerHTML = `<p class="hint">Conferindo o AC no ${link.site}…</p>`;
  try {
    const canonical = link.site === "beecrowd" ? beeRunLink(link.id) : address;
    const found = await api("submission", { link: canonical });
    if (!current()) return;
    accepted = { ...found, level: found.rating, link: canonical };
    form.elements.title.value =
      found.title ||
      found.site + " " + found.code + (found.name ? " · " + found.name : "");
    form.elements.category.dataset.settled = "1";
    target.innerHTML = confirmed(found.site)
      ? ""
      : `<p class="hint">Achei seu AC! Falta confirmar a conta</p><button type="button" class="external" data-do="${found.site === "AtCoder" ? "verifyAt" : "verify"}">Confirmar ${esc(found.site)}</button>`;
    infer();
    evidence();
  } catch (e) {
    if (current())
      target.innerHTML = `<p class="hint" role="alert">${esc(e.message)}</p>`;
  }
}

function clearBee() {
  beeReceipt = null;
  $("#beeDetails")?.replaceChildren();
}
function importBee(log, paste) {
  const form = $("#log");
  // Pasting into the title can replace a prefilled suggestion. In the
  // importer itself, keep the selected problem or run as a constraint.
  const input = log ? log.url : paste ? "" : form.elements.title.value;
  const q = lookup(input);
  const link = submissionOf(input);
  const code = log
    ? beeProblemId(log.url)
    : q?.s === "beecrowd"
      ? q.id
      : beeProblemId(input);
  const previous = paste
    ? null
    : beeReceipt || (accepted?.site === "beecrowd" ? accepted : null);
  const run = log
    ? log.beeRun
    : link?.site === "beecrowd"
      ? link.id
      : previous?.run || previous?.id;
  beeForm({
    modal,
    lookup,
    code,
    run,
    log,
    paste,
    linked: u.bee,
    submittedAt: log ? log.submittedAt : previous?.submittedAt,
    async apply(receipt, question) {
      if (log) {
        update(
          await api("beeReview", {
            n: log.n,
            receipt: { ...receipt, share: true },
          }),
        );
        dialog.close();
        toast(
          u.logs.find((l) => l.n === log.n)?.beeReview === "auto"
            ? "AC conferido pela captura!"
            : "Não li o AC na captura, o admin vai conferir",
        );
        return;
      }
      if (form !== draft || !form.isConnected) return;
      clearTimeout(reading);
      accepted = null;
      beeReceipt = receipt;
      form.elements.title.value = question.title;
      delete form.elements.category.dataset.manual;
      form.elements.category.dataset.settled = "1";
      $("#matches").replaceChildren();
      $("#beeDetails").innerHTML = beeDetails(receipt, u.bee);
      $("#logError").textContent = "";
      dialog.close();
      infer();
      evidence();
    },
  });
}

document.addEventListener("paste", (e) => {
  if (!e.target.matches("#log [name=title]")) return;
  const text = e.clipboardData?.getData("text/plain");
  if (!text || !beeClipboard(text)) return;
  e.preventDefault();
  importBee(null, text);
});
document.addEventListener("input", (e) => {
  if (e.target.form?.id !== "log") return;
  touch();
  if (e.target.name === "category") {
    e.target.dataset.manual = "1";
    infer();
  }
  if (e.target.name !== "title") return;
  const f = e.target.form;
  accepted = null;
  clearBee();
  $("#matches").innerHTML = "";
  clearTimeout(reading);
  // Some mobile keyboards insert clipboard text without a paste event.
  const inserted = e.data || e.target.value;
  if (beeClipboard(inserted)) {
    e.target.value = "";
    infer();
    evidence();
    return importBee(null, inserted);
  }
  readTitle(f);
  delete f.elements.category.dataset.manual;
  infer();
  evidence();
});
document.addEventListener("change", ({ target: t }) => {
  const form = t.form;
  if (form?.id !== "log") return;
  touch();
  if (t.id === "problem") {
    form.elements.category.dataset.settled = "1";
    infer();
    evidence();
  }
  if (t.id === "file" || t.id === "camera")
    readPicture(
      t,
      (src) => {
        if (form !== draft) return;
        // The permission was only for the picture that was there.
        if (photo && $("#shareBee")) $("#shareBee").checked = false;
        photo = src;
        evidence();
      },
      // Keep the small text of a tall phone screenshot legible.
      beeReceipt ? 2400 : 1600,
    );
});

export const actions = {
  importBee: () => importBee(),
  async checkBee(b) {
    const receipt = beeReceipt;
    const link = beeRunLink(receipt.run);
    const found = await api("submission", { link });
    if (!b.isConnected || receipt !== beeReceipt) return;
    if (found.site !== "beecrowd" || found.code !== receipt.code)
      throw Error("O problema não confere com o AC do beecrowd");
    clearBee();
    accepted = { ...found, link };
    infer();
    evidence();
  },
  clearBee() {
    clearBee();
    infer();
    evidence();
  },
  requestBee: (b) =>
    importBee(u.logs.find((l) => l.n === Number(b.dataset.n))),
  recat() {
    const select = $("#log").elements.category;
    select.dataset.manual = "1";
    infer();
    select.focus();
  },
  recent: () => loadAccepts($("#log"), null, !!u.bee),
  pick(b) {
    const f = $("#log");
    const { id, date, site, code, at } = b.dataset;
    touch();
    clearBee();
    accepted = { id: Number(id), date, site, submittedAt: Number(at) };
    f.elements.title.value = (site === "CSES" ? "CSES " : "") + code;
    $("#matches").innerHTML = "";
    f.elements.category.dataset.settled = "1";
    infer();
    evidence();
  },
  quick() {
    roam(true);
    proof(
      true,
      u.tour && opened && !draft?.elements.title.value ? opened : null,
    );
  },
  proof: () => proof(!p),
  other: () => proof(true),
  resumeOpened: () => proof(false, opened),
  resume: (b) => proof(false, u.practice[Number(b.dataset.i)]),
  async practice(b) {
    const f = $("#log");
    if (!f.elements.title.reportValidity()) return;
    b.disabled = true;
    try {
      const saved = await api("practice", Object.fromEntries(new FormData(f)));
      resetDraft();
      goTo(0);
      update(saved);
      window.scrollTo(0, 0);
      dialog.close();
      toast("Tá no caderno, a revanche vem aí!");
    } finally {
      b.disabled = false;
    }
  },
};
const mine = () => u.board.find((a) => a.me);
const rank = () => u.board.indexOf(mine()) + 1;
// The number climbs from what the person had to what they have now.
function countUp(from, to) {
  if (
    !window.requestAnimationFrame ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const node = $(".reward .xpCount");
  const start = performance.now();
  const tick = (t) => {
    if (!node?.isConnected) return;
    const f = Math.min(1, Math.max(0, (t - start - 400) / 650));
    node.textContent = Math.round(from + (to - from) * f);
    if (f < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
export const forms = {
  async log(data, f, b) {
    if (!photo && !(accepted && confirmed(accepted.site)))
      throw Error("Faltou a foto");
    const before = {
      done: days.has(today),
      tour: u.tour,
      rating: u.rating,
      xp: mine().xp,
    };
    b.textContent = "Enchendo o balão…";
    const ladder = steps();
    const sentBee = !!beeReceipt;
    const updated = await api("log", {
      ...data,
      bee: beeReceipt
        ? { ...beeReceipt, share: $("#shareBee").checked }
        : undefined,
      photo,
      attempt,
      submission: accepted?.id,
      site: accepted?.site,
      link: accepted?.link,
    });
    const log = updated.logs.find((l) => l.attempt === attempt);
    resetDraft();
    goTo(0);
    noMore();
    update(updated);
    window.scrollTo(0, 0);
    if (opened?.title === log?.title) remember(null);
    const { xp } = mine();
    const points = u.rating - before.rating;
    const first = log?.credited && !before.done;
    if (!log?.credited) toast("Guardado no histórico · sem XP");
    else if (!first)
      toast(
        "Mais um balão!" +
          (log.xp ? " +" + log.xp + " XP" : "") +
          (points > 0 ? " · Rating +" + points : ""),
      );
    else {
      modal(
        "",
        party({
          category: log.category,
          count,
          xp,
          rank: rank(),
          debut: before.tour,
          points: Math.max(0, points),
          ask: feelRow(log),
        }),
      );
      dialog.classList.add("party");
      countUp(before.xp, xp);
      if (page === 0 && days.has(today)) $(".now")?.classList.add("earned");
    }
    if (sentBee && log?.credited)
      toast(
        log.beeReview === "auto"
          ? "AC conferido pela captura! +" + log.xp + " XP"
          : log.beeReview === "pending"
            ? "Não li o AC na captura, o admin vai conferir"
            : "Não li o AC na captura. Dá pra pedir conferência no calendário",
      );
    // The rating may have moved too, and that alone climbs nothing.
    const up = climbed(ladder, steps(before.rating));
    if (up) toast("Subiu de nível! " + up.name + " agora é " + up.level);
  },
};
