import { MetodoPagamento } from './conta.model';

export interface RecebimentoMetodo {
  metodo: MetodoPagamento;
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
  lucroBruto: number;
  margemBruta: number | null;
  quantidadeContas: number;
  itensVendidos: number;
  ticketMedio: number;
  itensPerdidos: number;
  receitaPerdida: number;
  recebimentos: RecebimentoMetodo[];
  totalRecebido: number;
  operacao: {
    contasAbertas: number;
    totalEmConsumo: number;
    contasAguardandoPagamento: number;
    totalAReceber: number;
  };
}

export interface PontoDiario {
  data: string;
  receita: number;
  custo: number;
  perdas: number;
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
