// Reads the address of a submission, such as the one of an AC.
const shapes = [
  [
    "Codeforces",
    /^(?:m\d\.|mirror\.)?codeforces\.com\/(?:group\/\w+\/)?(?:contest|gym)\/(\d+)\/submission\/(\d+)$/,
  ],
  [
    "Codeforces",
    /^(?:m\d\.|mirror\.)?codeforces\.com\/problemset\/submission\/(\d+)\/(\d+)$/,
  ],
  ["AtCoder", /^atcoder\.jp\/contests\/([\w-]+)\/submissions\/(\d+)$/],
  // These two only show a submission to the person who sent it.
  ["CSES", /^cses\.fi\/(?:problemset|\d+)\/result\/()(\d+)$/],
  ["beecrowd", /^(?:(?:judge\.|www\.)?beecrowd\.com(?:\.br)?|(?:www\.)?urionlinejudge\.com\.br)\/(?:judge\/)?(?:(?:pt|en|es)\/)?runs\/code\/()([1-9]\d{0,14})$/],
];
export function submissionOf(text) {
  const address = String(text || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, "")
    .split(/[?#]/)[0]
    .replace(/\/$/, "");
  for (const [site, shape] of shapes) {
    const [, contest, number] = address.match(shape) || [];
    if (number)
      return {
        site,
        contest,
        // AtCoder numbers go below zero, so they never meet Codeforces ones.
        id: site === "AtCoder" ? -number : Number(number),
        open: site === "Codeforces" || site === "AtCoder",
      };
  }
  return null;
}
