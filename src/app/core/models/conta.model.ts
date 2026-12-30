export type TipoConta = 'TEMPORARIA' | 'MEMBRO';
export type StatusConta = 'ABERTA' | 'FECHADA' | 'PAGA';
/** SALDO = crédito pré-pago do cliente membro (o dinheiro entrou na recarga). */
/** VISITANTE = cortesia (conta dada de presente): só gestores; vira "despesa visitantes" no relatório. */
export type MetodoPagamento = 'PIX' | 'CARTAO' | 'DINHEIRO' | 'SALDO' | 'VISITANTE';
/** Formas que trazem dinheiro novo para o caixa (válidas para recarga de saldo). */
export type MetodoCaixa = Exclude<MetodoPagamento, 'SALDO' | 'VISITANTE'>;
export const METODOS_CAIXA: MetodoCaixa[] = ['PIX', 'CARTAO', 'DINHEIRO'];

export const METODO_LABEL: Record<MetodoPagamento, string> = {
  PIX: 'Pix',
  CARTAO: 'Cartão',
  DINHEIRO: 'Dinheiro',
  SALDO: 'Saldo',
  VISITANTE: 'Visitante',
};

export const METODO_ICONE: Record<MetodoPagamento, string> = {
  PIX: 'qr_code_2',
  CARTAO: 'credit_card',
  DINHEIRO: 'payments',
  SALDO: 'account_balance_wallet',
  VISITANTE: 'redeem',
};

export type TipoLancamento = 'LANCAMENTO' | 'ESTORNO' | 'PERDA';

/** Histórico de um item: cada lançamento (ou remoção parcial) com horário e usuário. */
export interface LancamentoItem {
  id: number;
  tipo: TipoLancamento;
  quantidade: number;
  data: string;
  usuarioNome: string;
}

export interface ItemConta {
  /** Vazio na listagem de contas e em itens lançados antes de o histórico existir. */
  lancamentos?: LancamentoItem[];
  id: number;
  produtoId: number;
  produtoNome: string;
  categoria: string;
  quantidade: number;
  valorUnitario: number;
  subtotal: number;
  custoUnitario: number | null;
  subtotalCusto: number | null;
}

export interface Pagamento {
  id: number;
  valorPago: number;
  metodo: MetodoPagamento;
  dataPagamento: string;
}

export interface Conta {
  id: number;
  tipo: TipoConta;
  status: StatusConta;
  identificacaoMesa: string | null;
  dataAbertura: string;
  clienteId: number | null;
  clienteNome: string | null;
  abertaPorId: number;
  abertaPorNome: string;
  itens: ItemConta[];
  quantidadeItens: number;
  totalVenda: number;
  totalCusto: number | null;
  dataFechamento: string | null;
  pagamentos: Pagamento[];
  totalPago: number;
  saldoRestante: number;
  /** Crédito pré-pago disponível do cliente (conta de membro); null sem cliente. */
  clienteSaldo: number | null;
}

/** Linha do histórico de contas encerradas (o detalhe vem de `ContaApi.buscar`). */
export interface ContaResumo {
  id: number;
  tipo: TipoConta;
  status: StatusConta;
  identificacaoMesa: string | null;
  clienteNome: string | null;
  abertaPorNome: string;
  dataAbertura: string;
  dataFechamento: string;
  quantidadeItens: number;
  totalVenda: number;
  totalPago: number;
  saldoRestante: number;
  /** Formas de pagamento usadas, sem repetição. */
  metodos: MetodoPagamento[];
}

export interface AlertaEstoque {
  insumoId: number;
  insumoNome: string;
  quantidadeAtual: number;
  estoqueMinimo: number;
  unidadeMedida: string;
}

export interface OperacaoConta {
  conta: Conta;
  alertasEstoque: AlertaEstoque[];
}

/** Venda direta (balcão): itens + pagamento(s) que somam exatamente o total. */
export interface VendaDiretaRequest {
  itens: { produtoId: number; quantidade: number }[];
  pagamentos: { valorPago: number; metodo: MetodoPagamento }[];
  /** Membro da venda; obrigatório para pagar com SALDO. */
  clienteId?: number | null;
}

export interface AbrirContaRequest {
  tipo: TipoConta;
  identificacaoMesa?: string | null;
  clienteId?: number | null;
}

/** Nome exibido para a conta: mesa e/ou cliente. */
export function tituloConta(c: Pick<Conta, 'identificacaoMesa' | 'clienteNome' | 'id'>): string {
  if (c.identificacaoMesa && c.clienteNome) return `${c.identificacaoMesa} · ${c.clienteNome}`;
  return c.identificacaoMesa ?? c.clienteNome ?? `Conta #${c.id}`;
}
