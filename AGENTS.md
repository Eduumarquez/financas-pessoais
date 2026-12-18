# Regras para agentes de IA neste repositório

- Trabalhe em uma branch própria e abra pull request para a `main`. Não faça push direto na `main`.
- Antes do PR, deixe passando: `npm ci`, `npm test`, `npm run lint`, `npm run build`.
- Dinheiro é sempre inteiro em centavos. Regras de cálculo ficam em `src/lib/financas.ts`,
  como funções puras e com teste.
- Os dados são pessoais e ficam no navegador do dono. Não adicione envio de dados para
  serviços externos sem pedido explícito.
- Textos da interface em português do Brasil.
