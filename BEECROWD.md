# beecrowd no ACaí

## Importar uma solução

Copie a linha de **Minhas submissões** e cole em **Problema** ou **Importar do beecrowd**. Por exemplo, uma linha de teste pode ter este formato.

```text
98123456    1014    Consumo    Accepted    C++20    0.000    21/12/2026 00:54
```

O primeiro número identifica o envio. O segundo identifica a questão. Para procurar só a questão, use `1014`, `beecrowd 1014`, `URI 1014` ou o [link do enunciado](https://judge.beecrowd.com/pt/problems/view/1014). O endereço de uma submissão é privado.

- A colagem aceita texto, links em Markdown e tabelas com quebras de linha. Se houver vários aceites, escolha um por vez. Se faltar uma coluna, apague o texto para preencher os campos à mão.
- Confira a hora em Brasília. Se o perfil no beecrowd usar outro fuso, ajuste a hora antes de registrar. O exemplo das 00h54 pode salvar o treino de 20/12 se ainda faltar esse dia e o registro for feito antes das 4h. Se já treinou, conta para 21/12. O formulário mostra o dia escolhido. Aceites de dias encerrados ficam no histórico, sem XP.
- Uma questão fora da lista fica com o número e o link oficial. Escolha a categoria no formulário. O app deixa a dificuldade em branco.
- A colagem apenas preenche o registro. A tabela fica no aparelho. O servidor recebe o número, problema e horário do envio escolhido, junto dos demais dados do registro. Nunca informe senha, cookie ou código-fonte.

## Conferência automática da captura

Ao registrar, o servidor lê a captura com o [Tesseract.js](https://github.com/naptha/tesseract.js). A imagem não vai para outro serviço. O AC é confirmado na hora quando a mesma linha mostra o número da submissão, o problema, **Accepted** e a data com hora e minuto iguais aos informados.

- A captura precisa mostrar a linha inteira de **Minhas submissões**, com a data no formato `21/12/2026 00:54`. Se o perfil usar outro fuso e a hora for ajustada, a leitura não confere e o caso segue para o painel.
- A mesma submissão ou imagem só confirma um registro. Os números de submissão crescem com o tempo, então um número que contradiz em mais de um dia os já confirmados também não passa sozinho.
- Se algo não conferir, o registro vale como foto. A captura só chega ao painel com autorização da pessoa.

A leitura não prova que a imagem é verdadeira nem de quem é a conta. Uma captura editada com cuidado, ou a de outra pessoa, pode passar. Só a API oficial resolve isso.

## Conferir pelo painel privado

Esta fila recebe só o que a leitura automática não conseguiu confirmar.

O registro com captura funciona mesmo sem acesso à API do beecrowd. Para pedir a conferência, marque a autorização da captura antes de salvar ou use **Perfil → Calendário → Pedir conferência do AC**. O pedido pode ser cancelado no calendário.

1. No [painel privado](README.md#painel-de-administração), abra **ACs do beecrowd**. A fila só contém pedidos pendentes com autorização explícita.
2. Abra a captura e confira a conta, o número do problema, o resultado **Accepted** e a hora. Se a conta do beecrowd tiver outro nome, confirme a identidade com a pessoa. Recuse se houver dúvida, divergência ou informação ilegível.
3. Para aprovar, digite o número da submissão que aparece na imagem e confirme. O painel não mostra o número informado pelo jogador antes da conferência.

O calendário distingue **Conferido pelo admin** de uma verificação pela API. Uma captura pode ser editada e a avaliação humana tem essa limitação. O servidor completa apenas a diferença de XP do registro, respeita a ordem original dos treinos e impede que a mesma submissão seja aprovada duas vezes. Recusar mantém o valor da foto.

Ao cancelar, recusar ou confirmar, a captura deixa de abrir pela fila. Ela continua no próprio registro do jogador. O cancelamento não pode desfazer uma visualização anterior. A decisão fica no histórico do painel.

## API oficial opcional

A integração vem desligada. O ACaí não tenta baixar páginas privadas. A [documentação oficial](https://docs.beecrowd.com/) explica como solicitar acesso, obter um token e pedir autorização ao usuário.

1. [Solicite acesso ao beecrowd](https://judge.beecrowd.com/en/contact) para a aplicação, incluindo o endereço HTTPS de retorno e os servidores de origem. Solicite leitura das submissões do próprio usuário. Consulte a equipe sobre a permissão de consulta de status para envios antigos. A documentação prevê uma revisão depois dos primeiros cinco usuários de teste.
2. Com as credenciais **da aplicação**, obtenha o token em `POST https://api.beecrowd.com.br/applications/token`, conforme a documentação. Defina `BEECROWD_APP` com o nome registrado e `BEECROWD_API_TOKEN` com o token no ambiente do servidor. Reinicie o servidor após alterações. O token documentado vale uma semana e precisa ser renovado pelo operador. Nunca inclua esses valores no código do cliente.
3. Confirme com a pessoa que ela controla as duas contas. Vincule o login do ACaí ao ID numérico do perfil do beecrowd com o comando abaixo. O ID do perfil é diferente do número da submissão e do problema. O parâmetro `?user=` de retorno, sozinho, não comprova a titularidade.
4. A pessoa vinculada abre **Importar do beecrowd** e autoriza o ACaí no site oficial. Depois pode usar **Aceites recentes**, colar o link privado em **Problema** ou escolher **Confirmar pelo beecrowd sem foto** após importar a linha.

Use o banco local de testes já criado pelo servidor. O exemplo usa valores fictícios e PowerShell.

```powershell
$env:DB = "teste.sqlite"
node --env-file-if-exists=.env scripts/link-beecrowd.js ana 123456 --local
```

Para desvincular, use `off` no lugar de `123456`. Cada perfil só pode estar vinculado a uma conta. Para o banco remoto, o comando exige `--cloud` explícito. Reserve esse modo para uma instalação em que a migração já tenha sido publicada e aprovada.

O servidor busca até 20 questões aceitas da primeira página de `/users/submissions/ID`. Ao salvar, consulta novamente o envio e exige `answer=1`. Se o envio estiver fora dessa página, tenta `/runs/status/ID?run=NUMERO` e confere o titular e o número. Há um limite local de 100 consultas por hora por banco. Se a autorização falhar, o limite for atingido ou o serviço cair, use a captura. No calendário, um registro com número de submissão e XP pode ser confirmado depois pela API.

## Catálogo e testes

A lista local usa os [metadados do Potigol](https://github.com/potigol/beecrowd/blob/435a62c42aeb527f21ca7afd42764087ce878846/bin/problems.txt) sob [licença MIT](public/potigol-license.txt). São 2.457 questões, incluindo 52 de SQL, na revisão fixada. A lista exclui as entradas marcadas como removidas. Os níveis são estimativas do ACaí. Nenhum enunciado ou código de solução é copiado.

Para atualizar, revise a nova versão da fonte, ajuste a revisão em [scripts/update-beecrowd.js](scripts/update-beecrowd.js), execute `node scripts/update-beecrowd.js` e confira a diferença em `catalog.js`. Atualize os totais esperados nos testes e nesta página.

Rode `npm test` na `dev`. Os testes usam bancos temporários, capturas sintéticas e respostas simuladas da API oficial. Antes de publicar, confira a colagem, o horário, o consentimento e a conferência no painel com o [ACaí teste](README.md#testar-antes-de-publicar).
