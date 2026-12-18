"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Barra, Bolinha, Botao, Cartao, Campo, Dinheiro, Entrada, Modal, SeletorMes, Titulo, Vazio } from "@/components/ui";
import {
  type Meta,
  centavosParaTexto,
  formatarData,
  formatarMoeda,
  gastosPorCategoria,
  hojeISO,
  lerValor,
  mesDe,
  progressoMeta,
  somarMesesAoMes,
} from "@/lib/financas";
import { novoId, salvar, useDados } from "@/lib/store";

export default function Planejamento() {
  const dados = useDados();
  const hoje = hojeISO();
  const [mes, setMes] = useState(mesDe(hoje));
  const [meta, setMeta] = useState<Meta | "nova" | null>(null);
  const [aporte, setAporte] = useState<Meta | null>(null);

  const gastos = new Map(gastosPorCategoria(dados.lancamentos, mes).map((g) => [g.categoriaId, g.total]));
  // Média dos 3 meses anteriores ajuda a escolher um limite realista.
  const media = (catId: string) => {
    let soma = 0;
    for (let i = 1; i <= 3; i++) {
      const g = gastosPorCategoria(dados.lancamentos, somarMesesAoMes(mes, -i)).find((x) => x.categoriaId === catId);
      soma += g?.total ?? 0;
    }
    return Math.round(soma / 3);
  };
  const categorias = dados.categorias.filter((c) => c.tipo === "despesa");
  const totalLimite = categorias.reduce((s, c) => s + (dados.orcamentos[c.id] ?? 0), 0);
  const totalGasto = categorias.reduce((s, c) => s + (dados.orcamentos[c.id] ? gastos.get(c.id) ?? 0 : 0), 0);

  function definirLimite(catId: string, texto: string) {
    const v = texto.trim() ? lerValor(texto) : 0;
    if (v == null) return;
    salvar((d) => {
      const orcamentos = { ...d.orcamentos };
      if (v > 0) orcamentos[catId] = v;
      else delete orcamentos[catId];
      return { ...d, orcamentos };
    });
  }

  return (
    <>
      <Titulo acao={<SeletorMes mes={mes} aoMudar={setMes} />}>Orçamento e metas</Titulo>

      <div className="grid gap-3 lg:grid-cols-[3fr_2fr]">
        <Cartao
          titulo="Limite mensal por categoria"
          acao={totalLimite > 0 && <span className="text-xs text-zinc-500"><Dinheiro valor={totalGasto} /> de <Dinheiro valor={totalLimite} /></span>}
        >
          <p className="mb-3 text-xs text-zinc-500">O limite vale para todo mês. Deixe vazio para não acompanhar a categoria.</p>
          <ul className="space-y-3">
            {categorias.map((c) => {
              const limite = dados.orcamentos[c.id] ?? 0;
              const gasto = gastos.get(c.id) ?? 0;
              const usado = limite ? gasto / limite : 0;
              const m = media(c.id);
              return (
                <li key={c.id}>
                  <div className="flex items-center gap-3">
                    <Bolinha cor={c.cor} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{c.nome}</p>
                      <p className="text-xs text-zinc-500">
                        Gasto: <Dinheiro valor={gasto} />{m > 0 && <> · média 3 meses: <Dinheiro valor={m} /></>}
                      </p>
                    </div>
                    <Entrada
                      key={`${c.id}-${limite}`}
                      inputMode="decimal"
                      placeholder="Sem limite"
                      defaultValue={limite ? centavosParaTexto(limite) : ""}
                      onBlur={(e) => definirLimite(c.id, e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                      className="w-28! shrink-0 text-right"
                      aria-label={`Limite de ${c.nome}`}
                    />
                  </div>
                  {limite > 0 && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <Barra valor={usado} alerta={usado > 1 ? "estourado" : usado >= 0.8 ? "atencao" : "ok"} />
                      <span className={`w-24 shrink-0 text-right text-xs ${gasto > limite ? "text-red-600" : "text-zinc-500"}`}>
                        {gasto > limite ? `passou ${formatarMoeda(gasto - limite)}` : `sobra ${formatarMoeda(limite - gasto)}`}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Cartao>

        <Cartao titulo="Metas de economia" acao={<Botao variante="secundario" className="px-2.5! py-1! text-xs" onClick={() => setMeta("nova")}><Plus size={14} /> Nova meta</Botao>}>
          {dados.metas.length === 0 ? (
            <Vazio>Crie uma meta, como reserva de emergência ou uma viagem.</Vazio>
          ) : (
            <ul className="space-y-4">
              {dados.metas.map((m) => {
                const p = progressoMeta(m, hoje);
                return (
                  <li key={m.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{m.nome}</p>
                        <p className="text-xs text-zinc-500">
                          <Dinheiro valor={m.guardado} /> de <Dinheiro valor={m.alvo} />
                          {m.prazo && <> · até {formatarData(m.prazo)}</>}
                        </p>
                      </div>
                      <button type="button" onClick={() => setMeta(m)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100" aria-label={`Editar ${m.nome}`}><Pencil size={14} /></button>
                    </div>
                    <div className="my-1.5"><Barra valor={p.percentual} /></div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={p.prazoVencido ? "text-red-600" : "text-zinc-600"}>
                        {p.falta === 0
                          ? "Meta alcançada! 🎉"
                          : p.prazoVencido
                            ? `Prazo passou; faltam ${formatarMoeda(p.falta)}`
                            : p.porMes
                              ? `Guarde ${formatarMoeda(p.porMes)}/mês por ${p.mesesRestantes} ${p.mesesRestantes === 1 ? "mês" : "meses"}`
                              : `Faltam ${formatarMoeda(p.falta)}`}
                      </span>
                      <Botao variante="secundario" className="px-2! py-0.5! text-xs" onClick={() => setAporte(m)}>Guardar / retirar</Botao>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Cartao>
      </div>

      <Modal aberto={!!meta} aoFechar={() => setMeta(null)} titulo={meta === "nova" ? "Nova meta" : "Editar meta"}>
        {meta && <FormMeta meta={meta === "nova" ? undefined : meta} aoTerminar={() => setMeta(null)} />}
      </Modal>
      <Modal aberto={!!aporte} aoFechar={() => setAporte(null)} titulo={`Movimentar · ${aporte?.nome ?? ""}`}>
        {aporte && <FormAporte meta={aporte} aoTerminar={() => setAporte(null)} />}
      </Modal>
    </>
  );
}

function FormMeta({ meta, aoTerminar }: { meta?: Meta; aoTerminar: () => void }) {
  const [nome, setNome] = useState(meta?.nome ?? "");
  const [alvo, setAlvo] = useState(meta ? centavosParaTexto(meta.alvo) : "");
  const [guardado, setGuardado] = useState(meta ? centavosParaTexto(meta.guardado) : "");
  const [prazo, setPrazo] = useState(meta?.prazo ?? "");
  const [erro, setErro] = useState("");

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const a = lerValor(alvo);
    const g = guardado.trim() ? lerValor(guardado) : 0;
    if (!nome.trim()) return setErro("Dê um nome para a meta.");
    if (!a || a <= 0) return setErro("Informe o valor da meta.");
    if (g == null) return setErro("Valor guardado inválido.");
    const nova: Meta = { id: meta?.id ?? novoId(), nome: nome.trim(), alvo: a, guardado: g, prazo: prazo || undefined };
    salvar((d) => ({ ...d, metas: meta ? d.metas.map((m) => (m.id === meta.id ? nova : m)) : [...d.metas, nova] }));
    aoTerminar();
  }

  function excluir() {
    if (!meta || !confirm(`Excluir a meta "${meta.nome}"?`)) return;
    salvar((d) => ({ ...d, metas: d.metas.filter((m) => m.id !== meta.id) }));
    aoTerminar();
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <Campo rotulo="Nome"><Entrada autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Reserva de emergência" /></Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Quero juntar (R$)"><Entrada inputMode="decimal" value={alvo} onChange={(e) => setAlvo(e.target.value)} /></Campo>
        <Campo rotulo="Já tenho (R$)"><Entrada inputMode="decimal" value={guardado} onChange={(e) => setGuardado(e.target.value)} placeholder="0,00" /></Campo>
      </div>
      <Campo rotulo="Prazo (opcional)"><Entrada type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} /></Campo>
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      <div className="flex justify-between gap-2 pt-1">
        <div>{meta && <Botao variante="perigo" onClick={excluir}>Excluir</Botao>}</div>
        <div className="flex gap-2">
          <Botao variante="secundario" onClick={aoTerminar}>Cancelar</Botao>
          <Botao type="submit">Salvar</Botao>
        </div>
      </div>
    </form>
  );
}

function FormAporte({ meta, aoTerminar }: { meta: Meta; aoTerminar: () => void }) {
  const [valor, setValor] = useState("");
  const [erro, setErro] = useState("");

  function mover(sinal: 1 | -1) {
    const v = lerValor(valor);
    if (!v || v <= 0) return setErro("Informe um valor.");
    salvar((d) => ({ ...d, metas: d.metas.map((m) => (m.id === meta.id ? { ...m, guardado: Math.max(0, m.guardado + sinal * v) } : m)) }));
    aoTerminar();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-600">Hoje você tem <Dinheiro valor={meta.guardado} className="font-semibold" /> nesta meta.</p>
      <Campo rotulo="Valor (R$)" dica="Só atualiza a meta. Se o dinheiro mudou de conta, registre também uma transferência.">
        <Entrada autoFocus inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
      </Campo>
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      <div className="flex justify-end gap-2">
        <Botao variante="secundario" onClick={() => mover(-1)}>Retirar</Botao>
        <Botao onClick={() => mover(1)}>Guardar</Botao>
      </div>
    </div>
  );
}
