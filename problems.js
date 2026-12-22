import { atcoder, beecrowd, cses } from "./catalog.js";
const local = [
  ["Watermelon", 800, 4, "A", "Matemática"],
  ["Way Too Long Words", 800, 71, "A", "Strings"],
  ["Team", 800, 231, "A", "Implementação"],
  ["Petya and Strings", 800, 112, "A", "Strings"],
  ["Twins", 900, 160, "A", "Guloso"],
  ["Taxi", 1100, 158, "B", "Guloso"],
  ["Books", 1400, 279, "B", "Dois ponteiros"],
  ["Dijkstra?", 1900, 20, "C", "Grafos"],
];
const extra = [
  ["AtCoder", "Product", 800, "abc086", "a", "Matemática"],
  ["AtCoder", "Placing Marbles", 800, "abc081", "a", "Strings"],
  ["AtCoder", "Traveling", 1100, "abc086", "c", "Simulação"],
  ["AtCoder", "Frog 1", 1200, "dp", "a", "Programação dinâmica"],
  ["AtCoder", "Knapsack 1", 1400, "dp", "d", "Programação dinâmica"],
  ["AtCoder", "LCS", 1600, "dp", "f", "Programação dinâmica"],
];
// Questions the administrator approved, as if they were another site.
export const ours = "ACaí";
const none = [];
const address = {
  Codeforces: (c, i) => "https://codeforces.com/problemset/problem/" + c + "/" + i,
  AtCoder: (c, i) => "https://atcoder.jp/contests/" + c + "/tasks/" + c + "_" + i,
  beecrowd: (c) => "https://judge.beecrowd.com/pt/problems/view/" + c,
  CSES: (c) => "https://cses.fi/problemset/task/" + c,
};
// Every problem there is, built only once for each pair of lists.
const built = new WeakMap();
export function catalog(remote = none, added = none) {
  const last = built.get(remote);
  if (last?.added === added) return last.all;
  const seen = new Set(),
    all = [];
  const official = new Map(remote.map((row) => [row[2] + row[3], row[5]]));
  const add = (s, name, r, c, i, tag, tags, solved, link) => {
    const id =
      s === "AtCoder" ? c.toUpperCase() + " " + i.toUpperCase() : c + i;
    const title = s + " " + id + " · " + name;
    if (seen.has(title)) return;
    seen.add(title);
    all.push({
      s,
      name,
      r,
      id,
      title,
      low: title.toLowerCase(),
      url: link || address[s](c, i),
      tag: tag || "Outros",
      tags: (s === "Codeforces" && official.get(id)) || tags || (tag ? [tag] : []),
      solved: solved || 0,
    });
  };
  for (const p of local) add("Codeforces", ...p);
  for (const p of extra) add(...p);
  for (const p of remote) add("Codeforces", ...p);
  for (const p of atcoder) add("AtCoder", ...p);
  for (const [name, r, c, tag] of beecrowd) add("beecrowd", name, r, c, "", tag);
  for (const [name, r, c, tag] of cses) add("CSES", name, r, c, "", tag);
  for (const q of added)
    add(ours, q.name, q.level, q.n, "", q.category, null, 0, q.url);
  built.set(remote, { added, all });
  return all;
}
// What the person has not solved yet, the closest to their rating first.
export function choices(user, site, remote, added) {
  const done = new Set(user.logs.map((l) => l.title.toLowerCase()));
  const beeDone = new Set(user.logs.filter((l) => l.source === "beecrowd").map((l) => l.url));
  const past = user.past || new Set();
  // One pile for each distance keeps the order of the lists inside it.
  const piles = new Map();
  for (const q of catalog(remote, added)) {
    if (
      (site !== "Todos" && q.s !== site) ||
      done.has(q.low) ||
      (q.s === "Codeforces" && past.has(q.id)) ||
      (q.s === "beecrowd" && beeDone.has(q.url))
    )
      continue;
    const far = Math.abs(q.r - user.rating);
    if (!piles.has(far)) piles.set(far, []);
    piles.get(far).push(q);
  }
  return [...piles].sort((a, b) => a[0] - b[0]).flatMap(([, pile]) => pile);
}
