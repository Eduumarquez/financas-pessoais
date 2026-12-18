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

## Onde ficam os dados

Por enquanto, **só no navegador** (`localStorage`). Nada é enviado para servidor nenhum.
Para não perder nada, use *Ajustes → Baixar backup* de vez em quando.
Sincronizar entre aparelhos (com login) é um próximo passo.

## Como rodar

```bash
npm ci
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
- `src/lib/seed.ts`: categorias padrão e dados de exemplo.
- `src/components/`: moldura (navegação + botão "Lançar"), formulário de lançamento e componentes de UI.
- `src/app/`: uma pasta por tela.

Valores em dinheiro são sempre guardados em **centavos** (inteiros).
