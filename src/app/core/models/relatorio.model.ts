import { MetodoCaixa } from './conta.model';

/** Entradas de caixa: pagamentos de contas (exceto saldo) + recargas de saldo. */
export interface RecebimentoMetodo {
  metodo: MetodoCaixa;
  valor: number;
  quantidade: number;
  percentual: number | null;
}

export interface Dre {
  de: string;
  ate: string;
  receitaBruta: number;
  cmv: number;
  perdas: number;
  /** Custo das contas dadas de presente (pagamentos VISITANTE); elas não entram na receita nem no CMV. */
  despesaVisitantes: number;
  lucroBruto: number;
  margemBruta: number | null;
  quantidadeContas: number;
  itensVendidos: number;
  ticketMedio: number;
  itensPerdidos: number;
  receitaPerdida: number;
  recebimentos: RecebimentoMetodo[];
  totalRecebido: number;
  /** Parte dos recebimentos que veio de recargas de saldo. */
  recargasSaldo: number;
  /** Contas pagas com saldo (não é entrada de caixa). */
  pagoComSaldo: number;
  operacao: {
    contasAbertas: number;
    totalEmConsumo: number;
    contasAguardandoPagamento: number;
    totalAReceber: number;
    /** Crédito pré-pago dos membros ainda não consumido. */
    saldoClientes: number;
  };
}

export interface PontoDiario {
  data: string;
  receita: number;
  custo: number;
  perdas: number;
  visitantes: number;
  lucro: number;
  contas: number;
}

export interface ProdutoVendido {
  produtoId: number;
  nome: string;
  categoria: string;
  quantidade: number;
  receita: number;
  custo: number;
  lucro: number;
  margem: number | null;
}

export interface Perda {
  id: number;
  dataRegistro: string;
  produtoId: number;
  produtoNome: string;
  quantidade: number;
  valorCustoRegistrado: number;
  custoTotal: number;
  valorVendaRegistrado: number;
  contaId: number;
  usuarioNome: string;
  motivo: string | null;
}
