import { describe, expect, it } from "vitest";
import {
  type Conta,
  type Lancamento,
  faturasDoCartao,
  formatarMoeda,
  gastosPorCategoria,
  gerarParcelas,
  lerValor,
  limiteDisponivel,
  mesDaFatura,
  progressoMeta,
  resumoPatrimonio,
  saldoConta,
  situacaoOrcamentos,
  somarMeses,
  totaisDoMes,
} from "../financas";

const corrente: Conta = { id: "cc", nome: "Corrente", tipo: "corrente", saldoInicial: 100000, cor: "#000" };
const cartao: Conta = {
  id: "cartao", nome: "Cartão", tipo: "cartao", saldoInicial: 0, cor: "#000",
  limite: 500000, diaFechamento: 25, diaVencimento: 5,
};

let n = 0;
const id = () => `id${++n}`;

function lanc(p: Partial<Lancamento>): Lancamento {
  return { id: id(), tipo: "despesa", valor: 1000, data: "2026-12-10", descricao: "", contaId: "cc", ...p };
}

describe("dinheiro", () => {
  it("lê valores no formato brasileiro", () => {
    expect(lerValor("12,50")).toBe(1250);
    expect(lerValor("1.234,56")).toBe(123456);
    expect(lerValor("R$ 10")).toBe(1000);
    expect(lerValor("12.5")).toBe(1250);
    expect(lerValor("1.234")).toBe(123400);
    expect(lerValor("")).toBeNull();
    expect(lerValor("abc")).toBeNull();
  });

  it("formata em reais", () => {
    expect(formatarMoeda(123456)).toBe("R$ 1.234,56");
    expect(formatarMoeda(-500)).toBe("-R$ 5,00");
  });
});

describe("datas", () => {
  it("soma meses respeitando o fim do mês", () => {
    expect(somarMeses("2026-01-31", 1)).toBe("2026-02-28");
    expect(somarMeses("2026-11-15", 3)).toBe("2027-02-15");
  });
});

describe("saldos", () => {
  const lancs = [
    lanc({ tipo: "receita", valor: 50000, data: "2026-12-05" }),
    lanc({ valor: 20000, data: "2026-12-06" }),
    lanc({ valor: 99999, data: "2027-01-10" }), // futuro
    lanc({ tipo: "transferencia", valor: 30000, contaDestinoId: "cartao", data: "2026-12-07" }),
    lanc({ contaId: "cartao", valor: 45000, data: "2026-12-01" }),
  ];

  it("calcula o saldo da conta até hoje, ignorando lançamentos futuros", () => {
    expect(saldoConta(corrente, lancs, "2026-12-18")).toBe(100000 + 50000 - 20000 - 30000);
  });

  it("calcula a dívida e o limite do cartão", () => {
    expect(saldoConta(cartao, lancs)).toBe(-15000);
    expect(limiteDisponivel(cartao, lancs)).toBe(485000);
  });

  it("resume o patrimônio", () => {
    const r = resumoPatrimonio({ contas: [corrente, cartao], lancamentos: lancs }, "2026-12-18");
    expect(r).toEqual({ disponivel: 100000, dividaCartoes: 15000, liquido: 85000 });
  });
});

