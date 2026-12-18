// Regras de negócio das finanças pessoais. Funções puras, sem acesso ao navegador,
// para poderem ser testadas. Todo valor em dinheiro é guardado em CENTAVOS (inteiro).

export type TipoConta = "corrente" | "poupanca" | "dinheiro" | "investimento" | "cartao";

export interface Conta {
  id: string;
  nome: string;
  tipo: TipoConta;
  /** Saldo no dia em que a conta foi cadastrada (centavos). Em cartões, normalmente 0. */
  saldoInicial: number;
  cor: string;
  arquivada?: boolean;
  /** Só para cartões. */
  limite?: number;
  diaFechamento?: number;
  diaVencimento?: number;
}

export type TipoCategoria = "despesa" | "receita";

export interface Categoria {
  id: string;
  nome: string;
  tipo: TipoCategoria;
  cor: string;
}

export type TipoLancamento = "despesa" | "receita" | "transferencia";

export interface Parcela {
  grupo: string;
  numero: number;
  total: number;
}

export interface Lancamento {
  id: string;
  tipo: TipoLancamento;
  /** Sempre positivo (centavos). O tipo diz se entra ou sai. */
  valor: number;
  /** AAAA-MM-DD */
  data: string;
  descricao: string;
  contaId: string;
  /** Só em transferências (inclui pagamento de fatura: conta → cartão). */
  contaDestinoId?: string;
  categoriaId?: string;
  parcela?: Parcela;
}

export interface Meta {
  id: string;
  nome: string;
  alvo: number;
  guardado: number;
  /** AAAA-MM-DD, opcional */
  prazo?: string;
}

export interface Dados {
  versao: 1;
  contas: Conta[];
  categorias: Categoria[];
  lancamentos: Lancamento[];
  /** Limite mensal por categoria de despesa (centavos). */
  orcamentos: Record<string, number>;
  metas: Meta[];
}

// ---------- dinheiro ----------

const formatador = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarMoeda(centavos: number): string {
  // Intl usa espaço não separável; trocamos por espaço comum para facilitar testes e cópia.
  return formatador.format(centavos / 100).replace(/\u00a0/g, " ");
}

/** Converte o que a pessoa digitou ("1.234,56", "12,5", "12.50", "R$ 10") em centavos. */
export function lerValor(texto: string): number | null {
  let t = texto.replace(/[R$\s]/g, "").trim();
  if (!t) return null;
  const temVirgula = t.includes(",");
  if (temVirgula) {
    t = t.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    // "1.234" sem vírgula: ponto como separador de milhar
    t = t.replace(/\./g, "");
  }
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const valor = Math.round(Number(t) * 100);
  return Number.isFinite(valor) ? valor : null;
}

export function centavosParaTexto(centavos: number): string {
  return (centavos / 100).toFixed(2).replace(".", ",");
}

// ---------- datas (strings AAAA-MM-DD, sem fuso) ----------

export function hojeISO(agora: Date = new Date()): string {
  const a = agora.getFullYear();
  const m = String(agora.getMonth() + 1).padStart(2, "0");
  const d = String(agora.getDate()).padStart(2, "0");
  return `${a}-${m}-${d}`;
}

export function mesDe(data: string): string {
  return data.slice(0, 7);
}

function diasNoMes(ano: number, mes: number): number {
  return new Date(ano, mes, 0).getDate(); // mes 1-12
}

/** Soma meses a uma data; dia 31 vira o último dia do mês quando ele não existe. */
export function somarMeses(data: string, n: number): string {
  const [a, m, d] = data.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  const ano = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const dia = Math.min(d, diasNoMes(ano, mes));
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function somarMesesAoMes(mes: string, n: number): string {
  return mesDe(somarMeses(`${mes}-01`, n));
}

const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function nomeDoMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return `${NOMES_MES[m - 1]} de ${a}`;
}

export function formatarData(data: string): string {
  const [a, m, d] = data.split("-");
  return `${d}/${m}/${a}`;
}

/** Quantos meses faltam de `de` até `ate` (AAAA-MM), contando o mês atual. */
export function mesesEntre(de: string, ate: string): number {
  const [a1, m1] = de.split("-").map(Number);
  const [a2, m2] = ate.split("-").map(Number);
  return (a2 - a1) * 12 + (m2 - m1) + 1;
}

// ---------- saldos ----------

/** Efeito de um lançamento no saldo de uma conta (centavos, com sinal). */
export function efeitoNaConta(l: Lancamento, contaId: string): number {
  if (l.tipo === "transferencia") {
    let efeito = 0;
    if (l.contaId === contaId) efeito -= l.valor;
    if (l.contaDestinoId === contaId) efeito += l.valor;
    return efeito;
  }
  if (l.contaId !== contaId) return 0;
  return l.tipo === "receita" ? l.valor : -l.valor;
}

