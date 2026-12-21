import { submissionOf } from "./links.js";

// A problem number and a private run number are different identifiers.
// Parse locally. Never send an address supplied by a player to fetch().
const problem = /^(?:(?:bee(?:crowd)?|bcrowd|uri)\s*)?(?:#\s*)?([1-9]\d{3})$/i;
const judge =
  /^(?:(?:judge\.|www\.)?beecrowd\.com(?:\.br)?|(?:www\.)?urionlinejudge\.com\.br)\/(?:judge\/)?(?:(?:pt|en|es)\/)?(?:problems\/(?:view|fullscreen)|runs\/add)\/([1-9]\d{3})$/i;
const repository =
  /^(?:resources\.)?(?:beecrowd\.com(?:\.br)?|urionlinejudge\.com\.br)\/(?:judge\/)?repository\/uoj_([1-9]\d{3})(?:_(?:pt|en|es))?\.html$/i;
export function beeProblemId(input) {
  const text = String(input || "").trim();
  const id = text.match(problem)?.[1];
  if (id) return id;
  const address = text
    .replace(/^https?:\/\//i, "")
    .split(/[?#]/)[0]
    .replace(/\/$/, "");
  return address.match(judge)?.[1] || address.match(repository)?.[1];
}

// Only for an explicit beecrowd receipt. A new or retired problem might
// have no entry in the pinned catalog, so leave the name and rating blank.
export function uncataloguedBee(id) {
  if (!/^[1-9]\d{3}$/.test(id)) return;
  return {
    s: "beecrowd",
    id,
    title: "beecrowd " + id,
    url: "https://judge.beecrowd.com/pt/problems/view/" + id,
  };
}

const runId = /^[1-9]\d{0,14}$/;
const stamp =
  /\b(\d{2})\/(\d{2})\/(\d{4}|\d{2})[ ,T]+(\d{1,2}:\d{2}(?::\d{2})?)\b/;
const iso = /\b(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)\b/;
// The table shows the time in the player's profile. The form previews it in
// Brasília time and allows correcting it before submitting a photo.
export function beeTime(value) {
  const local = value.match(stamp);
  const [, y, m, d, time] = local
    ? ["", local[3].padStart(4, "20"), local[2], local[1], local[4]]
    : value.match(iso) || [];
  if (!time) return null;
  const date = y + "-" + m + "-" + d;
  const clock = time.replace(/^(\d):/, "0$1:");
  const expected = date + "T" + clock + (clock.length === 5 ? ":00" : "");
  const at = Date.parse(expected + "-03:00") / 1000;
  // Round-trip to reject invalid dates and skipped hours. Old submissions can
  // be from when São Paulo still used daylight saving time (UTC-02).
  if (!Number.isFinite(at)) return null;
  if (beeLocalTime(at) === expected) return at;
  return beeLocalTime(at - 3600) === expected ? at - 3600 : null;
}
const localFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
export function beeLocalTime(at) {
  return localFormat.format(new Date(at * 1000)).replace(" ", "T");
}

const verdict = /(?:^|\s)(?:accepted|aceito|aceita|aceptado|ac)(?=\s|$)/i;
const refused =
  /\b(?:wrong answer|time limit|runtime error|compilation error|presentation error|in queue|not accepted|rejected|em fila|não aceit[oa]|no aceptado|judging|pending)\b/i;
const shortError = /\b(?:wa|tle|mle|rte|ce)\b/i;
const number = /(?:^|\s)#?([1-9]\d{4,14})(?=\s|$)/g;
// A legacy run can be shorter than a problem code. Identify it only by
// position in a complete pair of cells, never by a lone four-digit number.
const legacyPair = /^[\s|;]*#?([1-9]\d{0,3})[\s|;]+#?([1-9]\d{3})\b/;
const markdown = /\[([^\]\r\n]{1,220})\]\((https?:\/\/[^\s()]{1,350})\)/gi;

// Only return identifiers and the timestamp. Text from a clipboard is a
// shortcut for filling a form, never evidence of ownership or a verdict.
function readRow(line) {
  // A browser copies plain cells. A messenger may preserve the four links
  // (run, problem, title, verdict). Check the destinations against the row.
  const urls = [];
  const cells = line.replace(markdown, (_, label, url) => {
    urls.push(url);
    return label;
  });
  const row = cells.replace(/[|;\s]+/g, " ").trim();
  const result = row.match(verdict);
  // An abbreviation before the verdict can be a title, e.g. "Ranking turismo CE".
  if (!result || refused.test(row) || shortError.test(row.slice(result.index)))
    return;
  // Two rows flattened into one by a keyboard have no reliable boundary.
  const tail = row.slice(result.index + result[0].length);
  if (verdict.test(tail) || tail.match(number)) return;
  const head = row.slice(0, result.index).replace(stamp, " ").replace(iso, " ");
  const runs = [...head.matchAll(number)];
  const old = head.match(legacyPair);
  if (runs.length !== (old ? 0 : 1)) return;
  const run = old?.[1] || runs[0][1];
  const rest = old ? "" : head.slice(runs[0].index + runs[0][0].length);
  const code =
    old?.[2] || rest.match(/(?:^|\s)#?([1-9]\d{3})(?=\s|[-–·:]|$)/)?.[1];
  if (!code) return;
  for (const url of urls) {
    const link = submissionOf(url);
    if (link?.site === "beecrowd" && link.id === Number(run)) continue;
    if (beeProblemId(url) !== code) return;
  }
  return { run: Number(run), code, submittedAt: beeTime(row) };
}
export function beeRows(text) {
  if (text.length > 32000) return [];
  // Some mobile browsers put every cell on a new line. Start a fresh group
  // for every run, even when the previous one had no verdict.
  const groups = [];
  for (const line of text.split(/\r\n?|\n/)) {
    if (!line.trim()) continue;
    if (
      !groups.length ||
      legacyPair.test(line.replace(markdown, "$1")) ||
      /^[\s|;]*\[?#?[1-9]\d{4,14}(?=[\s|;]|\]\(|$)/.test(line)
    )
      groups.push([]);
    groups.at(-1).push(line);
  }
  const byRun = new Map();
  for (const group of groups) {
    const item = readRow(group.join(" "));
    if (!item) continue;
    const old = byRun.get(item.run);
    if (old && (old.code !== item.code || old.submittedAt !== item.submittedAt))
      return [];
    byRun.set(item.run, item);
  }
  return [...byRun.values()];
}

// The text read from a screenshot must show the same Accepted, in one row.
// Anything illegible or different counts as not seen.
export function beeSeen(text, { run, code, submittedAt }) {
  const at = text.search(new RegExp("(?<!\\d)" + run + "(?!\\d)"));
  if (at < 0) return false;
  const rest = text.slice(at);
  // A long title may wrap, so try the line and then the whole group.
  return [rest.split("\n")[0], rest].some((part) =>
    beeRows(part).some(
      (row) =>
        row.run === run &&
        row.code === code &&
        row.submittedAt &&
        Math.floor(row.submittedAt / 60) === Math.floor(submittedAt / 60),
    ),
  );
}

// An invalid pasted table belongs in the importer too. Avoid putting any
// private cells into the ordinary title field, including rejected runs.
export function beeClipboard(text) {
  const cells = text.replace(markdown, "$1");
  return (
    /(?:^|[\s|;])#?[1-9]\d{4,14}[\s|;]+#?[1-9]\d{3}\b/.test(cells) ||
    (legacyPair.test(cells) && (verdict.test(cells) || refused.test(cells))) ||
    (/\/runs\/code\/\d+/i.test(text) && /\/problems\/view\/\d+/i.test(text))
  );
}

export const beeRunLink = (id) =>
  "https://judge.beecrowd.com/pt/runs/code/" + id;

export function beeReceiptError(receipt, problemCode, now = Date.now()) {
  if (
    !receipt ||
    !Number.isSafeInteger(receipt.run) ||
    !runId.test(String(receipt.run))
  )
    return "Confira o número da submissão no beecrowd";
  if (!problemCode || receipt.code !== problemCode)
    return "O número do problema não confere com a submissão";
  const at = receipt.submittedAt;
  if (
    !Number.isSafeInteger(at) ||
    at < Date.UTC(2011, 0, 1) / 1000 ||
    at * 1000 > now
  )
    return "Confira a data e a hora da submissão em horário de Brasília";
}