describe("cartão de crédito", () => {
  it("coloca a compra na fatura certa (pelo mês de vencimento)", () => {
    // fecha dia 25, vence dia 5 do mês seguinte
    expect(mesDaFatura("2026-12-10", 25, 5)).toBe("2027-01");
    expect(mesDaFatura("2026-12-25", 25, 5)).toBe("2027-02");
    // fecha dia 3, vence dia 10 do mesmo mês
    expect(mesDaFatura("2026-12-02", 3, 10)).toBe("2026-12");
    expect(mesDaFatura("2026-12-03", 3, 10)).toBe("2027-01");
  });

  it("agrupa faturas e aplica pagamentos na mais antiga", () => {
    const lancs = [
      lanc({ contaId: "cartao", valor: 10000, data: "2026-11-10" }), // fatura 2026-12
      lanc({ contaId: "cartao", valor: 20000, data: "2026-12-10" }), // fatura 2027-01
      lanc({ tipo: "transferencia", valor: 15000, contaDestinoId: "cartao", data: "2026-12-04" }),
    ];
    const faturas = faturasDoCartao(cartao, lancs, "2026-12-18");
    expect(faturas.map((f) => [f.mes, f.total, f.pago, f.situacao])).toEqual([
      ["2026-12", 10000, 10000, "paga"],
      ["2027-01", 20000, 5000, "parcial"],
    ]);
  });

  it("marca fatura vencida sem pagamento", () => {
    const lancs = [lanc({ contaId: "cartao", valor: 10000, data: "2026-10-10" })];
    expect(faturasDoCartao(cartao, lancs, "2026-12-18")[0].situacao).toBe("vencida");
  });
});

describe("parcelas", () => {
  it("divide a compra em meses seguidos com o resto na primeira", () => {
    const ps = gerarParcelas({ tipo: "despesa", valor: 10000, data: "2026-01-31", descricao: "TV", contaId: "cartao" }, 3, id);
    expect(ps.map((p) => p.valor)).toEqual([3334, 3333, 3333]);
    expect(ps.map((p) => p.data)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
    expect(ps.every((p) => p.parcela?.grupo === ps[0].parcela?.grupo)).toBe(true);
    expect(ps[2].parcela).toMatchObject({ numero: 3, total: 3 });
  });

  it("não cria grupo para compra à vista", () => {
    const ps = gerarParcelas({ tipo: "despesa", valor: 100, data: "2026-01-01", descricao: "", contaId: "cc" }, 1, id);
    expect(ps).toHaveLength(1);
    expect(ps[0].parcela).toBeUndefined();
  });
});

describe("análises do mês", () => {
  const lancs = [
    lanc({ valor: 30000, categoriaId: "mercado" }),
    lanc({ valor: 10000, categoriaId: "lazer" }),
    lanc({ valor: 10000, categoriaId: "mercado" }),
    lanc({ tipo: "receita", valor: 80000, categoriaId: "salario" }),
    lanc({ valor: 99999, categoriaId: "mercado", data: "2026-11-10" }),
    lanc({ tipo: "transferencia", valor: 5000, contaDestinoId: "cartao" }),
  ];

  it("soma receitas e despesas sem contar transferências", () => {
    expect(totaisDoMes(lancs, "2026-12")).toEqual({ receitas: 80000, despesas: 50000, resultado: 30000 });
  });

  it("agrupa gastos por categoria", () => {
    const g = gastosPorCategoria(lancs, "2026-12");
    expect(g.map((x) => [x.categoriaId, x.total])).toEqual([["mercado", 40000], ["lazer", 10000]]);
    expect(g[0].percentual).toBeCloseTo(0.8);
  });

  it("mostra a situação do orçamento", () => {
    const s = situacaoOrcamentos({ lancamentos: lancs, orcamentos: { mercado: 35000, lazer: 20000, carro: 0 } }, "2026-12");
    expect(s.map((x) => [x.categoriaId, x.restante, x.estado])).toEqual([
      ["mercado", -5000, "estourado"],
      ["lazer", 10000, "ok"],
    ]);
  });
});

describe("metas", () => {
  it("calcula quanto guardar por mês até o prazo", () => {
    const p = progressoMeta({ id: "m", nome: "Viagem", alvo: 600000, guardado: 120000, prazo: "2027-05-30" }, "2026-12-18");
    expect(p.falta).toBe(480000);
    expect(p.mesesRestantes).toBe(6);
    expect(p.porMes).toBe(80000);
    expect(p.percentual).toBeCloseTo(0.2);
  });

  it("indica prazo vencido", () => {
    const p = progressoMeta({ id: "m", nome: "x", alvo: 1000, guardado: 0, prazo: "2026-01-01" }, "2026-12-18");
    expect(p.prazoVencido).toBe(true);
  });
});
