import { describe, expect, it } from "vitest";
import { faturasDoCartao, hojeISO } from "../financas";
import { dadosDeExemplo } from "../seed";

describe("dados de exemplo", () => {
  it("não deixam fatura vencida nem lançamento no futuro fora das parcelas", () => {
    const agora = new Date(2026, 11, 18);
    const hoje = hojeISO(agora);
    const d = dadosDeExemplo(agora);
    const cartao = d.contas.find((c) => c.tipo === "cartao")!;
    expect(faturasDoCartao(cartao, d.lancamentos, hoje).some((f) => f.situacao === "vencida")).toBe(false);
    expect(d.lancamentos.filter((l) => l.data > hoje && !l.parcela)).toEqual([]);
  });
});
