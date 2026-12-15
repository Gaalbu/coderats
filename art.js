// Colors come from theme.css so the same art works in both themes.
const ink = "var(--rat)",
  blue = "var(--rat-2)",
  light = "var(--rat-3)";
export const rat = `<svg class="rat" viewBox="0 0 108 76" fill="${ink}" shape-rendering="crispEdges" aria-hidden="true">
<ellipse cx="55" cy="70" rx="49" ry="4" fill="var(--rat-floor)"/>
<path class="cloud" fill="white" d="M1 22h6v-4h5v-5h11v5h4v4h6v4H1zM78 11h5V7h9v4h4v3h6v3H78z"/>
<path fill="${blue}" d="M9 41h3v-4h2v4h3v2h-3v4h-2v-4H9zM71 21h4v-5h2v5h4v2h-4v4h-2v-4h-4zM32 5h2v2h-2zM99 32h3v3h-3zM6 31h2v2H6z"/>
<g class="mouse"><path class="tail" d="M35 62H21V51h-3v-3H9v3H6v7h4v-6h7v13h4v2h16z"/>
<path d="M28 69V55h3v-8h4v-8h-5v-3h-4V23h3v-4h4v-2h12v3h4v4h4v-8h3v-4h12v3h4v12h-3v4h-3v5h5v4h5v9h-4v5h-9v15z"/>
<path fill="${light}" d="M56 24v-7h3v-2h7v2h3v9h-4v3h-3v-5z"/>
<path fill="#fff" d="M31 65V55h3v-7h4V37h-6v-3h-3V24h3v-3h4v-1h8v3h3v5h4v-2h9v3h3v9h5v4h5v6h-4v3H56v4h-5v10z"/>
<path fill="${light}" d="M33 26h3v-2h6v3h2v6H34v-2h-1zM31 65V55h3v-7h4V38h4v10h3v5h-4v8h5v4z"/>
<g class="blink"><path d="M54 34h5v8h-5z"/><path fill="white" d="M55 35h2v2h-2z"/></g><path d="M70 40h7v6h-7zM59 47h6v2h-6zM43 42h7v2h-7zM40 46h8v2h-8z"/>
<path fill="${blue}" d="M35 49h5v3h13v5H38v-2h-3zM34 55h4v7h-7v-4h3z"/>
<g class="paw"><path d="M42 63v-6h4v-3h11v3h4v7h-4v3H42z"/>
<path fill="white" d="M45 63v-5h4v-1h6v2h3v4z"/>
</g><g class="feeling"><path fill="#377efa" d="M55 43h3v4h2v3h-7v-3h2z"/></g></g>
<g class="watch"><circle cx="85" cy="16" r="12" fill="${blue}"/><circle cx="85" cy="16" r="10" fill="white"/><path d="M84 9h2v6h5v2h-7z"/></g><g class="thinking"><path fill="white" d="M76 3h19v3h3v15h-3v3H76v-3h-3V6h3zM71 24h4v4h-4z"/><path d="M81 7h10v7h-4v3h-3v-5h4v-2h-7zM84 19h3v3h-3z"/></g>
<g class="laptop"><path d="M42 64h18v-6h2v-7h2v-7h2v-3h34v6h-2v7h-2v7h-2v6h-3v2H42z"/>
<path fill="${blue}" d="M64 64v-5h2v-8h2v-7h28v3h-2v7h-2v7h-2v3z"/>
<path fill="#fff" d="M75 52h3v2h-2v2h2v2h-3v-2h-2v-2h2zM82 52h3v2h2v2h-2v2h-3v-2h2v-2h-2z"/>
</g><g class="puzzle" transform="translate(65 43)"><rect width="26" height="26" rx="2"/>${Array.from({ length: 9 }, (_, i) => `<rect class="tile t${i % 3}" x="${2 + (i % 3) * 8}" y="${2 + Math.floor(i / 3) * 8}" width="6" height="6" fill="#90bbff"/>`).join("")}</g>
</svg>`;
function sprite(rows, colors, cls) {
  const cells = Object.entries(colors)
    .map(([key, color]) => {
      const d = rows
        .flatMap((row, y) =>
          [...row].map((c, x) => (c === key ? `M${x} ${y}h1v1h-1z` : "")),
        )
        .join("");
      return `<path fill="${color}" d="${d}"/>`;
    })
    .join("");
  return `<svg class="${cls}" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${cells}</svg>`;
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
