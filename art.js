// Colors come from theme.css so the same art works in both themes.
const palette = {
  "#": "var(--rat)",
  b: "var(--rat-2)",
  l: "var(--rat-3)",
  f: "var(--rat-floor)",
  w: "#fff",
  p: "#ff7a90",
  t: "#377efa",
};
// Draws rows of characters, one per pixel. Equal neighbors become one piece.
const pixels = (rows, colors, left = 0, top = 0) =>
  Object.entries(colors)
    .map(([key, color]) => {
      const d = rows
        .flatMap((row, y) => {
          const runs = [];
          for (let x = 0; x < row.length; x++) {
            if (row[x] !== key) continue;
            const from = x;
            while (row[x + 1] === key) x++;
            const n = x - from + 1;
            runs.push(`M${left + from} ${top + y}h${n}v1h-${n}z`);
          }
          return runs;
        })
        .join("");
      return d && `<path fill="${color}" d="${d}"/>`;
    })
    .join("");
// Pingo. Every part sits on one 40 x 28 grid: no pixel is bigger than another,
// and the animations only move whole pixels.
const part = (name, x, y, rows) =>
  `<g class="${name}">${pixels(rows, palette, x, y)}</g>`;
const floor = part("floor", 1, 25, [
  "..ffffffffffffffffffffffffffffffffff..",
  "ffffffffffffffffffffffffffffffffffffff",
  "..ffffffffffffffffffffffffffffffffff..",
]);
const sparks = part("sparks", 1, 1, [
  "",
  ".................b...................",
  "",
  ".............................b.......",
  ".............................b.......",
  "...........................bbbbb.....",
  ".............................b.......",
  ".............................b.......",
  "b....................................",
  "",
  "..................................b..",
  "...b.................................",
  "...b.................................",
  ".bbbbb...............................",
  "...b.................................",
  "...b.................................",
]);
const tail = part("tail", 2, 17, [
  ".###...",
  "#...#..",
  "....#..",
  "....#..",
  "....#..",
  ".....#.",
  "......#",
]);
const body = part("body", 8, 1, [
  ".............####.......",
  "............#wwww#......",
  "....####...#wwllww#.....",
  "...#wwww#..#wlllww#.....",
  "..#wwllww###wlllww#.....",
  ".#wwllllwwwwwwllww#.....",
  ".#wwllllwwwwwwwww#......",
  ".#wwwllwwwwwwwwwww#.....",
  "..#wwwwwwwwwwwwwww#.....",
  "...#wwwwwwwwwwwwwww#....",
  "....#wwwwwwwwwwwwwww##..",
  "....#wwwwwwwwwwwwwwpp#..",
  "....#lwwwwwwwwwwwwww#...",
  "....#llwwwwwwwwwww##....",
  ".....#llwwwwwww###......",
  "....##bbbbbbbbb#........",
  "...#bbbbbbbbbbbb#.......",
  "..#bbbbbbbbbbbbbb#......",
  "..#bbbb#bbbbbbbbbb......",
  ".#bbbbb#bbbbbbbbbb......",
  ".#bbbbbb#########.......",
  ".#lbbbbwwwww#...........",
  ".#llbbwwwwwww#..........",
  "..#############.........",
]);
const awake = part("blink", 21, 9, ["###", "#w#", "###", "###"]);
const asleep = part("shut", 21, 10, ["#.#", ".#."]);
const tear = part("feeling", 22, 13, [".t", "tt", "tt"]);
const paw = part("paw", 23, 18, [".####.", "#wwww#", "#wwww#", ".####."]);
const laptop = part("laptop", 22, 14, [
  "....#############",
  "....#bbbbbbbbbbb#",
  "....#bbbbbbbbbbb#",
  "....#bbbwbbbwbbb#",
  "...#bbbwbbbbbwbb#",
  "...#bbbbwbbbwbbb#",
  "...#bbbbbbbbbbb#.",
  "...#bbbbbbbbbbb#.",
  "...#bbbbbbbbbbb#.",
  "..#############..",
  "###############..",
]);
const watch = part("watch", 28, 0, [
  "...bbbbb...",
  "..bwwwwwb..",
  ".bwww#wwwb.",
  "bwwww#wwwwb",
  "bwwww#wwwwb",
  "bwwww###wwb",
  "bwwwwwwwwwb",
  ".bwwwwwwwb.",
  "..bwwwwwb..",
  "...bbbbb...",
]);
const thinking = part("thinking", 27, 0, [
  "..wwwwwwwww.",
  ".wwwwwwwwwww",
  ".wwww###wwww",
  ".wwwwww#wwww",
  ".wwwww##wwww",
  ".wwwwwwwwwww",
  ".wwwww#wwwww",
  ".wwwwwwwwwww",
  "..wwwwwwwww.",
  ".w..........",
]);
const puzzle = `<g class="puzzle">${pixels(Array(10).fill("#".repeat(10)), palette, 27, 14)}${Array.from({ length: 9 }, (_, i) => `<rect class="tile t${i % 3}" x="${28 + (i % 3) * 3}" y="${15 + Math.floor(i / 3) * 3}" width="2" height="2" fill="#90bbff"/>`).join("")}</g>`;
const mouse = `<g class="mouse">${tail}${body}${awake}${asleep}${paw}${tear}</g>`;
const pingo = (view, art) =>
  `<svg class="rat" viewBox="${view}" shape-rendering="crispEdges" aria-hidden="true">${art}</svg>`;
