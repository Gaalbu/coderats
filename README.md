<div align="center">

<img src="public/assets/icon-192.png" width="96" alt="Pingo, o ratinho do ACaí, dentro de um terminal">

# ACaí

**Um AC por dia, com a sua galera!**

[Abrir o app](https://acai-maratona.vercel.app) · [Instalar no celular](https://acai-maratona.vercel.app/instalar)

<img src="assets/telas.png" width="760" alt="Telas Hoje, Ranking e Perfil do ACaí, com dados de exemplo">

</div>

O ACaí é um treino diário de programação competitiva. Resolva um problema, registre e mantenha a sequência enquanto disputa o ranking com os amigos. Quem acompanha é o Pingo, o ratinho mascote.

- **Desafio do dia** perto do seu nível, com rodízio entre Codeforces, AtCoder, beecrowd e CSES
- **Questões da galera**, de qualquer site, sugeridas no app e aprovadas no painel
- **Trilha** por assunto, com problemas em ordem de dificuldade e o que você já fez no Codeforces
- **Sequência** com dois escudos por semana, e cada um segura um dia de folga
- **Ranking** por dia, semana, mês ou ano, de pessoas e equipes
- **Equipes** de até três, como na maratona
- **Caderno** com tentativas e revisões agendadas
- **Codeforces e AtCoder** vinculados, para registrar um aceite sem precisar de foto
- **beecrowd** com busca por número, importação de aceites e conferência da captura a pedido
- **Cinco temas** e uma fonte com serifa, em **Perfil → Configurações**
- **Contests** do Codeforces e do AtCoder que vêm aí, com aviso de 15 minutos a 1 dia antes
- **Tutoriais** rápidos para montar equipe, personalizar o perfil e mandar feedback
- **Lembrete** diário no app Android ou na agenda do celular

## Instalar no celular

Mande **https://acai-maratona.vercel.app/instalar**. A página reconhece o aparelho.

- **Android:** o botão instala direto pelo Chrome. O APK também está lá e acrescenta a notificação diária.
- **iPhone:** a Apple não permite instalar por um botão, então a página mostra onde tocar no Safari.

Os convites de amigos e equipe usam o mesmo endereço e continuam esperando depois da instalação. Quem baixa o APK precisa tocar no convite outra vez, e ele abre direto no app.

## Como funciona

<details>
<summary><b>Registros e pontos</b></summary>

- As três primeiras soluções do dia valem 10 XP com o AC confirmado e 5 XP com foto. Um AC confirmado 100 pontos ou mais acima do seu rating, como o do Desafio, vale 13. O primeiro registro do dia conta para a sequência.
- Depois das três, o botão **Mais um** traz outro problema. Cada solução a mais vale 5, 4, 3, 2 e 1 XP, com foto ou AC confirmado, e dali em diante sempre 1.
- No Codeforces e no AtCoder, cole o link da submissão no lugar do problema. Quando o app confirma o aceite e a conta, a foto é opcional. No CSES, conecte a conta em **Perfil** e escolha a questão ou cole o link do seu envio. No beecrowd, use a importação abaixo.
- O problema pode vir por link, código ou nome, como `4A`, `ABC086 A`, `beecrowd 1001` ou `cses 1068`.
- A foto fica privada. No beecrowd, você pode autorizar o administrador a abrir a captura de um registro para conferir o aceite.
- Um registro com foto pode ser confirmado depois, no Calendário, e ganha o XP que faltava. No AtCoder isso pode levar dias, porque os aceites vêm do AtCoder Problems. Com a conta confirmada, o app também tenta sozinho ao abrir, até uma vez por hora, por 30 dias.
- A conexão do CSES usa a API da [ferramenta oficial](https://github.com/csesfi/cses-cli). A pessoa entra no site do CSES e autoriza, sem passar a senha ao ACaí. O token fica no banco e nos backups, sai do ar ao desconectar e, pelas regras do CSES, também permitiria enviar soluções. O ACaí só consulta. A API não tem garantia de estabilidade, e a foto continua valendo se ela cair.
- Aceites de dias encerrados ficam no calendário, sem XP, sequência ou ranking.
- Quem resolve com dica revisa em sete dias. Com editorial, em três. Tentativas e revisões não dão XP.

</details>

<details>
<summary><b>Registrar um Accepted do beecrowd</b></summary>

1. Em **Minhas submissões** no beecrowd, copie a linha do Accepted, incluindo número da submissão, problema, resultado, data e hora. Também pode copiar várias linhas e escolher um aceite.
2. No ACaí, cole em **Problema** ou toque em **Importar do beecrowd**. Confira o título, o horário de Brasília e o dia de treino. Se faltar uma coluna, preencha os campos à mão.
3. Anexe uma captura com a linha inteira, incluindo número da submissão, problema, Accepted e horário. O servidor lê a imagem ao registrar e, se tudo conferir, o AC vale na hora. Recorte e-mail, código-fonte e qualquer dado de acesso.
4. Se a leitura falhar, o treino vale como foto. Quem marcou a autorização entra na fila do administrador. Também dá para pedir a conferência depois ou cancelá-la em **Perfil → Calendário**. A aprovação completa o XP. Se for recusado, o valor da foto continua valendo.

O texto colado é lido no aparelho. Só os dados da submissão escolhida e a foto acompanham o registro. O link privado sozinho não comprova o aceite. Para contas vinculadas à [API oficial](https://docs.beecrowd.com/), o app também pode confirmar o AC sem foto.

[Instruções do painel, da integração opcional e do catálogo](BEECROWD.md)

</details>

<details>
<summary><b>Trilha</b></summary>

- Cada assunto tem níveis de 100 em 100. Três problemas resolvidos em um nível abrem o próximo.
- Contam os registros do app e os aceitos antigos do Codeforces da conta no Perfil, consultados a cada seis horas. O que foi feito com editorial não conta.
- Assuntos menores contam no maior: Pilha e Fila sobem Estruturas de dados, por exemplo.
- Quem já tem rating começa até 300 pontos abaixo dele, e não do zero.
- Os problemas são do Codeforces. Entre os do mesmo nível, vem primeiro o mais resolvido e com menos assuntos misturados.
- Quem define o rating na mão recebe uma sugestão quando já resolveu 6 problemas: o nível do meio da lista, ou do 30º mais difícil quando são muitos, menos 200. É uma aproximação, e só muda se a pessoa aceitar.
- O que já foi resolvido no Codeforces sai das sugestões.

</details>

<details>
<summary><b>Sequência e escudo</b></summary>

- Toda semana você tem dois escudos de sequência. Eles se renovam na virada de domingo para segunda e não acumulam.
- Perdeu um dia? Um escudo segura a sequência, sem somar o dia. Três dias perdidos na mesma semana zeram a sequência.
- O dia vira à meia-noite de São Paulo para quem já treinou nele. Quem ainda não treinou tem até as 4h para salvar o dia, e a solução seguinte já conta para o novo. A mesma regra vale para os aceites do Codeforces e do AtCoder e para os horários do beecrowd.
- Um aceite enviado antes da meia-noite ainda entra no dia dele se for registrado até as 4h.
- O fogo acende quando você resolve o de hoje, fica apagado enquanto falta e congela quando o escudo segurou o dia anterior.
- Se a sequência acabar, o recorde fica guardado e o app propõe três dias de retomada.

</details>

<details>
<summary><b>Ranking, amigos e equipes</b></summary>

- O ranking conta dias ativos e desempata pelo total de soluções. Quem empata nos dois fica na mesma posição.
- A equipe soma os resultados dos integrantes atuais, inclusive de antes de entrarem.
- Quem lidera edita a equipe, remove pessoas e passa a liderança. Se sair, outra pessoa assume.
- Um convite vale sete dias e serve para várias pessoas. Remover alguém cancela os convites abertos da equipe.

</details>

<details>
<summary><b>Codeforces e rating</b></summary>

- Informe seu usuário no Perfil para trazer rating e foto. O rating acompanha o do Codeforces, consultado a cada três horas de uso.
- Também dá para definir o rating na mão. Ele sobe a cada acerto pela fórmula Elo: um problema do seu nível vale 12 pontos, os mais difíceis valem até 24 e os que ficam mais de 200 abaixo não valem. Dica, editorial, tentativas erradas, foto sem AC confirmado e sites sem nível oficial diminuem o ganho. Ele nunca cai.
- O **nível de treino** escolhe os desafios e aparece na Trilha. Ele começa no rating e é recalculado com os 30 registros mais recentes que têm nível. Fica entre 300 pontos abaixo e 400 acima do rating, e nunca abaixo de 800.
- Cada registro puxa esse nível até 30% da distância para o que mostrou: 150 acima do problema se foi fácil, o próprio problema se foi na medida e 100 abaixo se foi difícil. Sem resposta ao **Como foi?**, ele só sobe. Com editorial, só desce.
- O peso é cheio no Codeforces, 90% no AtCoder, 70% no CSES e 40% no beecrowd. Uma foto sem AC confirmado pesa metade disso.
- Para confirmar que a conta é sua, coloque o código gerado pelo app no First name ou Last name do Codeforces e valide em até 30 minutos. Depois pode desfazer.
- No AtCoder, o código vai no campo Affiliation.
- O app lista até 20 aceitos entre as últimas 100 submissões e confere cada um de novo ao registrar.

</details>

<details>
<summary><b>Privacidade e segurança</b></summary>

- As senhas são guardadas com scrypt e salt individual. Contas novas usam 6 ou mais caracteres, com uma maiúscula e um símbolo. Dá para trocar a senha nas Configurações, o que desconecta os outros aparelhos. Ainda não há recuperação de senha.
- A sessão dura 30 dias.
- O aparelho guarda a última resposta do servidor, para o app abrir na hora e não ficar vazio quando o servidor não responde. Ela é apagada quando você sai da conta.
- Cinco erros seguidos de login na mesma conta, ou 25 na mesma rede, fazem esperar 30 segundos. A espera dobra a cada novo erro, até 15 minutos. O IP dessas falhas fica visível ao administrador e é apagado após 30 dias sem novas falhas.
- As fotos passam por um filtro de nudez no próprio servidor, sem ir para terceiros. Nomes passam por uma lista de termos obscenos. Os filtros podem errar.
- O app registra telas abertas, problemas abertos, tipo de aparelho e erros. Só o administrador vê esses dados, e eles não são apagados automaticamente.

</details>

## Rodar no seu computador

Você precisa do Node.js 26.

```sh
git clone https://github.com/Gaalbu/coderats.git acai
cd acai
npm ci
npm run build
npm start
```

O app abre em http://127.0.0.1:4173 e guarda tudo no arquivo `treino.sqlite`. Para usar no celular, conecte os dois à mesma rede e abra `http://IP-do-computador:4173`.

Essa porta usa HTTP sem criptografia e fica visível na rede. Use somente em uma rede de confiança, ou defina `HOST=127.0.0.1` para restringir ao computador.

| Comando | O que faz |
| --- | --- |
| `npm test` | Gera o build e roda os testes, com bancos temporários |
| `npm run lint` | Procura nomes que não existem e código que sobrou |
| `npm run format` | Formata o código com o Prettier |
| `npm run build` | Atualiza a interface do app e do painel |
| `npm start` | Abre o app e o painel com o banco local |
| `npm run painel` | Abre só o painel, com o banco na nuvem |
| `npm run admin:owner -- usuario` | Define o administrador |
| `npm run cloud:import` | Copia o banco local para a nuvem |
| `npm run icon` | Refaz os ícones |

O mapa do código e o caminho para incluir uma função nova estão em [AGENTS.md](AGENTS.md).

## Publicar o seu

O app roda na [Vercel](https://vercel.com) e os dados ficam no [Turso](https://turso.tech), um SQLite na nuvem. Os dois têm plano gratuito. O da Vercel é só para uso pessoal e não comercial.

1. No Turso, crie um banco na região AWS US East (Virginia), a mesma das funções, e um token de leitura e escrita.
2. Crie um arquivo `.env` na pasta do projeto. Ele não vai para o GitHub.

   ```sh
   TURSO_DATABASE_URL=libsql://...
   TURSO_AUTH_TOKEN=...
   APP_URL=https://seu-app.vercel.app
   ```

3. Se já tiver contas em um banco local, execute `npm run cloud:import`. O banco na nuvem precisa estar vazio. Todos entram de novo com a mesma senha.
4. Na Vercel, importe o repositório e cadastre, somente em **Production**, as duas variáveis do Turso e `APP_ORIGIN` com o endereço oficial do app.

Cada push na `main` publica uma versão nova e atualiza as tabelas antes de entrar no ar. Por isso, **toda mudança vai primeiro para a `dev`**, inclusive correções, e só passa para a `main` depois de testada e aprovada. As regras estão em [AGENTS.md](AGENTS.md).

Os endereços do app oficial também aparecem em `instalar.html`, `vercel.json` e na configuração do Android. Troque pelos seus.

### Painel de administração

O painel não vai para a internet. Ele roda no seu computador, só quando você quiser, e o app segue funcionando sem ele.

1. Crie sua conta no app.
2. Execute `npm run admin:owner -- seu-usuario`. Só existe um administrador.
3. Execute `npm run painel` e abra http://127.0.0.1:4174 com a mesma senha. No Windows, dois cliques em `painel.cmd` fazem isso.

A primeira tela resume o dia, lista o que espera você (mensagens, sequências em risco, gente sumida, backup atrasado) e sugere ideias com o número que as motivou. O painel também aprova as questões sugeridas e mostra acessos, retenção, denúncias, mensagens, erros e falhas de login com IP. Enquanto está aberto, avisa se o app sair do ar e salva uma cópia diária do banco em `.private/nuvem-backups`, por sete dias.

## App Android

O APK é feito com [Capacitor](https://capacitorjs.com) e abre o endereço do servidor. Você precisa do Android Studio.

```sh
ACAI_URL=https://seu-servidor npx cap sync android
cd android
./gradlew assembleRelease
```

O arquivo sai em `android/app/build/outputs/apk/release`. Para lançar uma versão:

1. Aumente `code` e `name` em `public/versao.json` e escreva a novidade em `notes`.
2. Gere o APK e copie para `public/ACai.apk`.
3. Envie os dois para a `main`. O GitHub cria a release sozinho.

A partir da versão 1.2, o app procura releases novas a cada seis horas, avisa por notificação e atualiza por um botão. O Android pede a confirmação da pessoa. Mudanças só nas telas não precisam de APK: o app mostra o botão **Atualizar** para recarregar.

### Testar antes de publicar

A versão debug se chama **ACaí teste** e fica ao lado do app oficial. Com o celular no cabo USB:

```sh
ACAI_URL=http://localhost:4180 npx cap sync android
cd android && ./gradlew installDebug && cd ..
adb reverse tcp:4180 tcp:4180
npm run build
DB=teste.sqlite PORT=4180 ADMIN_PORT=4175 npm start
```

Depois, desfaça a mudança do `AndroidManifest.xml` e rode o `cap sync` com o endereço oficial.

A Play Store não aceita apps que se atualizam sozinhos. Para publicar lá, retire `AppUpdate`, `UpdateWorker` e as duas permissões indicadas no `AndroidManifest.xml`.

- **Guarde uma cópia de `.private/android`.** Essa pasta tem a assinatura e não vai para o GitHub. Sem ela, não dá para atualizar o app já instalado.
- Ao testar com `http://`, o `cap sync` libera tráfego sem HTTPS. Não envie essa mudança ao repositório.
- O horário do lembrete fica salvo na conta. Ao entrar em outro celular, o app usa o mesmo horário sem perguntar.
- O lembrete é agendado no aparelho para os próximos 30 dias e renovado quando o app abre. O Android pode atrasar o aviso em até uma hora.
- O identificador continua `io.github.gaalbu.coderats`, do nome antigo, para não quebrar atualizações.

## Feito com

[Vite](https://vite.dev), [Capacitor](https://capacitorjs.com), [Lucide](https://lucide.dev), Martian Mono, Instrument Sans e Source Serif 4 na interface. Node.js, SQLite e [Turso](https://turso.tech) no servidor. [NSFWJS](https://github.com/infinitered/nsfwjs) no filtro de fotos e [Tesseract.js](https://github.com/naptha/tesseract.js) na leitura de capturas. Problemas, perfis e submissões vêm da [API do Codeforces](https://codeforces.com/apiHelp/methods). As 400 questões do [CSES](https://cses.fi/problemset) ficam em `catalog.js`. Os níveis de AtCoder, beecrowd e CSES são estimados.
