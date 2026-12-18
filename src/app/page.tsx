"use client";

import Link from "next/link";
import { useState } from "react";
import { useLancamento } from "@/components/Moldura";
import { Barra, Bolinha, Botao, Cartao, Dinheiro, SeletorMes, Titulo, Vazio } from "@/components/ui";
import {
  faturasDoCartao,
  formatarData,
  gastosPorCategoria,
  hojeISO,
  mesDe,
  nomeDoMes,
  progressoMeta,
  resumoPatrimonio,
  saldoConta,
  situacaoOrcamentos,
  somarMesesAoMes,
  totaisDoMes,
} from "@/lib/financas";
import { dadosDeExemplo } from "@/lib/seed";
import { substituirTudo, useDados } from "@/lib/store";

export default function Painel() {
  const dados = useDados();
  const { abrirLancamento } = useLancamento();
  const hoje = hojeISO();
  const [mes, setMes] = useState(mesDe(hoje));

  if (dados.contas.length === 0) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <h1 className="text-2xl font-bold">Comece pelas suas contas</h1>
        <p className="mt-2 text-zinc-600">
          Cadastre seus bancos, carteira e cartões com o saldo de hoje. Depois é só lançar cada gasto e receita.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/contas/" className="rounded-xl bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-700">
            Cadastrar minhas contas
          </Link>
          <Botao variante="secundario" onClick={() => substituirTudo(dadosDeExemplo())}>
            Ver com dados de exemplo
          </Botao>
        </div>
      </div>
    );
  }

  const patrimonio = resumoPatrimonio(dados, hoje);
  const totais = totaisDoMes(dados.lancamentos, mes);
  const anterior = totaisDoMes(dados.lancamentos, somarMesesAoMes(mes, -1));
  const gastos = gastosPorCategoria(dados.lancamentos, mes);
  const orcamentos = situacaoOrcamentos(dados, mes);
  const catPorId = new Map(dados.categorias.map((c) => [c.id, c]));
  const contasAtivas = dados.contas.filter((c) => !c.arquivada);
  const proximasFaturas = contasAtivas
    .filter((c) => c.tipo === "cartao")
    .flatMap((c) => faturasDoCartao(c, dados.lancamentos, hoje).filter((f) => f.situacao !== "paga").slice(0, 1).map((f) => ({ cartao: c, fatura: f })));

  return (
    <>
      <Titulo acao={<SeletorMes mes={mes} aoMudar={setMes} />}>Painel</Titulo>

      <div className="grid gap-3 sm:grid-cols-3">
        <Cartao>
          <p className="text-xs font-medium text-zinc-500">Patrimônio líquido</p>
          <Dinheiro valor={patrimonio.liquido} className="text-2xl font-bold" />
          <p className="mt-1 text-xs text-zinc-500">
            <Dinheiro valor={patrimonio.disponivel} /> em contas − <Dinheiro valor={patrimonio.dividaCartoes} /> nos cartões
          </p>
        </Cartao>
        <Cartao>
          <p className="text-xs font-medium text-zinc-500">Resultado de {nomeDoMes(mes)}</p>
          <Dinheiro valor={totais.resultado} sinal className="text-2xl font-bold" />
          <p className="mt-1 text-xs text-zinc-500">
            <span className="text-emerald-700">entrou <Dinheiro valor={totais.receitas} /></span> ·{" "}
            <span className="text-red-600">saiu <Dinheiro valor={totais.despesas} /></span>
          </p>
        </Cartao>
        <Cartao>
          <p className="text-xs font-medium text-zinc-500">Gastos vs. mês anterior</p>
          <Dinheiro valor={totais.despesas} className="text-2xl font-bold" />
          <p className="mt-1 text-xs text-zinc-500">
            {anterior.despesas === 0
              ? "sem gastos no mês anterior"
              : `${totais.despesas >= anterior.despesas ? "▲" : "▼"} ${Math.abs(Math.round(((totais.despesas - anterior.despesas) / anterior.despesas) * 100))}% em relação a ${nomeDoMes(somarMesesAoMes(mes, -1))}`}
          </p>
        </Cartao>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Cartao titulo="Saldo das contas" acao={<Link href="/contas/" className="text-xs text-emerald-700 hover:underline">Gerenciar</Link>}>
          <ul className="divide-y divide-zinc-100">
            {contasAtivas.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="flex items-center gap-2"><Bolinha cor={c.cor} />{c.nome}</span>
                <Dinheiro valor={saldoConta(c, dados.lancamentos, hoje)} sinal={c.tipo === "cartao"} />
              </li>
            ))}
          </ul>
        </Cartao>

        <Cartao titulo={`Para onde foi o dinheiro em ${nomeDoMes(mes)}`}>
          {gastos.length === 0 ? (
            <Vazio>Nenhum gasto neste mês.</Vazio>
          ) : (
            <ul className="space-y-2.5">
              {gastos.slice(0, 8).map((g) => {
                const c = g.categoriaId ? catPorId.get(g.categoriaId) : undefined;
                return (
                  <li key={g.categoriaId ?? "sem"} className="text-sm">
                    <div className="mb-1 flex justify-between gap-2">
                      <span className="flex items-center gap-2"><Bolinha cor={c?.cor ?? "#a1a1aa"} />{c?.nome ?? "Sem categoria"}</span>
                      <span className="text-zinc-500"><Dinheiro valor={g.total} className="text-zinc-900" /> · {Math.round(g.percentual * 100)}%</span>
                    </div>
                    <Barra valor={g.percentual} cor={c?.cor} />
                  </li>
                );
              })}
            </ul>
          )}
        </Cartao>

        <Cartao titulo="Orçamento do mês" acao={<Link href="/planejamento/" className="text-xs text-emerald-700 hover:underline">Ajustar</Link>}>
          {orcamentos.length === 0 ? (
            <Vazio>Defina limites por categoria em <Link className="text-emerald-700 underline" href="/planejamento/">Orçamento</Link>.</Vazio>
          ) : (
            <ul className="space-y-2.5">
              {orcamentos.map((o) => (
                <li key={o.categoriaId} className="text-sm">
                  <div className="mb-1 flex justify-between gap-2">
                    <span>{catPorId.get(o.categoriaId)?.nome ?? "Categoria removida"}</span>
                    <span className={o.estado === "estourado" ? "text-red-600" : "text-zinc-500"}>
                      <Dinheiro valor={o.gasto} /> de <Dinheiro valor={o.limite} />
                    </span>
                  </div>
                  <Barra valor={o.usado} alerta={o.estado} />
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao titulo="Próximas faturas e metas">
          {proximasFaturas.length === 0 && dados.metas.length === 0 && <Vazio>Sem faturas em aberto nem metas.</Vazio>}
          <ul className="divide-y divide-zinc-100">
            {proximasFaturas.map(({ cartao, fatura }) => (
              <li key={cartao.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <div>
                  <p className="font-medium">{cartao.nome}</p>
                  <p className={`text-xs ${fatura.situacao === "vencida" ? "text-red-600" : "text-zinc-500"}`}>
                    {fatura.situacao === "vencida" ? "Venceu" : "Vence"} em {formatarData(fatura.vencimento)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Dinheiro valor={fatura.total - fatura.pago} />
                  <Botao
                    variante="secundario"
                    className="px-2.5! py-1! text-xs"
                    onClick={() => abrirLancamento({ rascunho: { tipo: "transferencia", contaDestinoId: cartao.id, contaId: contasAtivas.find((c) => c.tipo === "corrente")?.id, valor: fatura.total - fatura.pago, descricao: `Fatura ${cartao.nome}` } })}
                  >
                    Pagar
                  </Botao>
                </div>
              </li>
            ))}
            {dados.metas.map((m) => {
              const p = progressoMeta(m, hoje);
              return (
                <li key={m.id} className="py-2 text-sm">
                  <div className="mb-1 flex justify-between gap-2">
                    <span className="font-medium">{m.nome}</span>
                    <span className="text-zinc-500">{Math.round(p.percentual * 100)}%</span>
                  </div>
                  <Barra valor={p.percentual} />
                </li>
              );
            })}
          </ul>
        </Cartao>
      </div>
    </>
  );
}
