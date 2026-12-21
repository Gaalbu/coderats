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
  ["AtCoder", /^atcoder\.jp\/contests?\/([\w-]+)\/submissions\/(\d+)$/],
  // These two only show a submission to the person who sent it.
  ["CSES", /^cses\.fi\/(?:problemset|\d+)\/result\/()(\d+)$/],
  ["beecrowd", /^(?:(?:judge\.|www\.)?beecrowd\.com(?:\.br)?|(?:www\.)?urionlinejudge\.com\.br)\/(?:judge\/)?(?:(?:pt|en|es)\/)?runs\/code\/()([1-9]\d{0,14})$/],
];
const addressOf = (text) =>
  String(text || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, "")
    .split(/[?#]/)[0]
    .replace(/\/$/, "");
// The catalog has few AtCoder problems. The address, or the code of a regular
// contest, is enough to look for the AC of any other.
export function atcoderTask(text) {
  const address = addressOf(text);
  let [, contest, task] =
    address.match(/^atcoder\.jp\/contests?\/([\w-]+)\/tasks\/(\w+_\w+)$/) || [];
  if (!task) {
    const [, round, letter] =
      address.match(/^(?:atcoder )?(a[brg]c\d{3})[ _]?([a-z]|ex)$/) || [];
    if (!round) return null;
    contest = round;
    task = round + "_" + letter;
  }
  const id = task.toUpperCase().replace(/_(?=[^_]*$)/, " ");
  return {
    s: "AtCoder",
    id,
    name: id,
    title: "AtCoder " + id,
    url: "https://atcoder.jp/contests/" + contest + "/tasks/" + task,
    r: null,
    tag: "",
    tags: [],
  };
}
export function submissionOf(text) {
  const address = addressOf(text);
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