/**
 * Saldo da conta. Em contas comuns conta só o que já aconteceu (até `ateData`).
 * Em cartões entram também as parcelas futuras, porque elas já ocupam o limite.
 * O saldo de um cartão é negativo quando há dívida.
 */
export function saldoConta(conta: Conta, lancamentos: Lancamento[], ateData?: string): number {
  let saldo = conta.saldoInicial;
  for (const l of lancamentos) {
    if (ateData && conta.tipo !== "cartao" && l.data > ateData) continue;
    saldo += efeitoNaConta(l, conta.id);
  }
  return saldo;
}

export function limiteDisponivel(cartao: Conta, lancamentos: Lancamento[]): number | null {
  if (cartao.limite == null) return null;
  return cartao.limite + saldoConta(cartao, lancamentos);
}

export interface ResumoPatrimonio {
  /** Soma das contas que não são cartão. */
  disponivel: number;
  /** Dívida total dos cartões (positivo). */
  dividaCartoes: number;
  /** disponível − dívida dos cartões */
  liquido: number;
}

export function resumoPatrimonio(dados: Pick<Dados, "contas" | "lancamentos">, hoje: string): ResumoPatrimonio {
  let disponivel = 0;
  let dividaCartoes = 0;
  for (const c of dados.contas) {
    if (c.arquivada) continue;
    const s = saldoConta(c, dados.lancamentos, hoje);
    if (c.tipo === "cartao") dividaCartoes += Math.max(0, -s);
    else disponivel += s;
  }
  return { disponivel, dividaCartoes, liquido: disponivel - dividaCartoes };
}

// ---------- cartão de crédito ----------

/**
 * Mês (AAAA-MM) da fatura em que cai uma compra, identificado pelo mês de VENCIMENTO.
 * Compras no dia do fechamento ou depois vão para a fatura seguinte.
 */
export function mesDaFatura(data: string, diaFechamento: number, diaVencimento: number): string {
  const dia = Number(data.slice(8, 10));
  let mes = mesDe(data);
  if (dia >= diaFechamento) mes = somarMesesAoMes(mes, 1); // mês em que fecha
  if (diaVencimento <= diaFechamento) mes = somarMesesAoMes(mes, 1); // vence no mês seguinte ao fechamento
  return mes;
}

export function vencimentoDaFatura(mes: string, diaVencimento: number): string {
  const [a, m] = mes.split("-").map(Number);
  const dia = Math.min(diaVencimento, diasNoMes(a, m));
  return `${mes}-${String(dia).padStart(2, "0")}`;
}

export interface Fatura {
  mes: string;
  vencimento: string;
  total: number;
  pago: number;
  lancamentos: Lancamento[];
  situacao: "paga" | "parcial" | "aberta" | "vencida";
}

/**
 * Agrupa os lançamentos do cartão em faturas. Pagamentos (transferências para o cartão)
 * quitam as faturas mais antigas primeiro.
 */
export function faturasDoCartao(cartao: Conta, lancamentos: Lancamento[], hoje: string): Fatura[] {
  const fech = cartao.diaFechamento ?? 1;
  const venc = cartao.diaVencimento ?? 10;
  const porMes = new Map<string, Fatura>();
  let pagamentos = 0;

  for (const l of lancamentos) {
    if (l.tipo === "transferencia") {
      if (l.contaDestinoId === cartao.id) pagamentos += l.valor;
      if (l.contaId === cartao.id) pagamentos -= l.valor;
      continue;
    }
    if (l.contaId !== cartao.id) continue;
    const mes = mesDaFatura(l.data, fech, venc);
    let f = porMes.get(mes);
    if (!f) {
      f = { mes, vencimento: vencimentoDaFatura(mes, venc), total: 0, pago: 0, lancamentos: [], situacao: "aberta" };
      porMes.set(mes, f);
    }
    f.total += l.tipo === "despesa" ? l.valor : -l.valor;
    f.lancamentos.push(l);
  }

  // Saldo inicial negativo do cartão = dívida anterior ao app; quita-se antes de tudo.
  pagamentos += Math.min(0, cartao.saldoInicial);

  const faturas = [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes));
  for (const f of faturas) {
    f.lancamentos.sort((a, b) => a.data.localeCompare(b.data));
    const aplicado = Math.max(0, Math.min(f.total, pagamentos));
    f.pago = aplicado;
    pagamentos -= aplicado;
    if (f.total <= 0 || f.pago >= f.total) f.situacao = "paga";
    else if (f.vencimento < hoje) f.situacao = "vencida";
    else if (f.pago > 0) f.situacao = "parcial";
    else f.situacao = "aberta";
  }
  return faturas;
}

