"use client";

// Os dados ficam só neste navegador (localStorage). Nada sai do seu aparelho.
// Para levar para outro aparelho, use Ajustes → Exportar / Importar.

import { useSyncExternalStore } from "react";
import type { Dados } from "./financas";
import { dadosIniciais } from "./seed";

const CHAVE = "financas-pessoais:v1";
const ouvintes = new Set<() => void>();

let cacheTexto: string | null = null;
let cacheDados: Dados = dadosIniciais();
const VAZIO = dadosIniciais();

function ler(): Dados {
  const texto = localStorage.getItem(CHAVE);
  if (texto === cacheTexto) return cacheDados;
  cacheTexto = texto;
  cacheDados = texto ? normalizar(JSON.parse(texto)) : dadosIniciais();
  return cacheDados;
}

export function normalizar(bruto: unknown): Dados {
  const d = (bruto ?? {}) as Partial<Dados>;
  if (!Array.isArray(d.contas) || !Array.isArray(d.lancamentos)) {
    throw new Error("Arquivo não parece um backup deste app.");
  }
  return {
    versao: 1,
    contas: d.contas,
    categorias: Array.isArray(d.categorias) ? d.categorias : dadosIniciais().categorias,
    lancamentos: d.lancamentos,
    orcamentos: d.orcamentos && typeof d.orcamentos === "object" ? d.orcamentos : {},
    metas: Array.isArray(d.metas) ? d.metas : [],
  };
}

function inscrever(fn: () => void) {
  ouvintes.add(fn);
  const aoMudarEmOutraAba = (e: StorageEvent) => e.key === CHAVE && fn();
  window.addEventListener("storage", aoMudarEmOutraAba);
  return () => {
    ouvintes.delete(fn);
    window.removeEventListener("storage", aoMudarEmOutraAba);
  };
}

export function useDados(): Dados {
  return useSyncExternalStore(inscrever, ler, () => VAZIO);
}

export function salvar(alterar: (d: Dados) => Dados) {
  const novo = alterar(ler());
  localStorage.setItem(CHAVE, JSON.stringify(novo));
  ouvintes.forEach((fn) => fn());
}

export function substituirTudo(d: Dados) {
  salvar(() => d);
}

export function novoId(): string {
  return crypto.randomUUID();
}
