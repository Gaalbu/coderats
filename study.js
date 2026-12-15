import { esc } from "./views.js";
export const br = (d) => d.split("-").reverse().join("/");
export function study(u) {
  const reviews = u.logs
    .filter((l) => l.reviewOn)
    .sort((a, b) => a.reviewOn.localeCompare(b.reviewOn));
  const link = (l) =>
    l.url
      ? `<a class="cf" target="_blank" rel="noopener" href="${esc(l.url)}">Abrir exercício ↗</a>`
      : "";
  return `<h3>Em andamento</h3>${u.practice.map((l, i) => `<section class="recent"><b>${esc(l.title)}</b><em>${l.tries} tentativa(s) · ${esc(l.category)} · ${br(l.last)}</em>${link(l)}<button class="external" data-do="resume" data-i="${i}">Continuar treino</button></section>`).join("") || "<p>Ao registrar, use “Guardar tentativa” se quiser continuar depois.</p>"}
 <h3>Para revisar</h3>${reviews.map((l) => `<section class="recent"><b>${esc(l.title)}</b><em>${l.reviewOn <= u.today ? "Revisar agora" : br(l.reviewOn)} · ${esc(l.method || l.category)}</em>${link(l)}<button class="external" data-do="reviewDone" data-n="${l.n}">Concluir revisão</button></section>`).join("") || "<p>Marque uma solução para revisar no calendário ou ao registrar.</p>"}`;
}
export function sampleWeek(u) {
  const w = u.week,
    values = [
      ["Dias ativos", w.active + "/7"],
      ["Soluções", w.total],
      ["XP na semana", w.total * 10],
      ["Maior nível", w.highest || "—"],
      ["Posição semanal", w.rank + "º"],
      ["Maior sequência", u.habit.best + " d"],
    ];
  return `<section class="hero recap"><small>CODERATS · ${br(w.start)} – ${br(w.end)}</small><h2>${esc(u.name)}</h2><p>${esc(w.favorite === "—" ? "Sua semana começa aqui" : w.favorite)}</p><div class="stats">${values.map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join("")}</div></section><button class="primary" data-do="shareWeek">Compartilhar resumo</button><button class="center" data-do="saveWeek">Baixar cartão PNG</button>`;
}
export async function shareWeek(u, send) {
  const w = u.week,
    c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1200;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0c2554";
  ctx.fillRect(0, 0, 1080, 1200);
  const text = (t, x, y, size, color = "#fff", font = "DM Sans", max = 920) => {
    ctx.fillStyle = color;
    ctx.font = "700 " + size + 'px "' + font + '"';
    ctx.fillText(String(t), x, y, max);
  };
  text(">_ CodeRats", 72, 112, 52, "#b6d4ff");
  text(br(w.start) + " – " + br(w.end), 72, 190, 34);
  text(u.name, 72, 330, 94, "white", "Source Serif 4");
  text(
    w.favorite === "—"
      ? "Meu treino da semana"
      : "Mais pratiquei · " + w.favorite,
    72,
    410,
    40,
    "#b6d4ff",
  );
  const stats = [
    ["Dias ativos", w.active + "/7"],
    ["Soluções", w.total],
    ["XP na semana", w.total * 10],
    ["Maior nível", w.highest || "—"],
    ["Posição semanal", w.rank + "º"],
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
    text(value, x + 26, y + 145, 70, "white", "Source Serif 4", 390);
  });
  const blob = await new Promise((resolve) => c.toBlob(resolve, "image/png"));
  const file = new File([blob], "coderats-" + w.start + ".png", {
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
  return "Cartão baixado para compartilhar.";
}
