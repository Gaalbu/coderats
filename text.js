// Text without accents and capitals, for comparing what people type. Only a
// character from "À" on can carry an accent, so most of it skips that part.
export const plain = (s) => {
  s = s.toLowerCase();
  return /[^\0-\xbf]/.test(s) ? s.normalize("NFD").replace(/\p{M}/gu, "") : s;
};
// "1 dia", "2 dias", "1.200 problemas".
export const plural = (n, one, many) =>
  n.toLocaleString("pt-BR") + " " + (n === 1 ? one : many);
