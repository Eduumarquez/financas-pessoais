"use client";

// Sincronização com o Supabase. O localStorage continua sendo a cópia de trabalho:
// o app funciona sem internet e envia as alterações quando a conexão volta.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { type MetaSincronia, type Remoto, decidir, reaplicar } from "./sincronia";
import { dadosIniciais } from "./seed";
import { type Alteracao, gravarLocal, lerDados, normalizar, registrarSincronia } from "./store";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CHAVE_PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const nuvemConfigurada = Boolean(URL_SUPABASE && CHAVE_PUBLICA);

const CHAVE_META = "financas-pessoais:sincronia";
const TABELA = "documentos";

export type Status = "desligada" | "sincronizando" | "em-dia" | "offline" | "erro" | "conflito";

export interface EstadoNuvem {
  email: string | null;
  status: Status;
  mensagem?: string;
  ultimaSincronia?: number;
  conflito?: { motivo: "primeira-vez" | "conflito"; remoto: Remoto };
}

// ---------- estado observável ----------

let estado: EstadoNuvem = { email: null, status: "desligada" };
const ouvintes = new Set<() => void>();
function definir(parcial: Partial<EstadoNuvem>) {
  estado = { ...estado, ...parcial };
  ouvintes.forEach((f) => f());
}
const DESLIGADA: EstadoNuvem = { email: null, status: "desligada" };
export function useNuvem(): EstadoNuvem {
  return useSyncExternalStore(
    (f) => (ouvintes.add(f), () => ouvintes.delete(f)),
    () => estado,
    () => DESLIGADA,
  );
}

// ---------- metadados locais ----------

function lerMeta(): MetaSincronia | null {
  try {
    const t = localStorage.getItem(CHAVE_META);
    return t ? (JSON.parse(t) as MetaSincronia) : null;
  } catch {
    return null;
  }
}
function gravarMeta(m: MetaSincronia | null) {
  if (m) localStorage.setItem(CHAVE_META, JSON.stringify(m));
  else localStorage.removeItem(CHAVE_META);
}

// ---------- cliente ----------

let cliente: SupabaseClient | null = null;
function sb(): SupabaseClient {
  cliente ??= createClient(URL_SUPABASE, CHAVE_PUBLICA);
  return cliente;
}

let userId: string | null = null;
/** Alterações feitas neste aparelho e ainda não confirmadas pela nuvem (só em memória). */
let pendentes: Alteracao[] = [];
let temporizador: ReturnType<typeof setTimeout> | null = null;
let emAndamento: Promise<void> | null = null;
let repetir = false;
let iniciada = false;

export function iniciarNuvem() {
  if (!nuvemConfigurada || iniciada) return;
  iniciada = true;
  registrarSincronia(aoAlterar);

  sb().auth.onAuthStateChange((evento, sessao) => {
    const novo = sessao?.user ?? null;
    if (novo) {
      const mudou = novo.id !== userId;
      userId = novo.id;
      definir({ email: novo.email ?? null });
      if (mudou || evento === "SIGNED_IN") void sincronizar();
    } else {
      userId = null;
      pendentes = [];
      definir({ email: null, status: "desligada", conflito: undefined, mensagem: undefined });
    }
  });

  const aoVoltar = () => document.visibilityState === "visible" && userId && void sincronizar();
  document.addEventListener("visibilitychange", aoVoltar);
  window.addEventListener("online", () => userId && void sincronizar());
}

function aoAlterar(f: Alteracao) {
  if (!userId) return;
  pendentes.push(f);
  const meta = lerMeta();
  gravarMeta({ userId, revisao: meta?.userId === userId ? meta.revisao : 0, pendente: true });
  if (temporizador) clearTimeout(temporizador);
  temporizador = setTimeout(() => void sincronizar(), 800);
}

/** Conversa com a nuvem. Chamadas simultâneas viram uma só (e repetem uma vez no fim, se preciso). */
export function sincronizar(): Promise<void> {
  if (emAndamento) {
    repetir = true;
    return emAndamento;
  }
  emAndamento = (async () => {
    try {
      do {
        repetir = false;
        await rodada();
      } while (repetir);
    } finally {
      emAndamento = null;
    }
  })();
  return emAndamento;
}

async function buscarRemoto(): Promise<Remoto | null> {
  const { data, error } = await sb().from(TABELA).select("dados, revisao").maybeSingle();
  if (error) throw error;
  return data ? { dados: normalizar(data.dados), revisao: Number(data.revisao) } : null;
}

