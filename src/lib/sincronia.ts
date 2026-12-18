// Regras de sincronização entre este aparelho e a nuvem. Funções puras, testadas.
//
// O app guarda um documento inteiro (Dados) por pessoa. Cada envio aumenta a "revisao".
// Um aparelho só sobrescreve a nuvem se ela ainda estiver na revisão que ele leu;
// senão, busca a versão nova e reaplica por cima dela as alterações que ainda não enviou.

import type { Dados } from "./financas";

/** O que este aparelho sabe sobre a última vez que falou com a nuvem. */
export interface MetaSincronia {
  userId: string;
  /** Revisão da nuvem em que os dados locais se baseiam. 0 = nunca enviou nem recebeu. */
  revisao: number;
  /** Há alterações locais ainda não enviadas. */
  pendente: boolean;
}

export interface Remoto {
  dados: Dados;
  revisao: number;
}

export type Decisao =
  | { acao: "nada" }
  | { acao: "baixar" } // adotar a versão da nuvem
  | { acao: "enviar" } // a nuvem está na mesma base: mandar o que mudou aqui
  | { acao: "criar" } // ainda não há nada na nuvem: enviar o que há aqui
  | { acao: "perguntar"; motivo: "primeira-vez" | "conflito" };

export function temConteudo(d: Dados): boolean {
  return d.contas.length > 0 || d.lancamentos.length > 0 || d.metas.length > 0;
}

/**
 * Decide o que fazer ao abrir o app (ou voltar para ele) com a pessoa logada.
 * `meta` é null quando este aparelho nunca sincronizou com essa conta.
 */
export function decidir(meta: MetaSincronia | null, local: Dados, remoto: Remoto | null, userId: string): Decisao {
  const minha = meta && meta.userId === userId ? meta : null;

  if (!remoto) {
    return temConteudo(local) || minha ? { acao: "criar" } : { acao: "nada" };
  }

  if (!minha) {
    // Primeira vez neste aparelho com esta conta.
    return temConteudo(local) && !iguais(local, remoto.dados) ? { acao: "perguntar", motivo: "primeira-vez" } : { acao: "baixar" };
  }

  if (minha.revisao === remoto.revisao) return minha.pendente ? { acao: "enviar" } : { acao: "nada" };
  if (minha.revisao > remoto.revisao) {
    // A nuvem "voltou no tempo" (por exemplo, foi restaurada). Mantém a nuvem, a não ser que haja algo pendente aqui.
    return minha.pendente ? { acao: "perguntar", motivo: "conflito" } : { acao: "baixar" };
  }
  // A nuvem andou: outro aparelho enviou algo.
  return minha.pendente ? { acao: "perguntar", motivo: "conflito" } : { acao: "baixar" };
}

/** Reaplica, em ordem, as alterações ainda não enviadas por cima de uma base. */
export function reaplicar(base: Dados, alteracoes: ((d: Dados) => Dados)[]): Dados {
  return alteracoes.reduce((d, f) => f(d), base);
}

function iguais(a: Dados, b: Dados): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
