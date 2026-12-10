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
  /** DOSE que controla estoque: doses que uma garrafa rende. null = dose sem estoque. */
  dosesPorGarrafa: number | null;
}

export interface ItemRequest {
  nome: string;
  categoria?: string | null;
  precoVenda: number;
  tipo: TipoItem;
  estoqueMinimo?: number | null;
  custoDose?: number | null;
  dosesPorGarrafa?: number | null;
}

/**
 * Informe itemId OU nome; nome inexistente cadastra o item (precoVenda obrigatório).
 * Em item de dose com controle de estoque, `quantidade` são GARRAFAS e `custoUnitario`
 * é o preço da garrafa — o backend converte para doses.
 */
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
