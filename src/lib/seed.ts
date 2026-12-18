import { type Categoria, type Dados, type Lancamento, faturasDoCartao, gerarParcelas, hojeISO, somarMeses } from "./financas";

const CATEGORIAS_PADRAO: [string, Categoria["tipo"], string][] = [
  ["Moradia", "despesa", "#6366f1"],
  ["Mercado", "despesa", "#16a34a"],
  ["Alimentação fora", "despesa", "#f59e0b"],
  ["Transporte", "despesa", "#0ea5e9"],
  ["Saúde", "despesa", "#ef4444"],
  ["Educação", "despesa", "#8b5cf6"],
  ["Lazer", "despesa", "#ec4899"],
  ["Assinaturas", "despesa", "#14b8a6"],
  ["Compras", "despesa", "#f97316"],
  ["Contas da casa", "despesa", "#64748b"],
  ["Outros gastos", "despesa", "#a1a1aa"],
  ["Salário", "receita", "#059669"],
  ["Renda extra", "receita", "#0d9488"],
  ["Rendimentos", "receita", "#65a30d"],
  ["Outras receitas", "receita", "#84cc16"],
];

export function categoriasPadrao(): Categoria[] {
  return CATEGORIAS_PADRAO.map(([nome, tipo, cor], i) => ({ id: `cat-${i + 1}`, nome, tipo, cor }));
}

export function dadosIniciais(): Dados {
  return { versao: 1, contas: [], categorias: categoriasPadrao(), lancamentos: [], orcamentos: {}, metas: [] };
}

/** Dados fictícios para conhecer o app. Substituem tudo o que houver. */
export function dadosDeExemplo(agora: Date = new Date()): Dados {
  const hoje = hojeISO(agora);
  const categorias = categoriasPadrao();
  const cat = (nome: string) => categorias.find((c) => c.nome === nome)!.id;
  let seq = 0;
  const id = () => `ex-${++seq}`;
  const dia = (mesesAtras: number, d: number) => {
    const base = somarMeses(hoje, -mesesAtras);
    return `${base.slice(0, 8)}${String(d).padStart(2, "0")}`;
  };

  const contas: Dados["contas"] = [
    { id: "conta-nu", nome: "Conta corrente", tipo: "corrente", saldoInicial: 320000, cor: "#7c3aed" },
    { id: "conta-poup", nome: "Poupança", tipo: "poupanca", saldoInicial: 850000, cor: "#0891b2" },
    { id: "conta-carteira", nome: "Carteira", tipo: "dinheiro", saldoInicial: 15000, cor: "#65a30d" },
    { id: "cartao-1", nome: "Cartão de crédito", tipo: "cartao", saldoInicial: 0, cor: "#db2777", limite: 800000, diaFechamento: 25, diaVencimento: 5 },
  ];

  const l: Lancamento[] = [];
  for (let m = 2; m >= 0; m--) {
    const add = (p: Omit<Lancamento, "id">) => {
      if (p.data <= hoje) l.push({ ...p, id: id() });
    };
    add({ tipo: "receita", valor: 650000, data: dia(m, 5), descricao: "Salário", contaId: "conta-nu", categoriaId: cat("Salário") });
    add({ tipo: "despesa", valor: 180000, data: dia(m, 6), descricao: "Aluguel", contaId: "conta-nu", categoriaId: cat("Moradia") });
    add({ tipo: "despesa", valor: 21000, data: dia(m, 10), descricao: "Luz e internet", contaId: "conta-nu", categoriaId: cat("Contas da casa") });
    add({ tipo: "despesa", valor: 72000 + m * 4500, data: dia(m, 8), descricao: "Supermercado", contaId: "cartao-1", categoriaId: cat("Mercado") });
    add({ tipo: "despesa", valor: 18000, data: dia(m, 12), descricao: "Combustível", contaId: "cartao-1", categoriaId: cat("Transporte") });
    add({ tipo: "despesa", valor: 9500 + m * 2000, data: dia(m, 14), descricao: "Restaurante", contaId: "cartao-1", categoriaId: cat("Alimentação fora") });
    add({ tipo: "despesa", valor: 5590, data: dia(m, 15), descricao: "Streaming", contaId: "cartao-1", categoriaId: cat("Assinaturas") });
    add({ tipo: "despesa", valor: 3000, data: dia(m, 2), descricao: "Feira", contaId: "conta-carteira", categoriaId: cat("Mercado") });
    add({ tipo: "transferencia", valor: 50000, data: dia(m, 6), descricao: "Guardar", contaId: "conta-nu", contaDestinoId: "conta-poup" });
  }
  l.push(
    ...gerarParcelas(
      { tipo: "despesa", valor: 240000, data: dia(1, 20), descricao: "Celular novo", contaId: "cartao-1", categoriaId: cat("Compras") },
      6,
      id,
    ),
  );

  // Paga em dia todas as faturas que já venceram.
  for (const f of faturasDoCartao(contas[3], l, hoje)) {
    if (f.vencimento <= hoje && f.total > 0) {
      l.push({ id: id(), tipo: "transferencia", valor: f.total, data: f.vencimento, descricao: "Pagamento da fatura", contaId: "conta-nu", contaDestinoId: "cartao-1" });
    }
  }

  return {
    versao: 1,
    contas,
    categorias,
    lancamentos: l,
    orcamentos: {
      [cat("Mercado")]: 90000,
      [cat("Alimentação fora")]: 15000,
      [cat("Transporte")]: 25000,
      [cat("Lazer")]: 20000,
      [cat("Assinaturas")]: 8000,
    },
    metas: [
      { id: "meta-1", nome: "Reserva de emergência", alvo: 3000000, guardado: 850000 },
      { id: "meta-2", nome: "Viagem de férias", alvo: 800000, guardado: 200000, prazo: somarMeses(hoje, 7) },
    ],
  };
}
