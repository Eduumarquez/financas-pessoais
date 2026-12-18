# Finanças pessoais

App pessoal para controlar contas, gastos, cartões de crédito, orçamento e metas.
Os lançamentos são feitos à mão, pensados para serem rápidos no celular.

## O que faz

- **Painel:** patrimônio líquido, resultado do mês, comparação com o mês anterior,
  gastos por categoria, orçamento, próxima fatura e metas.
- **Lançamentos:** gastos, receitas e transferências, com busca e filtros por conta e categoria.
  Compras no cartão podem ser parceladas em até 24×.
- **Contas:** conta corrente, poupança, investimento, dinheiro e cartões
  (limite, dia de fechamento e de vencimento).
- **Faturas:** cada compra cai na fatura certa conforme o fechamento. Pagar a fatura
  é uma transferência da conta para o cartão, e ela quita primeiro a fatura mais antiga.
- **Orçamento e metas:** limite mensal por categoria (com a média dos últimos 3 meses
  como referência) e metas de economia com quanto guardar por mês até o prazo.
- **Ajustes:** categorias, backup (exportar/importar JSON), dados de exemplo.

No ar em **https://eduumarquez.github.io/financas-pessoais/** (publicado a cada push na `main`).

## Onde ficam os dados

- **No aparelho:** uma cópia de trabalho no `localStorage`. O app funciona sem internet.
- **Na nuvem (opcional):** ao entrar com e-mail e senha em *Ajustes → Sincronização*, os dados
  vão para o projeto Supabase **`financas-pessoais`** (região São Paulo) e aparecem em todos os
  aparelhos onde você entrar.

Como funciona a sincronização (`src/lib/nuvem.ts` e `src/lib/sincronia.ts`):

- Cada pessoa tem uma linha na tabela `documentos` com todos os seus dados (JSON) e um número de
  `revisao`. As políticas RLS deixam cada pessoa ver e alterar só a própria linha.
- Um aparelho só sobrescreve a nuvem se ela ainda estiver na revisão que ele leu. Se outro aparelho
  enviou algo antes, o app baixa a versão nova e reaplica por cima dela o que mudou aqui.
- Se o app foi fechado com alterações não enviadas e a nuvem mudou nesse meio tempo, ele pergunta
  qual versão manter.
- Sair da conta apaga a cópia do aparelho; os dados continuam na nuvem.

Mesmo assim, baixe um backup de vez em quando (*Ajustes → Baixar backup*).

### Configuração

Copie `.env.example` para `.env.local`. Os dois valores são públicos (vão para o navegador);
sem eles o app roda só no navegador, sem login. Mudanças no banco entram como migração nova em
`supabase/migrations/`.

Recomendado depois de criar a sua conta: no painel do Supabase, em *Authentication → Sign In / Providers*,
desligue **Allow new users to sign up**, para ninguém mais criar conta no seu app.

## Como rodar

```bash
npm ci
cp .env.example .env.local
npm run dev        # http://localhost:3000
```

Verificações (as mesmas da CI em todo PR):

```bash
npm test
npm run lint
npm run build      # gera o site estático em out/
```

## Estrutura

- `src/lib/financas.ts`: regras de negócio (saldos, faturas, parcelas, orçamento, metas),
  funções puras com testes em `src/lib/__tests__/`.
- `src/lib/store.ts`: leitura e gravação no `localStorage`.
- `src/lib/nuvem.ts` e `src/lib/sincronia.ts`: login e sincronização com o Supabase.
- `supabase/migrations/`: estrutura do banco.
- `src/lib/seed.ts`: categorias padrão e dados de exemplo.
- `src/components/`: moldura (navegação + botão "Lançar"), formulário de lançamento e componentes de UI.
- `src/app/`: uma pasta por tela.

Valores em dinheiro são sempre guardados em **centavos** (inteiros).
