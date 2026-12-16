// Upcoming contests: the official Codeforces API and the public AtCoder page.
const hour = 3600000;
const text = (s) =>
  s
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
export function parseCodeforces(list) {
  return list
    .filter((c) => c.phase === "BEFORE" && c.startTimeSeconds)
    .map((c) => ({
      id: "cf" + c.id,
      site: "Codeforces",
      name: c.name,
      start: c.startTimeSeconds * 1000,
      minutes: Math.round(c.durationSeconds / 60),
      url: "https://codeforces.com/contests/" + c.id,
    }));
}
export function parseAtCoder(html) {
  // The page always has the first table, so without it the layout changed.
  const [, table] = html.split('id="contest-table-upcoming"');
  if (!table) {
    if (html.includes('id="contest-table-')) return [];
    throw Error("A página do AtCoder mudou");
  }
  const body = table.split("</table>")[0].split("<tbody>")[1] || "";
  return body.split("<tr>").flatMap((row) => {
    const [, date, time, zone, minutes] =
      row.match(
        /<time[^>]*>(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)([+-]\d\d)(\d\d)</,
      ) || [];
    const [, id, name] =
      row.match(/<a href="\/contests\/([\w-]+)">([\s\S]*?)<\/a>/) || [];
    const [, h, m] = row.match(/<td[^>]*>\s*(\d+):(\d\d)\s*<\/td>/) || [];
    if (!date || !id || !h) return [];
    return {
      id: "at" + id,
      site: "AtCoder",
      name: text(name),
      start: Date.parse(date + "T" + time + zone + ":" + minutes),
      minutes: Number(h) * 60 + Number(m),
      url: "https://atcoder.jp/contests/" + id,
    };
  });
}
export function contests(cf) {
  const sources = {
    Codeforces: async () => parseCodeforces(await cf("contest.list?gym=false")),
    AtCoder: async () => {
      const r = await fetch("https://atcoder.jp/contests/?lang=en", {
        signal: AbortSignal.timeout(9000),
      });
      if (!r.ok) throw Error("AtCoder " + r.status);
      return parseAtCoder(await r.text());
    },
  };
  const kept = {};
  let expires = 0,
    loading;
  // One site down does not hide the other, and its last list still counts.
  async function load() {
    const names = Object.keys(sources);
    const all = await Promise.allSettled(names.map((s) => sources[s]()));
    all.forEach((r, i) => {
      if (r.status === "fulfilled") kept[names[i]] = r.value;
      else console.error("Contests do " + names[i] + ":", r.reason.message);
    });
    const failed = all.some((r) => r.status === "rejected");
    expires = Date.now() + (failed ? hour / 12 : hour);
  }
  return async () => {
    if (Date.now() >= expires)
      await (loading ??= load().finally(() => (loading = null)));
    return {
      list: Object.values(kept)
        .flat()
        .filter((c) => c.start > Date.now())
        .sort((a, b) => a.start - b.start),
      // Only these lists are complete enough to say a contest was cancelled.
      sites: Object.keys(kept),
    };
  };
}
