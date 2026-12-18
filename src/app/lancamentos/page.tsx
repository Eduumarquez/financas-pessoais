"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useLancamento } from "@/components/Moldura";
import { Bolinha, Cartao, Dinheiro, Entrada, SeletorMes, Selecao, Titulo, Vazio } from "@/components/ui";
import { type Lancamento, formatarData, hojeISO, lancamentosDoMes, mesDe, totaisDoMes } from "@/lib/financas";
import { salvar, useDados } from "@/lib/store";

export default function Lancamentos() {
  const dados = useDados();
  const { abrirLancamento } = useLancamento();
  const [mes, setMes] = useState(mesDe(hojeISO()));
  const [contaId, setContaId] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [busca, setBusca] = useState("");

  const contaPorId = new Map(dados.contas.map((c) => [c.id, c]));
  const catPorId = new Map(dados.categorias.map((c) => [c.id, c]));
  const termo = busca.trim().toLowerCase();

  const lista = lancamentosDoMes(dados.lancamentos, mes)
    .filter((l) => !contaId || l.contaId === contaId || l.contaDestinoId === contaId)
    .filter((l) => !categoriaId || (categoriaId === "sem" ? !l.categoriaId && l.tipo !== "transferencia" : l.categoriaId === categoriaId))
    .filter((l) => !termo || l.descricao.toLowerCase().includes(termo))
    .sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));

  const totais = totaisDoMes(lista, mes);
  const porDia = new Map<string, Lancamento[]>();
  for (const l of lista) porDia.set(l.data, [...(porDia.get(l.data) ?? []), l]);

  function excluir(l: Lancamento) {
    const grupo = l.parcela && l.parcela.total > 1 ? l.parcela.grupo : null;
    const pergunta = grupo
      ? `"${l.descricao}" foi parcelada em ${l.parcela!.total}x. Excluir a compra inteira (todas as parcelas)?`
      : `Excluir "${l.descricao || "lançamento"}"?`;
    if (!confirm(pergunta)) return;
    salvar((d) => ({ ...d, lancamentos: d.lancamentos.filter((x) => (grupo ? x.parcela?.grupo !== grupo : x.id !== l.id)) }));
  }

  return (
    <>
      <Titulo acao={<SeletorMes mes={mes} aoMudar={setMes} />}>Lançamentos</Titulo>

      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <Entrada placeholder="Buscar pela descrição" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <Selecao value={contaId} onChange={(e) => setContaId(e.target.value)} aria-label="Conta">
          <option value="">Todas as contas</option>
          {dados.contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </Selecao>
        <Selecao value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} aria-label="Categoria">
          <option value="">Todas as categorias</option>
          <option value="sem">Sem categoria</option>
          {dados.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </Selecao>
      </div>

      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span>Receitas: <Dinheiro valor={totais.receitas} className="font-semibold text-emerald-700" /></span>
        <span>Gastos: <Dinheiro valor={totais.despesas} className="font-semibold text-red-600" /></span>
        <span>Resultado: <Dinheiro valor={totais.resultado} sinal className="font-semibold" /></span>
      </div>

      {lista.length === 0 ? (
        <Vazio>Nenhum lançamento encontrado neste mês.</Vazio>
      ) : (
        <div className="space-y-3">
          {[...porDia.entries()].map(([dia, itens]) => (
            <Cartao key={dia} titulo={formatarData(dia)} className="p-3! sm:p-4!">
              <ul className="divide-y divide-zinc-100">
                {itens.map((l) => {
                  const cat = l.categoriaId ? catPorId.get(l.categoriaId) : undefined;
                  const conta = contaPorId.get(l.contaId);
                  const destino = l.contaDestinoId ? contaPorId.get(l.contaDestinoId) : undefined;
                  const valor = l.tipo === "despesa" ? -l.valor : l.tipo === "receita" ? l.valor : 0;
                  return (
                    <li key={l.id} className="group flex items-center gap-3 py-2">
                      <Bolinha cor={l.tipo === "transferencia" ? "#0284c7" : cat?.cor ?? "#a1a1aa"} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {l.descricao || cat?.nome || "Sem descrição"}
                          {l.parcela && <span className="ml-1.5 text-xs font-normal text-zinc-500">{l.parcela.numero}/{l.parcela.total}</span>}
                        </p>
                        <p className="truncate text-xs text-zinc-500">
                          {l.tipo === "transferencia" ? `${conta?.nome ?? "?"} → ${destino?.nome ?? "?"}` : `${cat?.nome ?? "Sem categoria"} · ${conta?.nome ?? "?"}`}
                        </p>
                      </div>
                      {l.tipo === "transferencia" ? <Dinheiro valor={l.valor} className="text-sm text-sky-700" /> : <Dinheiro valor={valor} sinal className="text-sm font-medium" />}
                      <div className="flex">
                        <button type="button" onClick={() => abrirLancamento({ editando: l })} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700" aria-label="Editar">
                          <Pencil size={15} />
                        </button>
                        <button type="button" onClick={() => excluir(l)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600" aria-label="Excluir">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Cartao>
          ))}
        </div>
      )}
    </>
  );
}
