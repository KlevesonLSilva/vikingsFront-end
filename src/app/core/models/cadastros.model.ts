// ---------- Clientes ----------
export interface Cliente {
  id: number;
  nome: string;
  cpf: string;
  telefone: string | null;
  saldoConta: number;
}

export interface ClienteRequest {
  nome: string;
  cpf: string;
  telefone?: string | null;
}

// ---------- Insumos / Estoque ----------
export type UnidadeMedida = 'ML' | 'UN' | 'KG';

export const UNIDADE_LABEL: Record<UnidadeMedida, string> = {
  ML: 'Mililitro (ml)',
  UN: 'Unidade (un)',
  KG: 'Quilograma (kg)',
};

export const UNIDADE_SIGLA: Record<UnidadeMedida, string> = { ML: 'ml', UN: 'un', KG: 'kg' };

export interface Insumo {
  id: number;
  nome: string;
  unidadeMedida: UnidadeMedida;
  quantidadeAtual: number;
  estoqueMinimo: number;
  abaixoDoMinimo: boolean;
  custoUnitarioAtual: number | null;
  /** Produtos cuja ficha técnica usa este insumo. */
  produtosQueUsam: string[];
}

export interface InsumoRequest {
  nome: string;
  unidadeMedida: UnidadeMedida;
  estoqueMinimo: number | null;
}

export interface AjusteEstoqueRequest {
  novaQuantidade: number;
  motivo: string;
}

export interface LoteCompra {
  id: number;
  dataCompra: string;
  quantidadeComprada: number;
  custoUnitario: number;
  custoTotal: number;
  insumoId: number;
  insumoNome: string;
  unidadeMedida: UnidadeMedida;
}

export interface LoteCompraRequest {
  insumoId: number;
  quantidadeComprada: number;
  custoUnitario: number;
  dataCompra?: string | null;
}

// ---------- Produtos / Ficha técnica ----------
export interface FichaItem {
  insumoId: number;
  insumoNome: string;
  unidadeMedida: UnidadeMedida;
  quantidadeUsada: number;
  custoUnitarioAtual: number | null;
}

export interface Produto {
  id: number;
  nome: string;
  categoria: string;
  precoVendaAtual: number;
  fichaTecnica: FichaItem[];
  custoEstimado: number | null;
  margemPercentual: number | null;
  custoIncompleto: boolean | null;
  /** Unidades que o estoque permite vender; null = sem ficha técnica (não controla estoque). */
  disponivel: number | null;
}

export interface ProdutoRequest {
  nome: string;
  categoria: string;
  precoVendaAtual: number;
  fichaTecnica: { insumoId: number; quantidadeUsada: number }[];
}
