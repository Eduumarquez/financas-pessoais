import { describe, expect, it } from "vitest";
import type { Dados } from "../financas";
import { decidir, reaplicar } from "../sincronia";
import { dadosIniciais } from "../seed";

const vazio = dadosIniciais();
const comConta: Dados = { ...vazio, contas: [{ id: "c", nome: "Banco", tipo: "corrente", saldoInicial: 100, cor: "#000" }] };
const outro: Dados = { ...vazio, contas: [{ id: "x", nome: "Outro", tipo: "corrente", saldoInicial: 5, cor: "#000" }] };

describe("decidir", () => {
  it("não faz nada sem dados em lugar nenhum", () => {
    expect(decidir(null, vazio, null, "u")).toEqual({ acao: "nada" });
  });

  it("cria na nuvem o que já existe no aparelho", () => {
    expect(decidir(null, comConta, null, "u")).toEqual({ acao: "criar" });
  });

  it("baixa da nuvem num aparelho novo e vazio", () => {
    expect(decidir(null, vazio, { dados: comConta, revisao: 4 }, "u")).toEqual({ acao: "baixar" });
  });

  it("pergunta quando aparelho e nuvem têm dados diferentes na primeira vez", () => {
    expect(decidir(null, outro, { dados: comConta, revisao: 4 }, "u")).toEqual({ acao: "perguntar", motivo: "primeira-vez" });
  });

  it("trata como primeira vez se a conta logada mudou", () => {
    const meta = { userId: "outra", revisao: 4, pendente: false };
    expect(decidir(meta, outro, { dados: comConta, revisao: 4 }, "u")).toEqual({ acao: "perguntar", motivo: "primeira-vez" });
  });

  it("envia alterações pendentes quando a nuvem não mudou", () => {
    expect(decidir({ userId: "u", revisao: 3, pendente: true }, comConta, { dados: vazio, revisao: 3 }, "u")).toEqual({ acao: "enviar" });
    expect(decidir({ userId: "u", revisao: 3, pendente: false }, comConta, { dados: comConta, revisao: 3 }, "u")).toEqual({ acao: "nada" });
  });

  it("baixa quando outro aparelho enviou e aqui não há nada pendente", () => {
    expect(decidir({ userId: "u", revisao: 3, pendente: false }, vazio, { dados: comConta, revisao: 5 }, "u")).toEqual({ acao: "baixar" });
  });

  it("pergunta quando os dois lados mudaram", () => {
    expect(decidir({ userId: "u", revisao: 3, pendente: true }, outro, { dados: comConta, revisao: 5 }, "u")).toEqual({ acao: "perguntar", motivo: "conflito" });
  });
});

describe("reaplicar", () => {
  it("aplica as alterações pendentes por cima da versão nova", () => {
    const adicionarMeta = (d: Dados): Dados => ({ ...d, metas: [...d.metas, { id: "m", nome: "Viagem", alvo: 10, guardado: 0 }] });
    const r = reaplicar(comConta, [adicionarMeta]);
    expect(r.contas).toHaveLength(1);
    expect(r.metas).toHaveLength(1);
  });
});