// ---------- parcelas ----------

/** Divide uma compra em N lançamentos mensais. Os centavos que sobram vão na 1ª parcela. */
export function gerarParcelas(
  base: Omit<Lancamento, "id" | "parcela">,
  total: number,
  novoId: () => string,
): Lancamento[] {
  if (total <= 1) return [{ ...base, id: novoId() }];
  const grupo = novoId();
  const valorParcela = Math.floor(base.valor / total);
  const resto = base.valor - valorParcela * total;
  return Array.from({ length: total }, (_, i) => ({
    ...base,
    id: novoId(),
    valor: valorParcela + (i === 0 ? resto : 0),
    data: somarMeses(base.data, i),
    parcela: { grupo, numero: i + 1, total },
  }));
}

// ---------- análises do mês ----------

export function lancamentosDoMes(lancamentos: Lancamento[], mes: string): Lancamento[] {
  return lancamentos.filter((l) => mesDe(l.data) === mes);
}

export interface TotaisMes {
  receitas: number;
  despesas: number;
  resultado: number;
}

export function totaisDoMes(lancamentos: Lancamento[], mes: string): TotaisMes {
  let receitas = 0;
  let despesas = 0;
  for (const l of lancamentosDoMes(lancamentos, mes)) {
    if (l.tipo === "receita") receitas += l.valor;
    else if (l.tipo === "despesa") despesas += l.valor;
  }
  return { receitas, despesas, resultado: receitas - despesas };
}

export interface GastoCategoria {
  categoriaId: string | null;
  total: number;
  percentual: number;
}

export function gastosPorCategoria(lancamentos: Lancamento[], mes: string): GastoCategoria[] {
  const mapa = new Map<string | null, number>();
  let soma = 0;
  for (const l of lancamentosDoMes(lancamentos, mes)) {
    if (l.tipo !== "despesa") continue;
    const k = l.categoriaId ?? null;
    mapa.set(k, (mapa.get(k) ?? 0) + l.valor);
    soma += l.valor;
  }
  return [...mapa.entries()]
    .map(([categoriaId, total]) => ({ categoriaId, total, percentual: soma ? total / soma : 0 }))
    .sort((a, b) => b.total - a.total);
}

export interface SituacaoOrcamento {
  categoriaId: string;
  limite: number;
  gasto: number;
  restante: number;
  usado: number; // 0..n (1 = 100%)
  estado: "ok" | "atencao" | "estourado";
}

export function situacaoOrcamentos(dados: Pick<Dados, "lancamentos" | "orcamentos">, mes: string): SituacaoOrcamento[] {
  const gastos = new Map(gastosPorCategoria(dados.lancamentos, mes).map((g) => [g.categoriaId, g.total]));
  return Object.entries(dados.orcamentos)
    .filter(([, limite]) => limite > 0)
    .map(([categoriaId, limite]) => {
      const gasto = gastos.get(categoriaId) ?? 0;
      const usado = gasto / limite;
      const estado: SituacaoOrcamento["estado"] = usado > 1 ? "estourado" : usado >= 0.8 ? "atencao" : "ok";
      return { categoriaId, limite, gasto, restante: limite - gasto, usado, estado };
    })
    .sort((a, b) => b.usado - a.usado);
}

// ---------- metas ----------

export interface ProgressoMeta {
  percentual: number;
  falta: number;
  /** Quanto guardar por mês para chegar no prazo (null se não há prazo ou já bateu). */
  porMes: number | null;
  mesesRestantes: number | null;
  prazoVencido: boolean;
}

export function progressoMeta(meta: Meta, hoje: string): ProgressoMeta {
  const falta = Math.max(0, meta.alvo - meta.guardado);
  const percentual = meta.alvo > 0 ? Math.min(1, meta.guardado / meta.alvo) : 0;
  if (!meta.prazo || falta === 0) {
    return { percentual, falta, porMes: null, mesesRestantes: null, prazoVencido: false };
  }
  const meses = mesesEntre(mesDe(hoje), mesDe(meta.prazo));
  if (meses <= 0 || meta.prazo < hoje) {
    return { percentual, falta, porMes: falta, mesesRestantes: 0, prazoVencido: true };
  }
  return { percentual, falta, porMes: Math.ceil(falta / meses), mesesRestantes: meses, prazoVencido: false };
}
