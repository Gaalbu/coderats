# Regras do projeto

## Branches

- Toda mudança vai primeiro para a `dev`: funcionalidade nova, correção, texto, dependência e documentação.
- Nunca faça commit nem push direto na `main`. Cada push na `main` publica o app para todo mundo.
- A `main` só recebe o que veio da `dev`, depois dos testes (`npm test`) e de o dono do projeto ver no celular e aprovar a publicação.
- Uma correção urgente também passa pela `dev`. Ela só vai mais rápido.
- A Vercel não cria versão a partir da `dev` (veja `vercel.json`), porque o build atualiza as tabelas do banco.

## Testar no celular

Use o "ACaí teste", que fica instalado ao lado do app oficial e abre um servidor no computador. Os passos estão no README.
