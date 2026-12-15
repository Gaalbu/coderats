# ACaí

<img src="public/assets/icon-192.png" width="96" alt="Pingo, o ratinho do ACaí, dentro de um terminal">

Um treino diário de programação competitiva para praticar com amigos. Escolha um desafio, registre sua solução e acompanhe o progresso individual e do trio.

## Rodar em uma rede privada

Use Node.js 26 e npm. Na pasta do projeto, execute os comandos abaixo.

```sh
npm ci
npm test
npm start
```

Os testes geram o build e usam um banco temporário em memória. Acesse http://127.0.0.1:4173 no computador. Para atualizar a interface, execute `npm run build`. Reinicie o processo ao alterar o servidor.

### Administrador

Crie sua conta no app e execute `npm run admin:owner -- seu-usuario` neste computador. Só existe um administrador. O painel abre em http://127.0.0.1:4174 com a mesma senha e não faz parte do app que os jogadores usam.

### Acesso pelo celular

Conecte o aparelho à mesma rede e use o endereço IPv4 do computador com a porta 4173. No Windows, consulte o IP com `ipconfig`. Para gerar um QR, execute `npm run showcase -- http://IP:4173` substituindo IP pelo endereço local. Mantenha o computador ligado.

## Publicar na Vercel com o Turso

