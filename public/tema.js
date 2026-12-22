// Runs before anything is painted, so a dark theme does not open with a white
// flash. client/theme.js does the rest.
(() => {
  const { dataset } = document.documentElement;
  const saved = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return "";
    }
  };
  const theme = saved("theme");
  dataset.theme =
    theme && theme !== "system"
      ? theme
      : matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
  dataset.font = saved("font") === "serif" ? "serif" : "sans";
})();
