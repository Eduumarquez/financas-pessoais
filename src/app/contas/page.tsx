"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Bolinha, Botao, Cartao, Campo, Dinheiro, Entrada, Modal, Selecao, Titulo, Vazio } from "@/components/ui";
import { type Conta, type TipoConta, centavosParaTexto, hojeISO, lerValor, limiteDisponivel, saldoConta } from "@/lib/financas";
import { novoId, salvar, useDados } from "@/lib/store";

const TIPOS: Record<TipoConta, string> = {
  corrente: "Conta corrente",
  poupanca: "Poupança",
  investimento: "Investimento",
  dinheiro: "Dinheiro / carteira",
  cartao: "Cartão de crédito",
};

const CORES = ["#7c3aed", "#db2777", "#ea580c", "#ca8a04", "#16a34a", "#0891b2", "#2563eb", "#475569"];

export default function Contas() {
  const dados = useDados();
  const hoje = hojeISO();
  const [editando, setEditando] = useState<Conta | "nova" | null>(null);
  const [verArquivadas, setVerArquivadas] = useState(false);

  const visiveis = dados.contas.filter((c) => verArquivadas || !c.arquivada);
  const contas = visiveis.filter((c) => c.tipo !== "cartao");
  const cartoes = visiveis.filter((c) => c.tipo === "cartao");
  const temArquivadas = dados.contas.some((c) => c.arquivada);

  return (
    <>
      <Titulo acao={<Botao onClick={() => setEditando("nova")}><Plus size={16} /> Nova conta</Botao>}>Contas e cartões</Titulo>

      {dados.contas.length === 0 && (
        <Vazio>Cadastre suas contas com o saldo que elas têm hoje. Cartões de crédito também entram aqui.</Vazio>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        {contas.length > 0 && (
          <Cartao titulo="Contas">
            <ul className="divide-y divide-zinc-100">
              {contas.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2.5">
                  <Bolinha cor={c.cor} />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{c.nome}{c.arquivada && <span className="ml-1 text-xs text-zinc-400">(arquivada)</span>}</p>
                    <p className="text-xs text-zinc-500">{TIPOS[c.tipo]}</p>
                  </div>
                  <Dinheiro valor={saldoConta(c, dados.lancamentos, hoje)} className="font-semibold" />
                  <button type="button" onClick={() => setEditando(c)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100" aria-label={`Editar ${c.nome}`}><Pencil size={15} /></button>
                </li>
              ))}
            </ul>
          </Cartao>
        )}
        {cartoes.length > 0 && (
          <Cartao titulo="Cartões de crédito">
            <ul className="divide-y divide-zinc-100">
              {cartoes.map((c) => {
                const divida = -saldoConta(c, dados.lancamentos);
                const disp = limiteDisponivel(c, dados.lancamentos);
                return (
                  <li key={c.id} className="flex items-center gap-3 py-2.5">
                    <Bolinha cor={c.cor} />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{c.nome}{c.arquivada && <span className="ml-1 text-xs text-zinc-400">(arquivado)</span>}</p>
                      <p className="text-xs text-zinc-500">
                        Fecha dia {c.diaFechamento} · vence dia {c.diaVencimento}
                        {disp != null && <> · disponível <Dinheiro valor={disp} /></>}
                      </p>
                    </div>
                    <div className="text-right">
                      <Dinheiro valor={Math.max(0, divida)} className="font-semibold" />
                      <p className="text-[11px] text-zinc-500">a pagar (inclui parcelas futuras)</p>
                    </div>
                    <button type="button" onClick={() => setEditando(c)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100" aria-label={`Editar ${c.nome}`}><Pencil size={15} /></button>
                  </li>
                );
              })}
            </ul>
          </Cartao>
        )}
      </div>

      {temArquivadas && (
        <button type="button" className="mt-3 text-sm text-zinc-500 underline" onClick={() => setVerArquivadas(!verArquivadas)}>
          {verArquivadas ? "Esconder arquivadas" : "Mostrar arquivadas"}
        </button>
      )}

      <Modal aberto={!!editando} aoFechar={() => setEditando(null)} titulo={editando === "nova" ? "Nova conta" : "Editar conta"}>
        {editando && <FormConta conta={editando === "nova" ? undefined : editando} aoTerminar={() => setEditando(null)} />}
      </Modal>
    </>
  );
}

function FormConta({ conta, aoTerminar }: { conta?: Conta; aoTerminar: () => void }) {
  const dados = useDados();
  const [nome, setNome] = useState(conta?.nome ?? "");
  const [tipo, setTipo] = useState<TipoConta>(conta?.tipo ?? "corrente");
  const [cor, setCor] = useState(conta?.cor ?? CORES[dados.contas.length % CORES.length]);
  const [saldoTexto, setSaldoTexto] = useState(conta ? centavosParaTexto(Math.abs(conta.saldoInicial)) : "");
  const [saldoNegativo, setSaldoNegativo] = useState((conta?.saldoInicial ?? 0) < 0);
  const [limiteTexto, setLimiteTexto] = useState(conta?.limite != null ? centavosParaTexto(conta.limite) : "");
  const [fechamento, setFechamento] = useState(conta?.diaFechamento ?? 25);
  const [vencimento, setVencimento] = useState(conta?.diaVencimento ?? 5);
  const [erro, setErro] = useState("");
  const ehCartao = tipo === "cartao";
  const usada = !!conta && dados.lancamentos.some((l) => l.contaId === conta.id || l.contaDestinoId === conta.id);

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return setErro("Dê um nome para a conta.");
    const saldo = saldoTexto.trim() ? lerValor(saldoTexto) : 0;
    if (saldo == null) return setErro("Saldo inválido.");
    const limite = limiteTexto.trim() ? lerValor(limiteTexto) : undefined;
    if (limite === null) return setErro("Limite inválido.");
    // Em cartão, o "saldo" informado é a dívida que já existe; vira saldo negativo.
    const saldoInicial = ehCartao ? -saldo : saldoNegativo ? -saldo : saldo;
    const nova: Conta = {
      id: conta?.id ?? novoId(),
      nome: nome.trim(),
      tipo,
      cor,
      saldoInicial,
      arquivada: conta?.arquivada,
      ...(ehCartao ? { limite, diaFechamento: fechamento, diaVencimento: vencimento } : {}),
    };
    salvar((d) => ({ ...d, contas: conta ? d.contas.map((c) => (c.id === conta.id ? nova : c)) : [...d.contas, nova] }));
    aoTerminar();
  }

  function arquivar() {
    if (!conta) return;
    salvar((d) => ({ ...d, contas: d.contas.map((c) => (c.id === conta.id ? { ...c, arquivada: !c.arquivada } : c)) }));
    aoTerminar();
  }

  function excluir() {
    if (!conta || !confirm(`Excluir "${conta.nome}"?`)) return;
    salvar((d) => ({ ...d, contas: d.contas.filter((c) => c.id !== conta.id) }));
    aoTerminar();
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Nome">
          <Entrada autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Nubank, Itaú" />
        </Campo>
        <Campo rotulo="Tipo">
          <Selecao value={tipo} onChange={(e) => setTipo(e.target.value as TipoConta)}>
            {Object.entries(TIPOS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </Selecao>
        </Campo>
      </div>

      {ehCartao ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Limite (R$)"><Entrada inputMode="decimal" value={limiteTexto} onChange={(e) => setLimiteTexto(e.target.value)} placeholder="Opcional" /></Campo>
            <Campo rotulo="Já devia ao cadastrar (R$)" dica="Fatura anterior ainda não paga, se houver.">
              <Entrada inputMode="decimal" value={saldoTexto} onChange={(e) => setSaldoTexto(e.target.value)} placeholder="0,00" />
            </Campo>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Dia do fechamento"><Entrada type="number" min={1} max={31} value={fechamento} onChange={(e) => setFechamento(Number(e.target.value))} /></Campo>
            <Campo rotulo="Dia do vencimento"><Entrada type="number" min={1} max={31} value={vencimento} onChange={(e) => setVencimento(Number(e.target.value))} /></Campo>
          </div>
        </>
      ) : (
        <Campo rotulo="Saldo no dia do cadastro (R$)" dica="O saldo atual é este valor mais tudo que você lançar depois.">
          <div className="flex gap-2">
            <Entrada inputMode="decimal" value={saldoTexto} onChange={(e) => setSaldoTexto(e.target.value)} placeholder="0,00" />
            <label className="flex shrink-0 items-center gap-1.5 text-sm text-zinc-600">
              <input type="checkbox" checked={saldoNegativo} onChange={(e) => setSaldoNegativo(e.target.checked)} /> negativo
            </label>
          </div>
        </Campo>
      )}

      <Campo rotulo="Cor">
        <div className="flex gap-2">
          {CORES.map((c) => (
            <button key={c} type="button" onClick={() => setCor(c)} aria-label={`Cor ${c}`} className={`h-7 w-7 rounded-full ${cor === c ? "ring-2 ring-zinc-900 ring-offset-2" : ""}`} style={{ background: c }} />
          ))}
        </div>
      </Campo>

      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      <div className="flex flex-wrap justify-between gap-2 pt-1">
        <div className="flex gap-2">
          {conta && <Botao variante="secundario" onClick={arquivar}>{conta.arquivada ? "Reativar" : "Arquivar"}</Botao>}
          {conta && !usada && <Botao variante="perigo" onClick={excluir}>Excluir</Botao>}
        </div>
        <div className="flex gap-2">
          <Botao variante="secundario" onClick={aoTerminar}>Cancelar</Botao>
          <Botao type="submit">Salvar</Botao>
        </div>
      </div>
      {conta && usada && <p className="text-xs text-zinc-500">Esta conta tem lançamentos, por isso não pode ser excluída. Arquive para escondê-la.</p>}
    </form>
  );
}
