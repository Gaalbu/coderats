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
  ["beecrowd", "Extremamente Básico", 800, 1001, "", "Matemática"],
  ["beecrowd", "Área do Círculo", 800, 1002, "", "Matemática"],
  ["beecrowd", "DDD", 900, 1050, "", "Seleção"],
  ["beecrowd", "Criptografia", 1100, 1024, "", "Strings"],
  ["beecrowd", "Diamantes e Areia", 1200, 1069, "", "Pilha"],
  ["beecrowd", "Camisetas", 1300, 1258, "", "Ordenação"],
];
// Questions the administrator approved, as if they were another site.
export const ours = "ACaí";
export function choices(user, site, remote = [], added = []) {
  const done = new Set(user.logs.map((l) => l.title.toLowerCase()));
  const past = user.past || new Set();
  const seen = new Set();
  const official = new Map(remote.map((row) => [row[2] + row[3], row[5]]));
  const items = [];
  for (const [s, name, r, c, i, tag, tags, solved, link] of [
    ...local.map((p) => ["Codeforces", ...p]),
    ...extra,
    ...remote.map((p) => ["Codeforces", ...p]),
    ...atcoder.map((p) => ["AtCoder", ...p]),
    ...beecrowd.map(([name, r, c, tag]) => ["beecrowd", name, r, c, "", tag]),
    ...cses.map(([name, r, c, tag]) => ["CSES", name, r, c, "", tag]),
    ...added.map((q) => [ours, q.name, q.level, q.n, "", q.category, null, 0, q.url]),
  ]) {
    if (site !== "Todos" && s !== site) continue;
    const id =
      s === "AtCoder" ? c.toUpperCase() + " " + i.toUpperCase() : c + i;
    const title = s + " " + id + " · " + name;
    if (seen.has(title) || done.has(title.toLowerCase())) continue;
    seen.add(title);
    if (s === "Codeforces" && past.has(id)) continue;
    const url = link
      ? link
      : s === "Codeforces"
        ? "https://codeforces.com/problemset/problem/" + c + "/" + i
        : s === "beecrowd"
          ? "https://judge.beecrowd.com/pt/problems/view/" + c
          : s === "CSES"
            ? "https://cses.fi/problemset/task/" + c
            : "https://atcoder.jp/contests/" + c + "/tasks/" + c + "_" + i;
    items.push({
      s,
      name,
      r,
      id,
      title,
      url,
      tag: tag || "Outros",
      tags: (s === "Codeforces" && official.get(id)) || tags || (tag ? [tag] : []),
      solved: solved || 0,
      distance: Math.abs(r - user.rating),
    });
  }
  return items.sort((a, b) => a.distance - b.distance);
}
