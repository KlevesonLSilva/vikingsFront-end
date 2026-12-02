export type TipoConta = 'TEMPORARIA' | 'MEMBRO';
export type StatusConta = 'ABERTA' | 'FECHADA' | 'PAGA';
export type MetodoPagamento = 'PIX' | 'CARTAO' | 'DINHEIRO';

export const METODO_LABEL: Record<MetodoPagamento, string> = {
  PIX: 'Pix',
  CARTAO: 'Cartão',
  DINHEIRO: 'Dinheiro',
};

export const METODO_ICONE: Record<MetodoPagamento, string> = {
  PIX: 'qr_code_2',
  CARTAO: 'credit_card',
  DINHEIRO: 'payments',
};

export interface ItemConta {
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
