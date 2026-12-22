import { esc } from "./views.js";
import { native, shareImage } from "./native.js";
import { plural } from "./text.js";
export const br = (d) => d.split("-").reverse().join("/");
// Before the first solution of the week everybody is in the same place.
const standing = (w) => (w.total ? w.rank + "º" : "—");
export function study(u) {
  const reviews = u.logs
    .filter((l) => l.reviewOn)
    .sort((a, b) => a.reviewOn.localeCompare(b.reviewOn));
  const link = (l) =>
    l.url
      ? `<a class="cf" target="_blank" rel="noopener" href="${esc(l.url)}">Abrir exercício ↗</a>`
      : "";
  return `<h3>Ainda na briga</h3>${u.practice.map((l, i) => `<section class="recent"><b>${esc(l.title)}</b><em>${plural(l.tries, "tentativa", "tentativas")} · ${esc(l.category)} · ${br(l.last)}</em>${link(l)}<button class="external" data-do="resume" data-i="${i}">Continuar</button></section>`).join("") || "<p>Nenhum problema te venceu ainda!</p>"}
 <h3>Pra revisar</h3>${reviews.map((l) => `<section class="recent"><b>${esc(l.title)}</b><em>${l.reviewOn <= u.today ? "É hoje!" : br(l.reviewOn)} · ${esc(l.method || l.category)}</em>${link(l)}<button class="external" data-do="reviewDone" data-n="${l.n}">Já revisei</button></section>`).join("") || "<p>Tudo em dia!</p>"}`;
}
export function sampleWeek(u, native) {
  const w = u.week,
    values = [
      ["Dias ativos", w.active + "/7"],
      ["Soluções", w.total],
      ["XP na semana", w.xp],
      ["Maior nível", w.highest || "—"],
      ["Posição semanal", standing(w)],
      ["Maior sequência", u.habit.best + " d"],
    ];
  return `<section class="hero recap"><small>ACaí · ${br(w.start)} – ${br(w.end)}</small><h2>${esc(u.name)}</h2><p>${esc(w.favorite === "—" ? "Bora estrear a semana?" : w.favorite)}</p><div class="stats">${values.map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join("")}</div></section><button class="primary" data-do="shareWeek">Compartilhar resumo</button>${native ? "" : '<button class="center" data-do="saveWeek">Baixar cartão PNG</button>'}`;
}
export async function shareWeek(u, send) {
  const w = u.week,
    c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1200;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0c2554";
  ctx.fillRect(0, 0, 1080, 1200);
  const text = (
    t,
    x,
    y,
    size,
    color = "#fff",
    font = "Instrument Sans",
    max = 920,
  ) => {
    ctx.fillStyle = color;
    ctx.font = "700 " + size + 'px "' + font + '"';
    ctx.fillText(String(t), x, y, max);
  };
  text(">_ ACaí", 72, 112, 52, "#b6d4ff");
  text(br(w.start) + " – " + br(w.end), 72, 190, 34);
  text(u.name, 72, 330, 66, "white", "Martian Mono");
  text(
    w.favorite === "—" ? "Meu treino da semana" : "Semana de " + w.favorite,
    72,
    410,
    40,
    "#b6d4ff",
  );
  const stats = [
    ["Dias ativos", w.active + "/7"],
    ["Soluções", w.total],
    ["XP na semana", w.xp],
    ["Maior nível", w.highest || "—"],
    ["Posição semanal", standing(w)],
    ["Maior sequência", u.habit.best + " dias"],
  ];
  stats.forEach(([label, value], i) => {
    const x = 72 + (i % 2) * 480,
      y = 480 + Math.floor(i / 2) * 216;
    ctx.fillStyle = "#183d79";
    ctx.beginPath();
    ctx.roundRect(x, y, 456, 192, 24);
    ctx.fill();
    text(label, x + 26, y + 57, 32, "#b6d4ff");
    text(value, x + 26, y + 145, 54, "white", "Martian Mono", 390);
  });
  const filename = `ACaí-${w.start}.png`;
  if (native) return shareImage(filename, c.toDataURL("image/png"));
  const blob = await new Promise((resolve) => c.toBlob(resolve, "image/png"));
  const file = new File([blob], filename, {
    type: "image/png",
  });
  if (send && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  const a = document.createElement("a");
  a.download = file.name;
  a.href = URL.createObjectURL(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  return "Cartão baixado, agora é só postar!";
}
