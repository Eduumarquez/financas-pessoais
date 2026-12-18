"use client";

import { ArrowLeftRight, CreditCard, LayoutDashboard, Plus, Settings, Target, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Lancamento } from "@/lib/financas";
import { FormLancamento, type Rascunho } from "./FormLancamento";
import { IndicadorSincronia } from "./Sincronia";
import { Modal } from "./ui";

const LINKS = [
  { href: "/", rotulo: "Painel", Icone: LayoutDashboard },
  { href: "/lancamentos/", rotulo: "Lançamentos", Icone: ArrowLeftRight },
  { href: "/contas/", rotulo: "Contas", Icone: Wallet },
  { href: "/cartoes/", rotulo: "Faturas", Icone: CreditCard },
  { href: "/planejamento/", rotulo: "Orçamento", Icone: Target },
  { href: "/ajustes/", rotulo: "Ajustes", Icone: Settings },
];

interface Ctx {
  abrirLancamento: (opcoes?: { editando?: Lancamento; rascunho?: Rascunho }) => void;
}
const Contexto = createContext<Ctx>({ abrirLancamento: () => {} });
export const useLancamento = () => useContext(Contexto);

export function Moldura({ children }: { children: ReactNode }) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState<{ editando?: Lancamento; rascunho?: Rascunho; chave: number } | null>(null);
  const abrirLancamento = useCallback<Ctx["abrirLancamento"]>((o) => setAberto({ ...o, chave: Date.now() }), []);
  // Os dados vivem no navegador: só desenha as telas depois de carregar no cliente.
  const noCliente = useSyncExternalStore(() => () => {}, () => true, () => false);
  const ativo = (href: string) => (href === "/" ? caminho === "/" : caminho.startsWith(href.replace(/\/$/, "")));

  return (
    <Contexto.Provider value={{ abrirLancamento }}>
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-600 text-white"><Wallet size={16} /></span>
            Finanças
          </Link>
          <nav className="hidden gap-1 md:flex">
            {LINKS.map(({ href, rotulo }) => (
              <Link key={href} href={href} className={`rounded-lg px-3 py-1.5 text-sm ${ativo(href) ? "bg-emerald-50 font-medium text-emerald-800" : "text-zinc-600 hover:bg-zinc-100"}`}>
                {rotulo}
              </Link>
            ))}
          </nav>
          <IndicadorSincronia />
        </div>
      </header>

      <main id="conteudo" className="mx-auto max-w-5xl px-4 pb-32 pt-5 md:pb-16">{noCliente ? children : <p className="py-20 text-center text-sm text-zinc-500">Carregando…</p>}</main>

      <button
        type="button"
        onClick={() => abrirLancamento()}
        className="fixed bottom-20 right-4 z-30 flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3.5 font-medium text-white shadow-lg hover:bg-emerald-700 md:bottom-6 md:right-6"
      >
        <Plus size={20} /> Lançar
      </button>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {LINKS.map(({ href, rotulo, Icone }) => (
          <Link key={href} href={href} className={`flex flex-col items-center gap-0.5 py-2 text-[10px] ${ativo(href) ? "text-emerald-700" : "text-zinc-500"}`}>
            <Icone size={20} />
            {rotulo}
          </Link>
        ))}
      </nav>

      <Modal aberto={!!aberto} aoFechar={() => setAberto(null)} titulo={aberto?.editando ? "Editar lançamento" : "Novo lançamento"}>
        {aberto && <FormLancamento key={aberto.chave} editando={aberto.editando} rascunho={aberto.rascunho} aoTerminar={() => setAberto(null)} />}
      </Modal>
    </Contexto.Provider>
  );
}
