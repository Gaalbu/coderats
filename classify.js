import { catalog, ours } from "./problems.js";
import { plain } from "./text.js";
import { beeProblemId } from "./beecrowd.js";
const translations = {
  "2-sat": "2-SAT",
  "binary search": "Busca binária",
  bitmasks: "Máscaras de bits",
  "brute force": "Força bruta",
  "chinese remainder theorem": "Teoria dos números",
  combinatorics: "Combinatória",
  "constructive algorithms": "Construção",
  "data structures": "Estruturas de dados",
  "dfs and similar": "Busca em grafos",
  "divide and conquer": "Divisão e conquista",
  dp: "Programação dinâmica",
  dsu: "Conjuntos disjuntos",
  "expression parsing": "Análise sintática",
  fft: "FFT",
  flows: "Fluxo em grafos",
  games: "Teoria dos jogos",
  geometry: "Geometria",
  "graph matchings": "Emparelhamento",
  graphs: "Grafos",
  greedy: "Guloso",
  hashing: "Hashing",
  implementation: "Implementação",
  interactive: "Interativo",
  math: "Matemática",
  matrices: "Matrizes",
  "meet-in-the-middle": "Meet in the middle",
  "number theory": "Teoria dos números",
  probabilities: "Probabilidade",
  schedules: "Escalonamento",
  "shortest paths": "Caminhos mínimos",
  sortings: "Ordenação",
  "string suffix structures": "Estruturas de sufixos",
  strings: "Strings",
  "ternary search": "Busca ternária",
  trees: "Árvores",
  "two pointers": "Dois ponteiros",
};
export const categories = [
  ...new Set([
    ...Object.values(translations),
    "Pilha",
    "Fila",
    "Simulação",
    "Seleção",
    "SQL",
    "Recursão",
    "Outros",
  ]),
].sort((a, b) => a.localeCompare(b, "pt-BR"));
// Subjects without a ladder of their own count for a bigger one.
export const parents = {
  "2-SAT": "Grafos",
  "Análise sintática": "Strings",
  "Busca ternária": "Busca binária",
  Emparelhamento: "Grafos",
  Escalonamento: "Guloso",
  FFT: "Matemática",
  Fila: "Estruturas de dados",
  Matrizes: "Matemática",
  "Meet in the middle": "Força bruta",
  Pilha: "Estruturas de dados",
  Recursão: "Implementação",
  Seleção: "Implementação",
  Simulação: "Implementação",
};
// Balloon color of each category. Anything not listed is implementation.
const families = {
  graph: [
    "2-SAT",
    "Árvores",
    "Busca em grafos",
    "Caminhos mínimos",
    "Conjuntos disjuntos",
    "Emparelhamento",
    "Fluxo em grafos",
    "Grafos",
  ],
  math: [
    "Combinatória",
    "FFT",
    "Geometria",
    "Matemática",
    "Matrizes",
    "Probabilidade",
    "Teoria dos jogos",
    "Teoria dos números",
  ],
  text: ["Análise sintática", "Estruturas de sufixos", "Hashing", "Strings"],
  dp: [
    "Divisão e conquista",
    "Máscaras de bits",
    "Meet in the middle",
    "Programação dinâmica",
    "Recursão",
  ],
  data: [
    "Busca binária",
    "Busca ternária",
    "Dois ponteiros",
    "Estruturas de dados",
    "Fila",
    "Ordenação",
    "Pilha",
  ],
};
export const family = (category) =>
  Object.keys(families).find((k) => families[k].includes(category)) || "code";
export function tags(list) {
  return [
    ...new Set(
      list
        .map((k) => translations[k] || k)
        .filter((k) => categories.includes(k)),
    ),
  ];
}
const clean = (s) => plain(s).replace(/\s+/g, " ").trim();
// "Grid Paths 1" is how many people write "Grid Paths I".
const roman = (name) =>
  name.replace(/ ([1-5])$/, (_, n) => " " + ["i", "ii", "iii", "iv", "v"][n - 1]);
const key = (s) =>
  clean(s)
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/[?#].*$/, "")
    .replace(/\/$/, "");
// Codeforces has two addresses for the same problem, and a nickname.
const typed = (s) =>
  key(s)
    .replace(
      /^codeforces\.com\/(?:problemset\/problem\/(\d+)|contest\/(\d+)\/problem)\/(\w+)$/,
      "codeforces $1$2$3",
    )
    .replace(/^cf ?(?=\d)/, "codeforces ");
// Finds a problem by any way of writing it. The index is only built when
// someone looks for the first one.
export function problemIndex(remote, added) {
  let byText, byName;
  const build = () => {
    byText = new Map();
    byName = new Map();
    for (const q of catalog(remote, added)) {
      const add = (s) => byText.set(s, q),
        id = q.id.toLowerCase();
      add(key(q.title));
      add(plain(q.s) + " " + id);
      // A plain number belongs to beecrowd.
      if (q.s !== ours && q.s !== "CSES") add(id);
      if (q.s !== "Codeforces") add(key(q.url));
      if (q.s === "AtCoder") {
        add(id.replace(" ", "_"));
        add(id.replace(" ", ""));
      }
      const name = clean(q.name);
      byName.set(name, byName.has(name) ? null : q);
    }
  };
  return (input) => {
    if (!String(input).trim()) return undefined;
    if (!byText) build();
    return (
      byText.get(beeProblemId(input) || typed(input)) ||
      byName.get(clean(input)) ||
      byName.get(roman(clean(input)))
    );
  };
}
export function handleOf(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const handle =
    raw.match(
      /^(?:https?:\/\/)?(?:www\.)?codeforces\.com\/profile\/([\w.-]+)\/?(?:[?#].*)?$/i,
    )?.[1] || raw;
  if (!/^[\w.-]{1,24}$/.test(handle) || /^\.+$/.test(handle))
    throw Object.assign(
      Error("Use um nome ou link de perfil do Codeforces"),
      { status: 400 },
    );
  return handle;
}
