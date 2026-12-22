# Regras do projeto

## Branches

- Toda mudança vai primeiro para a `dev`: funcionalidade nova, correção, texto, dependência e documentação.
- Nunca faça commit nem push direto na `main`. Cada push na `main` publica o app para todo mundo.
- A `main` só recebe o que veio da `dev`, depois dos testes (`npm test`) e de o dono do projeto ver no celular e aprovar a publicação.
- Uma correção urgente também passa pela `dev`. Ela só vai mais rápido.
- A Vercel não cria versão a partir da `dev` (veja `vercel.json`), porque o build atualiza as tabelas do banco.

## Testar no celular

Use o "ACaí teste", que fica instalado ao lado do app oficial e abre um servidor no computador. Os passos estão no README.

Mudança em `public/sw.js` precisa ser vista nele, com o servidor parado. O app Android troca a tela por um erro em casos em que o Chrome não troca.

## Onde fica cada coisa

- `client/` é o que acontece na tela. Cada arquivo cuida de uma parte do app: registro, desafio do dia, turma, perfil.
- Na raiz ficam os arquivos que montam o HTML (`views.js`, `picker.js`, `trail.js`, `wall.js`) e as regras que o app e o servidor dividem (`training.js`, `rating.js`, `dates.js`).
- `main.js` só junta as peças. Função nova não entra nele.
- `app.js` tem as rotas do servidor, e `social.js` monta o resumo da conta.
- `schema.js` tem as tabelas, o que é apagado junto com uma conta e o que entra no backup.
- `public/sw.js` abre o app sem internet, e `client/queue.js` guarda as soluções que ainda não foram enviadas.
- `instalar.html`, `privacidade.html` e `excluir-conta.html` ficam fora do app. Uma página nova usa `page.css` e entra na lista de `vite.install.config.js`.
- `admin/`, `dashboard.js`, `insights.js` e `reports.js` são do painel, que só roda no computador do dono.
- `theme.css` tem as cores dos cinco temas e vence os outros arquivos de CSS. `extra.css` também é usado pelo painel.

## Como entra uma função nova

1. Crie `client/nome.js` e inclua na lista de `client/features.js`. Ele pode exportar `actions`, `forms` e `reset`.
2. Um botão com `data-do="algo"` chama `actions.algo`. Um `<form id="algo">` chama `forms.algo`.
3. Toda rota que muda a conta devolve o resumo inteiro. Entregue a resposta para `update()`, e a tela se refaz.
4. Para avisar de um erro, use `throw Error("texto para a pessoa")`. O texto aparece no formulário ou no aviso do rodapé.
5. Devolva a promessa da ação. O botão fica bloqueado até a resposta, e o segundo toque não manda de novo.
6. Passe por `esc()` todo texto que veio de uma pessoa ou de outro site.
7. Use só as cores de `theme.css`. Confira nos cinco temas, em 320 px de largura e com o servidor desligado.
8. Tabela nova com dado de alguém entra no `schema.js` em `personal`, para sair junto com a conta, e em `copied`, para entrar no backup. O `account.test.js` acusa o que faltar.
9. Se a função guarda ou mostra algo novo sobre a pessoa, mude também `privacidade.html` e a data no topo dela.

## Antes de entregar

- Rode `npm run lint` e `npm test`. O GitHub repete os dois em cada push na `dev`.
- Erro corrigido ganha um teste que falha sem a correção. Para o que acontece na tela, use `screens.test.js`, que abre o app de verdade.
- Formate com o Prettier os arquivos em que mexeu.
- Faça um commit para cada assunto.
