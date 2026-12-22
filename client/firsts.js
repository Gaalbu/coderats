// What helps somebody new find their way: the first steps on "Hoje" and the
// list of everything the app does.
import { icon } from "../icons.js";
import { PHOTO_XP, XP } from "../training.js";
import { doorway } from "../views.js";
import { crowd } from "../wall.js";
import { knows, learn } from "./coach.js";
import { dialog, modal } from "./dom.js";
import { render } from "./navigation.js";
import { connector, noAccounts, u } from "./state.js";

// Whoever has this many solutions already found the way.
const VETERAN = 10;
const proven = () => u.verified || u.atVerified || u.csesUser || u.bee;
const connect = () =>
  noAccounts()
    ? "accounts"
    : connector(u.handle ? "Codeforces" : u.atHandle ? "AtCoder" : "CSES");
// Done or not, the name, why it is worth it and what a tap does.
const steps = () => [
  [
    u.logs.length,
    "Encher o primeiro balão",
    "Um problema resolvido já conta",
    "quick",
  ],
  [
    knows("app"),
    "Dar uma volta pelo app",
    "Um minuto, tela por tela",
    "guideApp",
  ],
  [
    proven(),
    "Confirmar uma conta",
    `O AC passa a valer ${XP} XP e dispensa a foto`,
    connect(),
  ],
  [u.reminder, "Escolher um lembrete", "Pra não perder a sequência", "bell"],
  [
    crowd(u),
    "Chamar alguém",
    "Mandando o link, já entra como amigo",
    "shareFriend",
  ],
  [
    u.board.find((a) => a.me).titleBadge,
    "Usar um título",
    "Ele aparece no ranking e no mural",
    "titles",
  ],
];
const beginner = () => u.logs.length < VETERAN && !knows("firsts");
// One row, always with the next thing to do.
export function card() {
  if (!beginner()) return "";
  const all = steps(),
    next = all.find(([done]) => !done);
  if (!next) return "";
  const done = all.filter(([done]) => done).length;
  return doorway(
    "firsts",
    "party-popper",
    `Primeiros passos · ${done} de ${all.length}`,
    "Agora: " + next[1].toLowerCase(),
  );
}
// Leaves this dialog and does what the row says.
const row = (svg, name, about, next, state = "") =>
  `<button class="menuItem about ${state}" data-do="jump" data-next="${next}">${icon(svg)}<span><b>${name}</b><em>${about}</em></span>${icon("chevron-right")}</button>`;

const everything = () => [
  [
    "Treinar",
    ["house", "Desafio do dia", "Três opções perto do seu nível", 0],
    [
      "shuffle",
      "Buscar problema",
      "Codeforces, AtCoder, beecrowd e CSES, por rating e assunto",
      "swap",
    ],
    [
      "chart-no-axes-column",
      "Trilha",
      "O próximo passo em cada assunto",
      "trail",
    ],
    [
      "bell-ring",
      "Próximos contests",
      "Com aviso antes de começar",
      "contests",
    ],
  ],
  [
    "Registrar",
    [
      "plus",
      "Registrar solução",
      "Cole o link do AC ou mande um print. Sem internet, ela espera aqui",
      "quick",
    ],
    [
      "shield-check",
      "Conectar conta",
      `AC confirmado vale ${XP} XP. Só com foto, ${PHOTO_XP}`,
      "accounts",
    ],
    [
      "code-xml",
      "Caderno",
      "Guarda o que deu WA e o que você quer revisar",
      "study",
    ],
  ],
  [
    "Manter a sequência",
    [
      "calendar-days",
      "Calendário",
      "Tudo que você resolveu. O dia só fecha às 4h da manhã",
      1,
    ],
    [
      "snowflake",
      "Escudos",
      "Dois por semana, cada um segura um dia de folga",
      "shields",
    ],
    ["bell", "Lembrete diário", "No horário que você escolher", "bell"],
  ],
  [
    "Com a galera",
    ["trophy", "Ranking", "Sobe quem treina em mais dias", 2],
    [
      "message-circle",
      "Mural",
      "O que amigos e equipe resolveram. Mande um queijo!",
      "wall",
    ],
    ["users", "Montar equipe", "Até 3 pessoas, com nome e foto", "guideTeam"],
    [
      "user-round",
      "Convidar amigo",
      "Pelo WhatsApp ou por link",
      "shareFriend",
    ],
  ],
  [
    "Do seu jeito",
    [
      "crown",
      "Conquistas",
      "De comuns a lendárias, e cada uma vira título",
      "titles",
    ],
    [
      "calendar-clock",
      "Resumo da semana",
      "Um cartão pra compartilhar",
      "week",
    ],
    [
      "settings",
      "Temas e configurações",
      "Cinco temas, letra com serifa, senha e contas",
      "settings",
    ],
    ["smartphone", "Atalhos", "Pra quem já pegou o jeito", "shortcuts"],
  ],
];
export const actions = {
  firsts: () =>
    modal(
      "Primeiros passos",
      `${steps()
        .map(([done, name, about, next]) =>
          done
            ? `<div class="menuItem about done">${icon("check")}<span><b>${name}</b></span></div>`
            : row("star", name, about, next),
        )
        .join(
          "",
        )}${menuEverything()}<button class="center" data-do="firstsOff">Esconder da tela Hoje</button>`,
    ),
  firstsOff() {
    learn("firsts");
    dialog.close();
    render();
  },
  everything: () =>
    modal(
      "O que dá pra fazer",
      everything()
        .map(
          ([name, ...rows]) =>
            `<h3>${name}</h3>${rows.map((r) => row(...r)).join("")}`,
        )
        .join("") +
        `<button class="menuItem about" data-do="ask" data-help="words">${icon("info")}<span><b>AC, WA, TLE?</b><em>O dicionário da maratona</em></span>${icon("chevron-right")}</button>`,
    ),
  jump(b, act) {
    dialog.close();
    return act(b.dataset.next, b);
  },
};
const menuEverything = () =>
  `<button class="menuItem" data-do="everything">${icon("info")}<span>Ver tudo que dá pra fazer</span>${icon("chevron-right")}</button>`;
