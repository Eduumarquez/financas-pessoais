"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { formatarMoeda, nomeDoMes, somarMesesAoMes } from "@/lib/financas";

export function Cartao({ titulo, acao, children, className = "" }: { titulo?: ReactNode; acao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>
      {(titulo || acao) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {titulo && <h2 className="text-sm font-semibold text-zinc-700">{titulo}</h2>}
          {acao}
        </div>
      )}
      {children}
    </section>
  );
}

export function Titulo({ children, acao }: { children: ReactNode; acao?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold tracking-tight">{children}</h1>
      {acao}
    </div>
  );
}

type Variante = "primario" | "secundario" | "perigo" | "fantasma";
const VARIANTES: Record<Variante, string> = {
  primario: "bg-emerald-600 text-white hover:bg-emerald-700",
  secundario: "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50",
  perigo: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
  fantasma: "text-zinc-600 hover:bg-zinc-100",
};

export function Botao({ variante = "primario", className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition disabled:opacity-50 ${VARIANTES[variante]} ${className}`}
    />
  );
}

export function Campo({ rotulo, children, dica }: { rotulo: string; children: ReactNode; dica?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-zinc-600">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-xs text-zinc-500">{dica}</span>}
    </label>
  );
}

export const estiloEntrada =
  "w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 sm:text-sm";

export function Entrada(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${estiloEntrada} ${props.className ?? ""}`} />;
}

export function Selecao(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${estiloEntrada} ${props.className ?? ""}`} />;
}

export function Modal({ aberto, aoFechar, titulo, children }: { aberto: boolean; aoFechar: () => void; titulo: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberto && !d.open) d.showModal();
    if (!aberto && d.open) d.close();
  }, [aberto]);
  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      onClick={(e) => e.target === ref.current && aoFechar()}
      className="m-auto w-[calc(100%-1.5rem)] max-w-lg rounded-2xl bg-white p-0 shadow-xl backdrop:bg-zinc-900/40"
    >
      {aberto && (
        <div className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{titulo}</h2>
            <button type="button" onClick={aoFechar} className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100" aria-label="Fechar">
              <X size={20} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Dinheiro({ valor, sinal = false, className = "" }: { valor: number; sinal?: boolean; className?: string }) {
  const cor = sinal ? (valor < 0 ? "text-red-600" : valor > 0 ? "text-emerald-700" : "") : "";
  const texto = sinal && valor > 0 ? `+${formatarMoeda(valor)}` : formatarMoeda(valor);
  return <span className={`valor whitespace-nowrap ${cor} ${className}`}>{texto}</span>;
}

export function Barra({ valor, cor = "#059669", alerta }: { valor: number; cor?: string; alerta?: "atencao" | "estourado" | "ok" }) {
  const c = alerta === "estourado" ? "#dc2626" : alerta === "atencao" ? "#d97706" : cor;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(0, valor * 100))}%`, background: c }} />
    </div>
  );
}

export function Bolinha({ cor }: { cor: string }) {
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cor }} />;
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500">{children}</p>;
}

export function SeletorMes({ mes, aoMudar }: { mes: string; aoMudar: (m: string) => void }) {
  const seta = "rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-100";
  return (
    <div className="flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-1 py-0.5">
      <button type="button" className={seta} onClick={() => aoMudar(somarMesesAoMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft size={18} /></button>
      <span className="min-w-36 text-center text-sm font-medium first-letter:uppercase" aria-live="polite">{nomeDoMes(mes)}</span>
      <button type="button" className={seta} onClick={() => aoMudar(somarMesesAoMes(mes, 1))} aria-label="Próximo mês"><ChevronRight size={18} /></button>
    </div>
  );
}