async function rodada() {
  if (!userId) return;
  const uid = userId;
  if (estado.status === "conflito") return; // espera a pessoa escolher
  definir({ status: "sincronizando", mensagem: undefined });
  try {
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const remoto = await buscarRemoto();
      const meta = lerMeta();
      const decisao = decidir(meta, lerDados(), remoto, uid);

      if (decisao.acao === "nada") break;
      if (decisao.acao === "baixar") {
        adotar(remoto!, uid);
        break;
      }
      if (decisao.acao === "criar") {
        const enviadas = pendentes.length;
        const { error } = await sb().from(TABELA).insert({ user_id: uid, dados: lerDados(), revisao: (remoto?.revisao ?? 0) + 1 });
        if (error?.code === "23505") continue; // outro aparelho criou antes: tenta de novo
        if (error) throw error;
        confirmarEnvio(uid, (remoto?.revisao ?? 0) + 1, enviadas);
        break;
      }
      if (decisao.acao === "enviar") {
        if (await enviar(uid, remoto!.revisao)) break;
        continue;
      }
      // perguntar
      if (decisao.motivo === "conflito" && pendentes.length > 0) {
        // Sabemos exatamente o que mudou aqui: reaplica por cima da versão nova e envia.
        gravarLocal(reaplicar(remoto!.dados, pendentes));
        gravarMeta({ userId: uid, revisao: remoto!.revisao, pendente: true });
        if (await enviar(uid, remoto!.revisao)) break;
        continue;
      }
      definir({ status: "conflito", conflito: { motivo: decisao.motivo, remoto: remoto! } });
      return;
    }
    definir({ status: "em-dia", ultimaSincronia: Date.now() });
  } catch (e) {
    const semRede = typeof navigator !== "undefined" && !navigator.onLine;
    definir({ status: semRede ? "offline" : "erro", mensagem: semRede ? undefined : mensagemDeErro(e) });
  }
}

/** Envia os dados locais se a nuvem ainda estiver na revisão `base`. Retorna false se alguém enviou antes. */
async function enviar(uid: string, base: number): Promise<boolean> {
  const enviadas = pendentes.length;
  const { data, error } = await sb()
    .from(TABELA)
    .update({ dados: lerDados(), revisao: base + 1 })
    .eq("user_id", uid)
    .eq("revisao", base)
    .select("revisao");
  if (error) throw error;
  if (!data || data.length === 0) return false;
  confirmarEnvio(uid, base + 1, enviadas);
  return true;
}

function confirmarEnvio(uid: string, revisao: number, enviadas: number) {
  pendentes = pendentes.slice(enviadas);
  gravarMeta({ userId: uid, revisao, pendente: pendentes.length > 0 });
  if (pendentes.length > 0) repetir = true;
}

function adotar(remoto: Remoto, uid: string) {
  gravarLocal(remoto.dados);
  pendentes = [];
  gravarMeta({ userId: uid, revisao: remoto.revisao, pendente: false });
}

/** A pessoa escolheu qual versão manter quando aparelho e nuvem divergiram. */
export async function resolverConflito(manter: "nuvem" | "aparelho") {
  const c = estado.conflito;
  if (!c || !userId) return;
  if (manter === "nuvem") adotar(c.remoto, userId);
  else gravarMeta({ userId, revisao: c.remoto.revisao, pendente: true });
  definir({ status: "sincronizando", conflito: undefined });
  await sincronizar();
}

// ---------- conta ----------

export async function entrar(email: string, senha: string): Promise<string | null> {
  const { error } = await sb().auth.signInWithPassword({ email, password: senha });
  return error ? mensagemDeErro(error) : null;
}

export async function criarConta(email: string, senha: string): Promise<{ erro: string | null; confirmar: boolean }> {
  const { data, error } = await sb().auth.signUp({
    email,
    password: senha,
    options: { emailRedirectTo: `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/` },
  });
  if (error) return { erro: mensagemDeErro(error), confirmar: false };
  return { erro: null, confirmar: !data.session };
}

/** Sai da conta e apaga a cópia deste aparelho (os dados continuam na nuvem). */
export async function sair() {
  await sb().auth.signOut();
  gravarMeta(null);
  pendentes = [];
  gravarLocal(dadosIniciais());
}

export function haAlteracoesPendentes(): boolean {
  return pendentes.length > 0 || Boolean(lerMeta()?.pendente);
}

function mensagemDeErro(e: unknown): string {
  const m = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e);
  if (/invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
  if (/email not confirmed/i.test(m)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/user already registered/i.test(m)) return "Já existe uma conta com este e-mail. Use Entrar.";
  if (/password should be at least/i.test(m)) return "A senha precisa ter pelo menos 6 caracteres.";
  if (/rate limit/i.test(m)) return "Muitas tentativas. Espere um pouco e tente de novo.";
  if (/failed to fetch|network/i.test(m)) return "Sem conexão com a internet.";
  return m;
}

