// Colors come from theme.css so the same art works in both themes.
const palette = {
  "#": "var(--rat)",
  b: "var(--rat-2)",
  l: "var(--rat-3)",
  f: "var(--rat-floor)",
  w: "#fff",
  p: "#ff7a90",
  t: "#377efa",
  c: "#a9dcff",
  a: "var(--accent)",
  r: "#f4515c",
  y: "#ffb52e",
  s: "var(--balloon-string)",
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
  ".ffffffffffffffffffffffffffffffffffff.",
  "....ffffffffffffffffffffffffffffff....",
]);
const sparks = part("sparks", 1, 1, [
  "",
  "..b..................................",
  "",
  ".............................b.......",
  ".............................b.......",
  "...........................bbbbb.....",
  ".............................b.......",
  ".............................b.......",
  "b....................................",
  "",
  "...b..............................b..",
  "...b.................................",
  ".bbbbb...............................",
  "...b.................................",
  "...b.................................",
]);
const tail = part("tail", 1, 17, [
  ".ppp....",
  "p...p...",
  "....p...",
  "....p...",
  "....p...",
  "....p...",
  ".....ppp",
]);
// In the dark theme the outline melts into the page, so the far ear and the
// hoodie touch the head directly instead of relying on a line between them.
const body = part("body", 7, 0, [
  ".............####.....",
  "...####.....#llll#....",
  "..#wwww#...#llllll#...",
  ".#wwwwww#..#llllll#...",
  "#wwlllww#####lllll#...",
  "#wlllllwwwwwwwwll#....",
  "#wlllllwwwwwwwww##....",
  "#wwlllwwwwwwwwwww#....",
  ".#wwwwwwwwwwwwwwww#...",
  "..##wwwwwwwwwwwwww#...",
  "...#wwwwwwwwwwwwwww#..",
  "...#wwwlllwwwwwwwwpp#.",
  "...#wwwwwwwwwwwwwwwp#.",
  "...#lwlllwwwwwwwwww#..",
  "...#lwwwwwwwwwwwww#...",
  "...#lllwwwwwwww###....",
  "....##lllwwwwwww#.....",
  "....#lbbbbbbbbb##.....",
  "...#lbbbbbbbbb##......",
  "..#lbbbbbbbbbbbb##....",
  "..#lbbbb#bbbbbl#......",
  "..#lbbbbb##bbbl#......",
  "..#llbbbbb######......",
  "..plllbbbb######......",
  "..################....",
]);
const awake = part("blink", 19, 8, [".##.", "#w##", "####", ".##."]);
const asleep = part("shut", 19, 9, [
  ".##..",
  "#..#.",
  ".....",
  ".....",
  ".....",
  "..####",
  "..#pp#",
]);
// The corner of the mouth goes up, or down until the tear falls.
const smile = part("smile", 21, 14, ["#"]);
const sad = part("sad", 20, 15, [".#", "#."]);
const tear = part("feeling", 16, 11, [
  "..t..",
  ".ttt.",
  "tcttt",
  "tcttt",
  ".ttt.",
]);
// The dark behind it is the keyboard, so it needs no outline of its own.
const paw = part("paw", 21, 19, ["###.", "www#", "wwww", "####"]);
const laptop = part("laptop", 17, 14, [
  "..........#############",
  "..........#lllllllllll#",
  "..........#bbbbbbbbbbb#",
  "..........#bbbbbbbbbb#.",
  ".........#bbbwbbwbbbb#.",
  ".........#bbwbbbbwbbb#.",
  ".........#bbbwbbwbbb#..",
  "........#bbbbbbbbbbb#..",
  "#########bbbbbbbbbbb#..",
  "#lllllll#bbbbbbbbbb#...",
  "####################...",
]);
const bubble = (name, rows) =>
  part(name, 30, 2, [
    ".wwwwwww.",
    ...rows.map((row) => "ww" + row.replaceAll(".", "w") + "ww"),
    ".wwwwwww.",
    ".w.......",
  ]);
const thoughts =
  bubble("dots", [".....", ".....", "#.#.#", ".....", "....."]) +
  bubble("ask", [".###.", "...#.", "..##.", ".....", "..#.."]) +
  bubble("shout", ["..#..", "..#..", "..#..", ".....", "..#.."]) +
  part("marks", 0, 5, ["aaa..a", "..a..a", ".aa..a", "......", ".a...a"]);
const party = (color, x, y) =>
  part(
    "float",
    x,
    y,
    [
      "..###..",
      ".#ooo#.",
      "#owooo#",
      "#ooooo#",
      "#ooooo#",
      ".#ooo#.",
      "..###..",
      "...s...",
      "..s....",
      "...s...",
    ].map((row) => row.replaceAll("o", color)),
  );
const balloons = `<g class="balloons">${party("r", 0, 5)}${party("y", 27, 0)}${party("t", 33, 4)}</g>`;
const mouse = `<g class="mouse">${tail}${body}${awake}${asleep}${smile}${sad}${paw}${tear}</g>`;
const pingo = (view, art) =>
  `<svg class="rat" viewBox="${view}" shape-rendering="crispEdges" aria-hidden="true">${art}</svg>`;
export const rat = pingo(
  "0 0 40 28",
  floor + sparks + balloons + mouse + thoughts + laptop,
);
// Small pictures only fit the face.
export const portrait = pingo("5 -3 24 24", body + awake + smile);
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