export const rat = pingo(
  "0 0 40 28",
  floor + sparks + mouse + watch + thinking + laptop + puzzle,
);
// Small pictures only fit the face.
export const portrait = pingo("7 -1 24 24", body + awake);
function sprite(rows, colors, cls) {
  return `<svg class="${cls}" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${pixels(rows, colors)}</svg>`;
}
// The rat looking out of a terminal: header and app icon.
const face = [
  "ddwwwwddddd",
  "dwwwwwwdddd",
  "wwllllwwddd",
  "wwllllwwwww",
  "wwllllwwwww",
  "dwwllwwwwww",
  "ddwwwwwwwww",
  "dddwwwddwww",
  "dddwwwddwww",
  "dddwwwddwww",
  "dddwwwwwwww",
  "lllwllwwwwp",
  "ddddwwwwwwp",
  "dllldwwwwdw",
  "ddddddwwwwd",
  "dddddddwwwt",
  "ddddddddddt",
].map((half) => half + [...half].reverse().join(""));
const blank = "d".repeat(22);
export const logo = sprite(
  [
    ".." + "F".repeat(24) + "..",
    "." + "F".repeat(26) + ".",
    "FFFdFdFd" + "F".repeat(20),
    "F".repeat(28),
    ...[
      blank,
      ...face.map((r, y) =>
        // Both eyes shine on the same side.
        y === 7 ? r.slice(0, 6) + "l" + r.slice(7, 14) + "l" + r.slice(15) : r,
      ),
      "dl" + blank.slice(2),
      "ddl" + blank.slice(3),
      "dlddlll" + blank.slice(7),
      blank,
    ].map((r) => "FFd" + r + "dFF"),
    "." + "F".repeat(26) + ".",
    ".." + "F".repeat(24) + "..",
  ],
  {
    F: "var(--accent)",
    d: "var(--rat)",
    w: "#fff",
    l: "var(--rat-3)",
    p: "#ff7a90",
    t: "#ffe08a",
  },
  "logo",
);
export const balloon = (family) =>
  sprite(
    [
      "...#####...",
      "..#ooooo#..",
      ".#oowwooo#.",
      "#oowwooooo#",
      "#oowoooooo#",
      "#ooooooooo#",
      "#ooooooooo#",
      ".#ooooooo#.",
      "..#ooooo#..",
      "...#ooo#...",
      "....###....",
      ".....|.....",
      "....|......",
      ".....|.....",
      "......|....",
    ],
    {
      "#": "var(--balloon-line)",
      "|": "var(--balloon-string)",
      o: "currentColor",
      w: "#fff",
    },
    "balloon " + family,
  );
export const cheese = sprite(
  [
    "..........###.",
    ".......###oo#.",
    "....###oooooo#",
    ".###ooooooooo#",
    "##############",
    "#yyyysyyyyyyy#",
    "#yssyyyyyssyy#",
    "#yssyyyyyssyy#",
    "#yyyyyssyyyyy#",
    "##############",
  ],
  { "#": "#6b3d00", o: "#ffe08a", y: "#ffc93c", s: "#d98e0b" },
  "cheese",
);
