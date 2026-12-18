"use client";

import Link from "next/link";
import { useState } from "react";
import { useLancamento } from "@/components/Moldura";
import { Botao, Cartao, Dinheiro, Selecao, Titulo, Vazio } from "@/components/ui";
import { type Fatura, faturasDoCartao, formatarData, hojeISO, nomeDoMes } from "@/lib/financas";
import { useDados } from "@/lib/store";

const SITUACAO: Record<Fatura["situacao"], [string, string]> = {
  paga: ["Paga", "bg-emerald-50 text-emerald-700"],
  parcial: ["Paga em parte", "bg-amber-50 text-amber-700"],
  aberta: ["Em aberto", "bg-zinc-100 text-zinc-700"],
  vencida: ["Vencida", "bg-red-50 text-red-700"],
};

export default function Faturas() {
  const dados = useDados();
  const { abrirLancamento } = useLancamento();
  const hoje = hojeISO();
  const cartoes = dados.contas.filter((c) => c.tipo === "cartao" && !c.arquivada);
  const [cartaoId, setCartaoId] = useState(cartoes[0]?.id ?? "");
  const [aberta, setAberta] = useState<string | null>(null);

  if (cartoes.length === 0) {
    return (
      <>
        <Titulo>Faturas</Titulo>
        <Vazio>Nenhum cartão cadastrado. Adicione um em <Link href="/contas/" className="text-emerald-700 underline">Contas</Link>.</Vazio>
      </>
    );
  }

  const cartao = cartoes.find((c) => c.id === cartaoId) ?? cartoes[0];
  const faturas = faturasDoCartao(cartao, dados.lancamentos, hoje);
  const catPorId = new Map(dados.categorias.map((c) => [c.id, c]));
  const contaPagadora = dados.contas.find((c) => c.tipo === "corrente" && !c.arquivada)?.id;
  // Abre por padrão a primeira fatura ainda não paga.
  const destaque = aberta ?? faturas.find((f) => f.situacao !== "paga")?.mes ?? faturas.at(-1)?.mes ?? null;

  return (
    <>
      <Titulo
        acao={cartoes.length > 1 && (
          <Selecao value={cartao.id} onChange={(e) => { setCartaoId(e.target.value); setAberta(null); }} className="w-auto" aria-label="Cartão">
            {cartoes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </Selecao>
        )}
      >
        Faturas · {cartao.nome}
      </Titulo>

      {faturas.length === 0 ? (
        <Vazio>Nenhuma compra neste cartão ainda.</Vazio>
      ) : (
        <div className="space-y-2">
          {[...faturas].reverse().map((f) => {
            const [rotulo, estilo] = SITUACAO[f.situacao];
            const expandida = destaque === f.mes;
            const falta = f.total - f.pago;
            return (
              <Cartao key={f.mes} className="p-0! sm:p-0!">
                <button type="button" onClick={() => setAberta(expandida ? "" : f.mes)} className="flex w-full items-center gap-3 p-4 text-left" aria-expanded={expandida}>
                  <div className="flex-1">
                    <p className="font-medium first-letter:uppercase">{nomeDoMes(f.mes)}</p>
                    <p className="text-xs text-zinc-500">Vence em {formatarData(f.vencimento)} · {f.lancamentos.length} lançamento(s)</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${estilo}`}>{rotulo}</span>
                  <Dinheiro valor={f.total} className="w-28 text-right font-semibold" />
                </button>
                {expandida && (
                  <div className="border-t border-zinc-100 px-4 pb-4">
                    <ul className="divide-y divide-zinc-50">
                      {f.lancamentos.map((l) => (
                        <li key={l.id} className="flex justify-between gap-3 py-1.5 text-sm">
                          <span className="text-zinc-500">{formatarData(l.data).slice(0, 5)}</span>
                          <span className="flex-1 truncate">
                            {l.descricao || catPorId.get(l.categoriaId ?? "")?.nome || "Sem descrição"}
                            {l.parcela && <span className="ml-1 text-xs text-zinc-500">{l.parcela.numero}/{l.parcela.total}</span>}
                          </span>
                          <Dinheiro valor={l.tipo === "receita" ? -l.valor : l.valor} />
                        </li>
                      ))}
                    </ul>
                    {falta > 0 && (
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-zinc-50 p-3 text-sm">
                        <span>Falta pagar <Dinheiro valor={falta} className="font-semibold" /></span>
                        <Botao onClick={() => abrirLancamento({ rascunho: { tipo: "transferencia", contaId: contaPagadora, contaDestinoId: cartao.id, valor: falta, descricao: `Fatura ${cartao.nome} ${f.mes}` } })}>
                          Registrar pagamento
                        </Botao>
                      </div>
                    )}
                  </div>
                )}
              </Cartao>
            );
          })}
        </div>
      )}
      <p className="mt-4 text-xs text-zinc-500">
        O pagamento é uma transferência da sua conta para o cartão. Ele quita primeiro a fatura mais antiga.
      </p>
    </>
  );
}
