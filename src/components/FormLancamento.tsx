"use client";

import { useState } from "react";
import { type Lancamento, type TipoLancamento, centavosParaTexto, formatarMoeda, gerarParcelas, hojeISO, lerValor } from "@/lib/financas";
import { novoId, salvar, useDados } from "@/lib/store";
import { Botao, Campo, Entrada, Selecao } from "./ui";

const TIPOS: { tipo: TipoLancamento; rotulo: string; ativo: string }[] = [
  { tipo: "despesa", rotulo: "Gasto", ativo: "bg-red-600 text-white" },
  { tipo: "receita", rotulo: "Receita", ativo: "bg-emerald-600 text-white" },
  { tipo: "transferencia", rotulo: "Transferência", ativo: "bg-sky-600 text-white" },
];

export interface Rascunho {
  tipo?: TipoLancamento;
  contaId?: string;
  contaDestinoId?: string;
  valor?: number;
  descricao?: string;
}

export function FormLancamento({ editando, rascunho, aoTerminar }: { editando?: Lancamento; rascunho?: Rascunho; aoTerminar: () => void }) {
  const dados = useDados();
  const contas = dados.contas.filter((c) => !c.arquivada || c.id === editando?.contaId || c.id === editando?.contaDestinoId);
  const base = editando ?? rascunho ?? {};

  const [tipo, setTipo] = useState<TipoLancamento>(base.tipo ?? "despesa");
  const [valorTexto, setValorTexto] = useState(base.valor ? centavosParaTexto(base.valor) : "");
  const [descricao, setDescricao] = useState(base.descricao ?? "");
  const [data, setData] = useState(editando?.data ?? hojeISO());
  const [contaId, setContaId] = useState(base.contaId ?? contas.find((c) => c.tipo !== "cartao")?.id ?? contas[0]?.id ?? "");
  const [contaDestinoId, setContaDestinoId] = useState(base.contaDestinoId ?? "");
  const [categoriaId, setCategoriaId] = useState(editando?.categoriaId ?? "");
  const [parcelas, setParcelas] = useState(1);
  const [erro, setErro] = useState("");

  const conta = contas.find((c) => c.id === contaId);
  const categorias = dados.categorias.filter((c) => c.tipo === (tipo === "receita" ? "receita" : "despesa"));
  const podeParcelar = !editando && tipo === "despesa" && conta?.tipo === "cartao";
  const valor = lerValor(valorTexto);

  if (contas.length === 0) {
    return <p className="text-sm text-zinc-600">Cadastre uma conta ou cartão primeiro, na aba <strong>Contas</strong>.</p>;
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!valor || valor <= 0) return setErro("Informe um valor maior que zero.");
    if (!contaId) return setErro("Escolha a conta.");
    if (tipo === "transferencia" && (!contaDestinoId || contaDestinoId === contaId)) return setErro("Escolha uma conta de destino diferente da origem.");

    const novo: Omit<Lancamento, "id" | "parcela"> = {
      tipo,
      valor,
      data,
      descricao: descricao.trim() || (tipo === "transferencia" ? "Transferência" : ""),
      contaId,
      ...(tipo === "transferencia" ? { contaDestinoId } : { categoriaId: categoriaId || undefined }),
    };

    salvar((d) => {
      if (editando) {
        return { ...d, lancamentos: d.lancamentos.map((l) => (l.id === editando.id ? { ...novo, id: l.id, parcela: l.parcela } : l)) };
      }
      const qtd = podeParcelar ? parcelas : 1;
      return { ...d, lancamentos: [...d.lancamentos, ...gerarParcelas(novo, qtd, novoId)] };
    });
    aoTerminar();
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1" role="radiogroup" aria-label="Tipo">
        {TIPOS.map((t) => (
          <button
            key={t.tipo}
            type="button"
            role="radio"
            aria-checked={tipo === t.tipo}
            onClick={() => { setTipo(t.tipo); setCategoriaId(""); }}
            className={`rounded-lg py-2 text-sm font-medium ${tipo === t.tipo ? t.ativo : "text-zinc-600"}`}
          >
            {t.rotulo}
          </button>
        ))}
      </div>

      <Campo rotulo="Valor (R$)">
        <Entrada inputMode="decimal" autoFocus placeholder="0,00" value={valorTexto} onChange={(e) => setValorTexto(e.target.value)} className="text-2xl! font-semibold" />
      </Campo>

      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo={tipo === "transferencia" ? "Sai de" : "Conta / cartão"}>
          <Selecao value={contaId} onChange={(e) => setContaId(e.target.value)}>
            {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </Selecao>
        </Campo>
        {tipo === "transferencia" ? (
          <Campo rotulo="Vai para">
            <Selecao value={contaDestinoId} onChange={(e) => setContaDestinoId(e.target.value)}>
              <option value="">Escolha…</option>
              {contas.filter((c) => c.id !== contaId).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </Selecao>
          </Campo>
        ) : (
          <Campo rotulo="Categoria">
            <Selecao value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
              <option value="">Sem categoria</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </Selecao>
          </Campo>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Descrição">
          <Entrada value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder={tipo === "despesa" ? "Ex.: mercado" : ""} />
        </Campo>
        <Campo rotulo={podeParcelar && parcelas > 1 ? "Data da 1ª parcela" : "Data"}>
          <Entrada type="date" required value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
      </div>

      {podeParcelar && (
        <Campo rotulo="Parcelas" dica={parcelas > 1 && valor ? `${parcelas}× de ${formatarMoeda(Math.floor(valor / parcelas))} (valor total ${formatarMoeda(valor)})` : undefined}>
          <Selecao value={parcelas} onChange={(e) => setParcelas(Number(e.target.value))}>
            {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? "À vista" : `${n}×`}</option>)}
          </Selecao>
        </Campo>
      )}
      {editando?.parcela && (
        <p className="text-xs text-zinc-500">Parcela {editando.parcela.numero} de {editando.parcela.total}. A alteração vale só para esta parcela.</p>
      )}

      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <Botao variante="secundario" onClick={aoTerminar}>Cancelar</Botao>
        <Botao type="submit">{editando ? "Salvar" : "Adicionar"}</Botao>
      </div>
    </form>
  );
}
