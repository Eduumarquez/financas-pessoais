"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { CartaoSincronia } from "@/components/Sincronia";
import { Bolinha, Botao, Cartao, Entrada, Selecao, Titulo } from "@/components/ui";
import { type TipoCategoria, hojeISO } from "@/lib/financas";
import { dadosDeExemplo, dadosIniciais } from "@/lib/seed";
import { normalizar, novoId, salvar, substituirTudo, useDados } from "@/lib/store";

const CORES = ["#6366f1", "#16a34a", "#f59e0b", "#0ea5e9", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316", "#64748b"];

export default function Ajustes() {
  const dados = useDados();
  const arquivo = useRef<HTMLInputElement>(null);
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<TipoCategoria>("despesa");
  const [aviso, setAviso] = useState("");

  function adicionarCategoria(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    salvar((d) => ({ ...d, categorias: [...d.categorias, { id: novoId(), nome: nome.trim(), tipo, cor: CORES[d.categorias.length % CORES.length] }] }));
    setNome("");
  }

  function renomear(id: string, novoNome: string) {
    if (!novoNome.trim()) return;
    salvar((d) => ({ ...d, categorias: d.categorias.map((c) => (c.id === id ? { ...c, nome: novoNome.trim() } : c)) }));
  }

  function excluirCategoria(id: string, nomeCat: string) {
    const usos = dados.lancamentos.filter((l) => l.categoriaId === id).length;
    const msg = usos ? `"${nomeCat}" está em ${usos} lançamento(s), que ficarão sem categoria. Excluir mesmo assim?` : `Excluir "${nomeCat}"?`;
    if (!confirm(msg)) return;
    salvar((d) => {
      const orcamentos = { ...d.orcamentos };
      delete orcamentos[id];
      return {
        ...d,
        orcamentos,
        categorias: d.categorias.filter((c) => c.id !== id),
        lancamentos: d.lancamentos.map((l) => (l.categoriaId === id ? { ...l, categoriaId: undefined } : l)),
      };
    });
  }

  function exportar() {
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `financas-backup-${hojeISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importar(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const novos = normalizar(JSON.parse(await f.text()));
      if (!confirm(`Substituir todos os dados atuais pelo backup (${novos.lancamentos.length} lançamentos, ${novos.contas.length} contas)?`)) return;
      substituirTudo(novos);
      setAviso("Backup importado.");
    } catch (err) {
      setAviso(err instanceof Error ? err.message : "Não foi possível ler o arquivo.");
    }
  }

  return (
    <>
      <Titulo>Ajustes</Titulo>
      <div className="grid gap-3 lg:grid-cols-2">
        <Cartao titulo="Categorias">
          <form onSubmit={adicionarCategoria} className="mb-3 flex gap-2">
            <Entrada placeholder="Nova categoria" value={nome} onChange={(e) => setNome(e.target.value)} />
            <Selecao value={tipo} onChange={(e) => setTipo(e.target.value as TipoCategoria)} className="w-32" aria-label="Tipo">
              <option value="despesa">Gasto</option>
              <option value="receita">Receita</option>
            </Selecao>
            <Botao type="submit" aria-label="Adicionar"><Plus size={16} /></Botao>
          </form>
          {(["despesa", "receita"] as const).map((t) => (
            <div key={t} className="mb-3">
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-500">{t === "despesa" ? "Gastos" : "Receitas"}</p>
              <ul className="divide-y divide-zinc-100">
                {dados.categorias.filter((c) => c.tipo === t).map((c) => (
                  <li key={c.id} className="flex items-center gap-2 py-1">
                    <Bolinha cor={c.cor} />
                    <input
                      key={c.nome}
                      defaultValue={c.nome}
                      onBlur={(e) => e.target.value !== c.nome && renomear(c.id, e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                      className="flex-1 rounded-lg px-2 py-1 text-sm hover:bg-zinc-50 focus:bg-white"
                      aria-label={`Nome da categoria ${c.nome}`}
                    />
                    <button type="button" onClick={() => excluirCategoria(c.id, c.nome)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600" aria-label={`Excluir ${c.nome}`}>
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Cartao>

        <div className="space-y-3">
          <CartaoSincronia />
          <Cartao titulo="Backup">
            <p className="mb-3 text-sm text-zinc-600">
              Uma cópia em arquivo dos seus dados. Vale a pena baixar de vez em quando, mesmo com a sincronização ligada.
            </p>
            <div className="flex flex-wrap gap-2">
              <Botao onClick={exportar}>Baixar backup</Botao>
              <Botao variante="secundario" onClick={() => arquivo.current?.click()}>Importar backup</Botao>
              <input ref={arquivo} type="file" accept="application/json,.json" hidden onChange={importar} />
            </div>
            {aviso && <p className="mt-2 text-sm text-zinc-700" role="status">{aviso}</p>}
          </Cartao>

          <Cartao titulo="Recomeçar">
            <div className="flex flex-wrap gap-2">
              <Botao variante="secundario" onClick={() => confirm("Trocar tudo por dados de exemplo?") && substituirTudo(dadosDeExemplo())}>
                Carregar dados de exemplo
              </Botao>
              <Botao variante="perigo" onClick={() => confirm("Apagar TODOS os dados deste navegador? Faça um backup antes.") && substituirTudo(dadosIniciais())}>
                Apagar tudo
              </Botao>
            </div>
          </Cartao>
        </div>
      </div>
    </>
  );
}
