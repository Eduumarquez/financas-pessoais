"use client";

import { Cloud, CloudAlert, CloudOff, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatarMoeda } from "@/lib/financas";
import { type EstadoNuvem, criarConta, entrar, haAlteracoesPendentes, iniciarNuvem, nuvemConfigurada, resolverConflito, sair, sincronizar, useNuvem } from "@/lib/nuvem";
import { useDados } from "@/lib/store";
import { Botao, Campo, Cartao, Entrada, Modal } from "./ui";

const ROTULOS: Record<EstadoNuvem["status"], string> = {
  desligada: "Sem sincronização",
  sincronizando: "Sincronizando…",
  "em-dia": "Sincronizado",
  offline: "Sem internet: as alterações ficam guardadas aqui",
  erro: "Erro ao sincronizar",
  conflito: "Escolha qual versão manter",
};

/** Ícone no cabeçalho + janela de conflito. Fica na moldura do app. */
export function IndicadorSincronia() {
  const nuvem = useNuvem();
  useEffect(() => iniciarNuvem(), []);
  if (!nuvemConfigurada) return null;

  const Icone = nuvem.status === "sincronizando" ? RefreshCw : nuvem.status === "erro" || nuvem.status === "conflito" ? CloudAlert : nuvem.status === "em-dia" ? Cloud : CloudOff;
  const cor = nuvem.status === "em-dia" ? "text-emerald-600" : nuvem.status === "erro" || nuvem.status === "conflito" ? "text-red-600" : "text-zinc-400";

  return (
    <>
      <Link href="/ajustes/" className={`ml-auto rounded-lg p-1.5 hover:bg-zinc-100 ${cor}`} title={ROTULOS[nuvem.status]} aria-label={ROTULOS[nuvem.status]}>
        <Icone size={18} className={nuvem.status === "sincronizando" ? "animate-spin" : ""} />
      </Link>
      <Modal aberto={nuvem.status === "conflito"} aoFechar={() => {}} titulo="Qual versão manter?">
        {nuvem.conflito && <EscolhaConflito conflito={nuvem.conflito} />}
      </Modal>
    </>
  );
}

function EscolhaConflito({ conflito }: { conflito: NonNullable<EstadoNuvem["conflito"]> }) {
  const local = useDados();
  const remoto = conflito.remoto.dados;
  const resumo = (d: typeof local) => `${d.contas.length} conta(s), ${d.lancamentos.length} lançamento(s)`;
  const ultimo = (d: typeof local) => {
    const l = [...d.lancamentos].sort((a, b) => b.data.localeCompare(a.data))[0];
    return l ? `último: ${l.descricao || "sem descrição"} (${formatarMoeda(l.valor)})` : "sem lançamentos";
  };
  return (
    <div className="space-y-3 text-sm">
      <p className="text-zinc-600">
        {conflito.motivo === "primeira-vez"
          ? "Este aparelho já tem dados, e sua conta na nuvem também. Escolha qual versão usar; a outra será substituída."
          : "Este aparelho e a nuvem foram alterados ao mesmo tempo. Escolha qual versão manter; a outra será substituída."}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 p-3">
          <p className="font-medium">Nuvem</p>
          <p className="text-xs text-zinc-500">{resumo(remoto)}</p>
          <p className="text-xs text-zinc-500">{ultimo(remoto)}</p>
          <Botao className="mt-2 w-full" onClick={() => resolverConflito("nuvem")}>Usar a da nuvem</Botao>
        </div>
        <div className="rounded-xl border border-zinc-200 p-3">
          <p className="font-medium">Este aparelho</p>
          <p className="text-xs text-zinc-500">{resumo(local)}</p>
          <p className="text-xs text-zinc-500">{ultimo(local)}</p>
          <Botao variante="secundario" className="mt-2 w-full" onClick={() => resolverConflito("aparelho")}>Usar a deste aparelho</Botao>
        </div>
      </div>
      <p className="text-xs text-zinc-500">Na dúvida, baixe um backup em Ajustes antes de escolher.</p>
    </div>
  );
}

/** Cartão de login e status, na tela de Ajustes. */
export function CartaoSincronia() {
  const nuvem = useNuvem();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  if (!nuvemConfigurada) {
    return (
      <Cartao titulo="Sincronização">
        <p className="text-sm text-zinc-600">Sincronização desligada nesta versão do app (faltam as chaves do Supabase).</p>
      </Cartao>
    );
  }

  if (nuvem.email) {
    return (
      <Cartao titulo="Sincronização">
        <p className="text-sm">Conectado como <strong>{nuvem.email}</strong></p>
        <p className="mt-1 text-sm text-zinc-600">
          {ROTULOS[nuvem.status]}
          {nuvem.status === "em-dia" && nuvem.ultimaSincronia && ` às ${new Date(nuvem.ultimaSincronia).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`}
        </p>
        {nuvem.mensagem && <p className="mt-1 text-sm text-red-600">{nuvem.mensagem}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Botao variante="secundario" onClick={() => void sincronizar()}>Sincronizar agora</Botao>
          <Botao
            variante="perigo"
            onClick={async () => {
              const aviso = haAlteracoesPendentes()
                ? "Há alterações que ainda não foram enviadas e serão perdidas. Sair mesmo assim?"
                : "Sair da conta? A cópia deste aparelho será apagada; seus dados continuam na nuvem.";
              if (confirm(aviso)) await sair();
            }}
          >
            Sair
          </Botao>
        </div>
      </Cartao>
    );
  }

  async function enviar(acao: "entrar" | "criar") {
    setAviso("");
    if (!email.includes("@") || senha.length < 6) return setAviso("Informe o e-mail e uma senha com pelo menos 6 caracteres.");
    setOcupado(true);
    if (acao === "entrar") {
      const erro = await entrar(email.trim(), senha);
      if (erro) setAviso(erro);
    } else {
      const r = await criarConta(email.trim(), senha);
      if (r.erro) setAviso(r.erro);
      else if (r.confirmar) setAviso("Conta criada. Abra o link que enviamos para o seu e-mail e depois volte aqui para entrar.");
    }
    setOcupado(false);
  }

  return (
    <Cartao titulo="Sincronização">
      <p className="mb-3 text-sm text-zinc-600">
        Entre para guardar seus dados na nuvem e usar o mesmo app no celular e no computador.
        O que já está neste aparelho é enviado no primeiro acesso.
      </p>
      <form onSubmit={(e) => { e.preventDefault(); void enviar("entrar"); }} className="space-y-3">
        <Campo rotulo="E-mail"><Entrada type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>
        <Campo rotulo="Senha"><Entrada type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></Campo>
        {aviso && <p className="text-sm text-zinc-700" role="status">{aviso}</p>}
        <div className="flex flex-wrap gap-2">
          <Botao type="submit" disabled={ocupado}>Entrar</Botao>
          <Botao variante="secundario" disabled={ocupado} onClick={() => void enviar("criar")}>Criar conta</Botao>
        </div>
      </form>
    </Cartao>
  );
}
