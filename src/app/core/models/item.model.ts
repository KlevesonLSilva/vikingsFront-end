import { LoteCompra } from './cadastros.model';

/** UNIDADE = controla estoque (compra soma, venda baixa); DOSE = venda livre, sem quantidade. */
export type TipoItem = 'UNIDADE' | 'DOSE';

export interface Item {
  id: number;
  nome: string;
  categoria: string;
  precoVenda: number;
  tipo: TipoItem;
  insumoId: number | null;
  /** null para DOSE. */
  quantidadeAtual: number | null;
  estoqueMinimo: number | null;
  abaixoDoMinimo: boolean;
  /** UNIDADE: custo do último lote; DOSE: custo por dose. Só para ADMIN/GERENTE. */
  custoUnitario: number | null;
  /** Unidades vendáveis; null = venda livre. */
  disponivel: number | null;
}

export interface ItemRequest {
  nome: string;
  categoria?: string | null;
  precoVenda: number;
  tipo: TipoItem;
  estoqueMinimo?: number | null;
  custoDose?: number | null;
}

/** Informe itemId OU nome; nome inexistente cadastra o item (precoVenda obrigatório). */
export interface CompraRequest {
  itemId?: number | null;
  nome?: string | null;
  categoria?: string | null;
  precoVenda?: number | null;
  estoqueMinimo?: number | null;
  quantidade: number;
  custoUnitario: number;
  dataCompra?: string | null;
}

export interface CompraResponse {
  item: Item;
  lote: LoteCompra;
  itemCriado: boolean;
}