O app fica na [Vercel](https://vercel.com) e os dados no [Turso](https://turso.tech), um SQLite na nuvem. O painel continua no seu computador e só precisa ser aberto quando você quiser usar. Enquanto isso, denúncias e mensagens se acumulam no banco.

1. No Turso, crie um banco na região AWS US East (Virginia), a mesma das funções, e um token de leitura e escrita.
2. Guarde os dois valores no arquivo `.env` deste projeto, que não vai para o GitHub:

   ```sh
   TURSO_DATABASE_URL=libsql://...
   TURSO_AUTH_TOKEN=...
   ```

3. Para levar as contas de um banco local, execute `npm run cloud:import`. O banco na nuvem precisa estar vazio. Contas, fotos e histórico vão junto, e todos entram de novo com a mesma senha.
4. Na Vercel, importe o repositório e cadastre as mesmas duas variáveis somente em **Production**. Cada publicação atualiza as tabelas antes de entrar no ar.
5. Coloque `APP_URL=https://seu-app.vercel.app` no `.env` para o painel avisar se o app sair do ar.
6. Execute `npm run painel` quando quiser administrar. Ele salva uma cópia diária do banco em `.private/nuvem-backups` e mantém sete dias.

Defina também `APP_ORIGIN` na Vercel com o endereço oficial do app. O plano gratuito da Vercel é para uso pessoal e não comercial.

## Como treinar

- Contas novas passam por um tutorial de quatro passos que termina com o primeiro registro de verdade. Dá para pular e rever em **Perfil → Configurações → Ver tutorial**.
- Cada tipo de problema tem uma cor de balão, que aparece no desafio, na semana e no calendário. O primeiro registro do dia abre a comemoração.
- Em **Perfil → Configurações**, escolha o tema Auto, Claro ou Escuro.
- Em **Hoje**, escolha Aquecimento, Treino ou Desafio. O app busca um problema próximo do seu rating com ajuste de −200, 0 ou +200 pontos, limitado ao catálogo disponível. Toque na semana para abrir o calendário.
- **Registrar** recupera o último exercício aberto no aparelho. Para outro exercício, use o link, código ou nome único. A categoria é reconhecida pelo catálogo, e a lista só aparece quando o problema é desconhecido. Exemplos incluem 4A, ABC086 A e beecrowd 1001.
- Ainda não resolveu? Use **Guardar tentativa**. O Caderno mantém a contagem de tentativas e o atalho para retomar. Tentativas e revisões não geram XP nem dias ativos.
- Ao registrar, escolha se resolveu sozinho, com dica ou com editorial. O app agenda revisão para dali a sete dias após uma dica e três dias após um editorial ou pedido de revisão. O calendário também permite reagendar e corrigir a categoria.
- No **Perfil**, encontre o calendário, o caderno, títulos desbloqueáveis e o resumo semanal. Compartilhe o cartão usando os recursos do dispositivo ou baixe o PNG. O lembrete é oferecido logo após criar a conta e fica no sino, com horários sugeridos ou um horário livre. No app Android ele é uma notificação do sistema e só chega se você ainda não treinou no dia. No navegador ele entra na agenda do celular e toca mesmo após cumprir a meta.

### Verificação e histórico

Vincule um perfil do Codeforces pelo nome ou endereço público e salve. O servidor busca rating e foto. A confirmação de propriedade é opcional. Para confirmar, gere um código no Perfil, coloque-o temporariamente em First name ou Last name público do Codeforces e valide em até 30 minutos. Restaure seu nome em seguida. Mudar de usuário invalida a confirmação.

O app lista até 20 exercícios aceitos entre as últimas 100 submissões. O servidor confere novamente o veredito, a conta, o problema e a data. A foto é opcional apenas quando a conta e o aceite foram confirmados. Os demais registros exigem foto privada e são identificados como declarações. O sistema não confere se a foto mostra mesmo um aceite.

Uma solução do dia vale 10 XP. Aceites antigos identificados ficam no calendário na data da submissão, sem XP, dias ativos, sequência ou posição. O registro mostra também o dia de importação. Registros anteriores à atualização preservam os pontos e datas originais.

### Fotos e nomes

O perfil aceita uma foto própria, a do Codeforces ou o Pingo, mascote do ACaí. Toda foto enviada passa por um filtro de nudez que roda no próprio servidor, sem mandar a imagem para fora, e fotos de uma cor só também são recusadas. Nomes de conta, usuário e equipe passam por uma lista de termos obscenos. O filtro pode errar nos dois sentidos e não reconhece violência.

### Sequência

A cada sete dias ativos distintos, você ganha uma proteção automática, até duas. Ao perder um dia, uma proteção preserva a sequência sem somar outro dia de treino. O calendário marca o dia protegido com um escudo. Depois das 20h, o app sinaliza o risco de perder uma sequência pendente. O relógio segue o horário de São Paulo. Se perder a sequência, o recorde é preservado e o app propõe três dias de retomada.

## Instalar no celular

Mande **https://acai-maratona.vercel.app/instalar**. A página reconhece o aparelho.

- **Android:** o botão instala direto pelo Chrome. Também dá para baixar o APK, que acrescenta a notificação diária.
- **iPhone:** a Apple não permite instalar por um botão, então a página mostra os três toques no Safari.

Os convites de amigos e equipe usam esse mesmo endereço e continuam esperando depois da instalação. Quem baixa o APK precisa tocar no convite outra vez, e ele abre direto no app.

## App Android

O identificador Android permanece `io.github.gaalbu.coderats` para atualizar instalações existentes sem perder dados. A variável antiga `CODERATS_URL` continua funcionando quando `ACAI_URL` estiver ausente.

O app usa [Capacitor](https://capacitorjs.com) e abre o endereço do seu servidor. É preciso ter o Android Studio instalado.

```sh
ACAI_URL=https://seu-servidor npx cap sync android
cd android
./gradlew assembleRelease
```

O APK fica em `android/app/build/outputs/apk/release`. Copie para `public/ACai.apk` para publicar, aumentando `versionCode` a cada versão. A assinatura usa `.private/android`, que não vai para o GitHub. Guarde uma cópia dessa pasta: sem ela não dá para atualizar o app já instalado. Para testar na rede local, use `ACAI_URL=http://IP-do-computador:4173`. O `cap sync` libera tráfego sem HTTPS nesse caso, então não envie essa mudança ao repositório.

- O lembrete é agendado no próprio aparelho, para os próximos 30 dias, e renovado sempre que o app abre.
- O Android pode atrasar o aviso em até uma hora. **Chegar na hora exata**, no sino, abre a permissão que evita isso.
- Para publicar na Play Store, o servidor precisa estar na internet com HTTPS, e o pacote precisa ser assinado: `./gradlew bundleRelease`.

## Classificação e convites

O ranking abre no mês e permite escolher pessoas ou equipes e filtrar por dia, semana de segunda a domingo, mês, ano, intervalo ou histórico completo. O critério é a quantidade de dias ativos, com desempate pelo total de soluções. Equipes somam os resultados dos membros atuais, incluindo treinos anteriores à entrada. XP total, rating e sequência atual independem do intervalo.

Em **Turma → Equipe**, crie uma equipe de até três pessoas ou entre por código. Quem lidera edita o nome e a foto, remove pessoas e passa a liderança, sempre com confirmação. Remover alguém troca o código da equipe e cancela os convites abertos. Se quem lidera sair, outro integrante assume. A saída do último participante encerra a equipe. O quadro de preparação compara as categorias dos integrantes atuais e sugere um tema menos praticado.

Nas abas Amigos e Equipe, copie um link ou compartilhe pelo WhatsApp. O link vale por sete dias e admite vários destinatários. Quem receber precisa entrar ou criar uma conta e confirmar o convite. Compartilhe somente com pessoas de confiança que tenham acesso ao servidor. A capacidade da equipe é conferida a cada aceite.

## Relatórios e dados

O painel inclui retenção D1, D7 e D14 por semana de cadastro, parcela de ativos com sequência de sete dias ou mais, formulários concluídos, retomadas após perda e sinais de abandono. Cadastros antigos sem data conhecida ficam fora das coortes. Cada taxa mostra a amostra e considera apenas janelas completas quando necessário. As métricas de acesso começam com a coleta de eventos.

O painel compara períodos de 7, 30 ou 90 dias e permite filtrar por conta. Visitantes são usuários distintos que visualizaram telas. As estatísticas de acesso começam quando a versão com relatórios entra em uso. O número de pessoas que resolveram um problema inclui registros manuais. A taxa de conclusão considera os usuários distintos que abriram o enunciado pelo aplicativo e depois registraram uma solução no mesmo período. Isso não mede a dificuldade oficial nem a taxa de aceitação do juiz.

Os eventos incluem conta, tela, data, hora, classe do dispositivo, aberturas e diagnósticos básicos de erros e requisições recusadas. A área **Perfil → Feedback e GitHub** envia mensagens ao painel privado do administrador. Não envie segredos ou código confidencial.

O arquivo local `treino.sqlite` guarda perfis, fotos, sessões, eventos e mensagens quando o app roda neste computador. Não há exclusão automática dos relatórios. As senhas usam scrypt com salt individual. A sessão expira em 30 dias. Não há recuperação de senha. A porta 4173 usa HTTP sem criptografia. Use uma rede privada confiável e não exponha este servidor à internet. Para acesso público, publique na Vercel. Para restringir ao próprio computador, defina HOST como 127.0.0.1.

## Integrações

Interface em Vite com Lucide, SVG, Martian Mono e Instrument Sans. O filtro de imagens usa [NSFWJS](https://github.com/infinitered/nsfwjs) com TensorFlow.js. Para refazer os ícones do app, execute `npm run icon`. Servidor Node com SQLite, local ou no Turso. A [API do Codeforces](https://codeforces.com/apiHelp/methods) fornece perfis, submissões e catálogo de problemas. Há cache do catálogo por uma hora e uma seleção local para uso em caso de falha. As sugestões de AtCoder e beecrowd usam níveis estimados.
