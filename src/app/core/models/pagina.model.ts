/** Página devolvida pelos endpoints `.../pagina` do backend (Spring `Page`, modo VIA_DTO). */
export interface Pagina<T> {
  content: T[];
  page: {
    size: number;
    /** Índice da página, começando em 0. */
    number: number;
    totalElements: number;
    totalPages: number;
  };
}

/** Parâmetros de consulta: `page`/`size` do Pageable mais os filtros da tela (nulos e vazios são omitidos). */
export type ParamsPagina = { page: number; size: number } & Record<string, string | number | null | undefined>;
