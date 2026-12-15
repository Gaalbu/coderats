# CodeRats

Um treino diário de programação competitiva para praticar com amigos. Escolha um problema, envie uma foto da solução e acompanhe seu progresso no calendário.

## Rodar em uma rede privada

Use Node.js 26 e npm. Na pasta do projeto, execute os comandos abaixo.

```sh
npm ci
npm test
npm start
```

Os testes geram o build e usam um banco temporário em memória. Acesse http://127.0.0.1:4173 no computador. Para atualizar a interface, execute `npm run build`. Reinicie o processo ao alterar o servidor.

### Administrador

Crie sua conta pelo endereço local acima. Em **Perfil → Ativar meu acesso de administrador**, confira o usuário e confirme. A ativação é única e exige acesso no próprio computador. Faça isso antes de compartilhar a máquina. O painel fica disponível para a conta escolhida nos demais dispositivos.

### Acesso pelo celular

Conecte o aparelho à mesma rede e use o endereço IPv4 do computador com a porta 4173. No Windows, consulte o IP com `ipconfig`. Para gerar um QR, execute `npm run showcase -- http://IP:4173` substituindo IP pelo endereço local. Mantenha o computador ligado.

## Como treinar

- No perfil, cole o link do Codeforces ou informe o usuário. O servidor busca o rating e a foto ao salvar. Para usuários sem rating, usa o nível manual. O vínculo utiliza dados públicos e não comprova propriedade da conta.
- Abra o desafio do dia ou use **Resolvi outro problema**. O catálogo reconhece URL, código e nome único. Exemplos incluem 4A, ABC086 A e beecrowd 1001. Para usuários vinculados, o app também oferece até 20 problemas aceitos nas últimas 100 submissões.
- Escolha a categoria principal, tire uma foto ou envie um print. A imagem é obrigatória. O sistema não valida o conteúdo da foto. Cada solução vale 10 XP pelo dia do registro, mesmo que o aceite seja antigo.
- O calendário permite consultar a foto, as tags e corrigir a categoria. A sequência conta dias consecutivos no fuso de São Paulo. O dia atual só interrompe a sequência ao terminar sem registro. Para receber lembretes, importe uma vez o evento recorrente disponível no sino.

## Classificação e convites

O ranking geral permite escolher pessoas ou equipes e filtrar por dia, semana de segunda a domingo, mês, ano, intervalo ou histórico completo. O critério é a quantidade de dias ativos, com desempate pelo total de soluções. Equipes somam os resultados dos membros atuais, incluindo treinos anteriores à entrada. XP total, rating e sequência atual independem do intervalo.

Em **Ranking → Equipe**, crie uma equipe de até três pessoas ou entre por código. O capitão edita o nome e a foto. Se sair, outro integrante assume. A saída do último participante encerra a equipe.

Nas abas Amigos e Equipe, copie um link ou compartilhe pelo WhatsApp. O link vale por sete dias e admite vários destinatários. Quem receber precisa entrar ou criar uma conta e confirmar o convite. Compartilhe somente com pessoas de confiança que tenham acesso ao servidor. A capacidade da equipe é conferida a cada aceite.

## Relatórios e dados

O painel compara períodos de 7, 30 ou 90 dias e permite filtrar por conta. Visitantes são usuários distintos que visualizaram telas. As estatísticas de acesso começam quando a versão com relatórios entra em uso. O número de pessoas que resolveram um problema inclui registros manuais. A taxa de conclusão considera os usuários distintos que abriram o enunciado pelo aplicativo e depois registraram uma solução no mesmo período. Isso não mede a dificuldade oficial nem a taxa de aceitação do juiz.

Os eventos incluem conta, tela, data, hora, classe do dispositivo, aberturas e diagnósticos básicos de erros e requisições recusadas. A área **Perfil → Feedback e GitHub** envia mensagens ao painel privado do administrador. Não envie segredos ou código confidencial.

O arquivo local `treino.sqlite` guarda perfis, fotos, sessões, eventos e mensagens. Não há exclusão automática dos relatórios. As senhas usam scrypt com salt individual. A sessão expira em 30 dias. Não há recuperação de senha. A porta 4173 usa HTTP sem criptografia. Use uma senha exclusiva para o protótipo e uma rede privada confiável. Não exponha este servidor à internet. Para restringir ao próprio computador, defina HOST como 127.0.0.1.

## Integrações

Interface em Vite com Lucide, SVG, Source Serif 4 e DM Sans. Servidor Node com SQLite. A [API do Codeforces](https://codeforces.com/apiHelp/methods) fornece perfis, submissões e catálogo de problemas. Há cache do catálogo por uma hora e uma seleção local para uso em caso de falha. As sugestões de AtCoder e beecrowd usam níveis estimados.
