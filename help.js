// Screens only show what helps to act. Anything longer waits behind a "?".
import { DAILY, EXTRA_XP, HARD_XP, PHOTO_XP, XP } from "./training.js";
const texts = {
  today: [
    "Aquecimento fica abaixo do seu nível, Treino fica nele e Desafio, acima",
    "Seu nível parte do rating e anda com o que você resolve",
    "O dia só fecha às 4h da manhã, então a madrugada ainda conta",
  ],
  words: [
    "AC é Accepted: o site aceitou sua solução",
    "WA é resposta errada. TLE é tempo esgotado",
    "Rating é a dificuldade do problema, e também o seu nível. Os mais fáceis são 800",
    "Contest é a competição com hora marcada",
  ],
  log: [
    "Cole o link do AC ou do problema, ou digite o nome ou o código",
    `AC confirmado vale ${XP} XP, sem foto. Só com foto, ${PHOTO_XP}`,
    `Bem acima do seu rating, o AC confirmado vale ${HARD_XP}. Depois de ${DAILY} no dia, os extras valem menos`,
  ],
  accounts: [
    `Com a conta confirmada, o AC vale ${XP} XP e dispensa a foto, que sozinha vale ${PHOTO_XP}`,
  ],
  code: [
    "O código prova que a conta é sua. Ele vale por 30 minutos",
    "Depois de confirmar, pode deixar seu perfil como era",
  ],
  cses: [
    "No CSES o app aparece como “CSES CLI”, a ferramenta oficial deles",
    "O ACaí não vê sua senha, e dá pra desconectar quando quiser",
  ],
  trail: [
    "O nível de treino escolhe seus desafios. Ele parte do rating e muda com o que você resolve e com o “Como foi?”",
    "Três problemas de um nível abrem o próximo, 100 pontos acima",
    "Toque em um assunto e ele vira seu desafio",
    "Com seu Codeforces no perfil, o que você já fez lá também conta",
  ],
  suggest: [
    "Vale lista da faculdade, OBI e outros sites",
    "Entra pra todo mundo depois que o admin aprovar",
  ],
  alarm: [
    "No app Android, o Pingo só avisa se você ainda não treinou",
    "No navegador, o lembrete vai pra agenda do celular",
  ],
  bee: [
    "No beecrowd, abra Minhas submissões e copie a linha do Accepted. Também dá pra preencher à mão",
    "Use o mesmo horário que aparece na captura. A foto você anexa no registro",
  ],
  beePhoto: [
    "Mostre número, problema, Accepted e horário. O ACaí confere na hora!",
    "Recorte o e-mail e o código-fonte",
  ],
  rescue: [
    "Ele vale uma vez só. Depois de usar, gere outro",
    "Trocar a senha também cancela o código",
  ],
  recover: [
    "É o código que você gerou em Perfil → Configurações",
    "Não tem? O admin pode criar um pra você, que vale por 24 horas",
  ],
  queue: [
    "Sem internet, a solução fica guardada neste aparelho e vai sozinha quando você abrir o app com internet",
    "A foto conta no dia em que chegar",
  ],
  wall: [
    "Amigos e equipe aparecem aqui com o que resolveram nos últimos 7 dias",
    "Eles também veem o que você resolveu, mas a foto continua só sua",
    "O queijo é um parabéns! Outro toque tira",
  ],
  titles: [
    "Toque em uma conquista sua e ela vira seu título, no ranking, no perfil e no mural. Outro toque tira",
    "Quanto mais rara, mais o título brilha",
  ],
  privacy: [
    "Seu nome e seus treinos aparecem no ranking",
    "Amigos e equipe veem no mural quais problemas você resolveu, sem a foto",
    "O admin vê acessos, problemas abertos, erros e o IP de logins que falham",
  ],
  ranking: [
    "Sobe quem treina em mais dias, e as soluções desempatam. Empatou em tudo? Mesma posição!",
    "A equipe soma os treinos de quem está nela, até os de antes de entrar",
    `AC confirmado vale ${XP} XP, ou ${HARD_XP} se for bem acima do seu rating. Com foto vale ${PHOTO_XP}`,
    `Depois de ${DAILY} no dia, cada um a mais vale ${EXTRA_XP.slice(0, -1).join(", ")} e então ${EXTRA_XP.at(-1)}`,
  ],
};
export const explain = (name) => texts[name].map((t) => `<p>${t}</p>`).join("");
export const ask = (name) =>
  `<button type="button" class="why" data-do="ask" data-help="${name}" aria-label="Entenda" aria-haspopup="dialog">?</button>`;
const titles = {
  today: "Como o desafio é escolhido",
  words: "O dicionário da maratona",
  log: "Como registrar",
  accounts: "Por que conectar?",
  code: "Pra que o código?",
  cses: "Conectar o CSES",
  trail: "Como funciona a Trilha",
  suggest: "O que dá pra sugerir",
  alarm: "Como o lembrete chega",
  bee: "Importar do beecrowd",
  beePhoto: "Como deve ser a foto",
  rescue: "Como funciona o código",
  recover: "Cadê meu código?",
  queue: "Registrar sem internet",
  wall: "Como funciona o mural",
  titles: "Como usar um título",
  privacy: "O que fica visível",
};
export const helps = Object.keys(titles);
// Its own dialog, so it opens above the page and above any other dialog.
let box;
export function showHelp(name) {
  if (!box?.isConnected) {
    box = document.createElement("dialog");
    box.className = "help";
    box.setAttribute("aria-labelledby", "helpTitle");
    // The content fills the box, so a tap on the box itself is outside.
    box.addEventListener("click", (e) => e.target === box && box.close());
    document.body.append(box);
  }
  box.innerHTML = `<div><h2 id="helpTitle">${titles[name]}</h2>${explain(name)}<button type="button" class="primary" data-do="closeHelp">Entendi!</button></div>`;
  if (!box.open) box.showModal();
}
// Tells whether there was one to close.
export function closeHelp() {
  if (!box?.open) return false;
  box.close();
  return true;
}
